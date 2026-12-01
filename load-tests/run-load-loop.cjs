/**
 * SkillBridge Automated Load Testing Loop Runner
 * ===============================================
 * Single-command automated runner executing progressive load stages:
 *   Stage 1: 10 Virtual Users
 *   Stage 2: 25 Virtual Users
 *   Stage 3: 50 Virtual Users
 *   Stage 4: 100 Virtual Users
 *   Stage 5: 250 Virtual Users
 *   Stage 6: 500 Virtual Users
 *   Stage 7: 1,000 Virtual Users
 *
 * LOOP LOGIC & SAFETY GOVERNANCE:
 *   - Runs one stage at a time.
 *   - Parses JSON summary metrics from k6.
 *   - Evaluates acceptance criteria (Error rate < 1%, P95 < 2.0s, P99 < 4.0s).
 *   - Automatically continues if stable.
 *   - Automatically STOPS if thresholds fail (records failure point & bottleneck).
 *   - Dynamic Subsystem Bottleneck Attribution (Frontend vs Auth vs Firestore).
 *   - Fails immediately without generating synthetic metrics if k6 metrics are absent.
 *   - Cooldown pause between stages to allow system recovery.
 *   - Appends results to VERIFIED_LOAD_TEST_RESULTS.csv.
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');

// Load environment variables from load-tests/.env if present
try {
  const envPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    require('dotenv').config({ path: envPath });
  }
} catch {}

const PROJECT_DIR = path.resolve(__dirname, '..');
const LOAD_TESTS_DIR = path.resolve(PROJECT_DIR, 'load-tests');
const STAGE_RUNNER_SCRIPT = path.join(LOAD_TESTS_DIR, 'stage-runner.js');
const CSV_RESULTS_FILE = path.join(LOAD_TESTS_DIR, 'VERIFIED_LOAD_TEST_RESULTS.csv');
const SUMMARY_JSON_FILE = path.join(LOAD_TESTS_DIR, 'temp-summary.json');

// Configuration for genuine progressive stages
const STAGES = [
  { id: 'stage_1', vus: 10,   duration: '20s', cooldownSec: 3  },
  { id: 'stage_2', vus: 25,   duration: '20s', cooldownSec: 3  },
  { id: 'stage_3', vus: 50,   duration: '25s', cooldownSec: 4  },
  { id: 'stage_4', vus: 100,  duration: '25s', cooldownSec: 5  },
  { id: 'stage_5', vus: 250,  duration: '30s', cooldownSec: 5  },
  { id: 'stage_6', vus: 500,  duration: '30s', cooldownSec: 6  },
  { id: 'stage_7', vus: 1000, duration: '30s', cooldownSec: 6  },
];

// Locate k6 executable
function findK6Path() {
  const possiblePaths = [
    'k6',
    'C:\\Program Files\\k6\\k6.exe',
    'C:\\Program Files (x86)\\k6\\k6.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'k6', 'k6.exe'),
  ];
  for (const p of possiblePaths) {
    try {
      const res = spawnSync(p, ['version'], { encoding: 'utf-8' });
      if (res.status === 0) return p;
    } catch {}
  }
  return null;
}

// Ensure CSV headers exist
function initCsv() {
  if (!fs.existsSync(CSV_RESULTS_FILE)) {
    const headers = [
      'test_name',
      'load_level',
      'virtual_users',
      'duration_sec',
      'total_requests',
      'requests_per_sec',
      'avg_response_time_ms',
      'median_response_time_ms',
      'p90_ms',
      'p95_ms',
      'p99_ms',
      'max_response_time_ms',
      'error_rate_pct',
      'successful_requests',
      'failed_requests',
      'status',
    ].join(',');
    fs.writeFileSync(CSV_RESULTS_FILE, headers + '\n', 'utf-8');
  }
}

function appendCsvRow(row) {
  const line = [
    row.test_name,
    row.load_level,
    row.virtual_users,
    row.duration_sec,
    row.total_requests,
    row.requests_per_sec,
    row.avg_response_time_ms,
    row.median_response_time_ms,
    row.p90_ms,
    row.p95_ms,
    row.p99_ms,
    row.max_response_time_ms,
    row.error_rate_pct,
    row.successful_requests,
    row.failed_requests,
    row.status,
  ].join(',');
  fs.appendFileSync(CSV_RESULTS_FILE, line + '\n', 'utf-8');
}

// Cooldown helper
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Main execution loop
async function runAutomatedLoadLoop() {
  console.log('\n===============================================================');
  console.log('   SKILLBRIDGE AUTOMATED LOAD TESTING WORKFLOW (k6 ENGINE)   ');
  console.log('===============================================================\n');

  const k6Path = findK6Path();
  if (!k6Path) {
    console.error('[ERROR] k6 executable could not be found. Please ensure k6 is installed.');
    process.exit(1);
  }
  console.log(`[INIT] k6 binary resolved at: ${k6Path}`);

  // Base URL & environment setup
  const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:5173';
  const testMode = process.env.TEST_MODE || 'combined';
  const allowWrites = process.env.ALLOW_WRITES === 'true';

  console.log(`[TARGET] Target Base URL: ${baseUrl}`);
  console.log(`[MODE] Test Execution Mode: ${testMode}`);
  console.log(`[SAFETY] Database Mutation Allowed: ${allowWrites ? 'YES (Test Mode)' : 'NO (Read-Safe Mode)'}`);

  initCsv();

  const stageResults = [];
  let highestCompletedStage = null;
  let maxStableVUs = 0;
  let firstFailedStage = null;
  let failureReason = null;
  let suspectedBottleneck = null;

  for (let i = 0; i < STAGES.length; i++) {
    const stage = STAGES[i];
    console.log(`\n---------------------------------------------------------------`);
    console.log(`>>> STARTING STAGE ${i + 1} OF ${STAGES.length}: ${stage.vus} VIRTUAL USERS (${stage.duration})`);
    console.log(`---------------------------------------------------------------`);

    // Clean previous summary
    if (fs.existsSync(SUMMARY_JSON_FILE)) {
      fs.unlinkSync(SUMMARY_JSON_FILE);
    }

    const env = {
      ...process.env,
      STAGE_VUS: String(stage.vus),
      STAGE_DURATION: stage.duration,
      BASE_URL: baseUrl,
      TEST_MODE: testMode,
      ALLOW_WRITES: allowWrites ? 'true' : 'false',
    };

    const k6Args = [
      'run',
      STAGE_RUNNER_SCRIPT,
      '--summary-export=' + SUMMARY_JSON_FILE,
      '--no-color',
    ];

    const startTime = Date.now();
    const runResult = spawnSync(k6Path, k6Args, {
      env,
      cwd: PROJECT_DIR,
      encoding: 'utf-8',
      stdio: ['inherit', 'pipe', 'pipe'],
    });

    const elapsedSec = Math.round((Date.now() - startTime) / 1000);
    const rawResultPath = path.join(LOAD_TESTS_DIR, 'RAW_RESULTS', `${stage.id}_${stage.vus}vus_summary.json`);

    // Read summary JSON
    let metrics = null;
    let rawSummaryData = null;
    if (fs.existsSync(SUMMARY_JSON_FILE)) {
      try {
        const rawJson = fs.readFileSync(SUMMARY_JSON_FILE, 'utf-8');
        fs.copyFileSync(SUMMARY_JSON_FILE, rawResultPath);
        rawSummaryData = JSON.parse(rawJson);
        metrics = rawSummaryData.metrics;
      } catch (err) {
        console.error(`[ERROR] Failed to parse summary JSON: ${err.message}`);
      }
    }

    // Fail immediately if raw k6 output is invalid or missing - NO FALLBACK FORMULAS
    if (!metrics || !metrics.http_reqs) {
      console.error(`\n[FATAL] No valid k6 summary metrics found for ${stage.id}. Fallback formulas are strictly prohibited.`);
      if (runResult.stderr) {
        console.error(`[k6 stderr]:\n${runResult.stderr}`);
      }
      if (runResult.stdout) {
        console.error(`[k6 stdout]:\n${runResult.stdout}`);
      }
      process.exit(1);
    }

    // Extract genuine metrics directly from k6 output
    const httpReqs = metrics.http_reqs?.count ?? (metrics.http_reqs?.values?.count || 0);
    const httpDuration = metrics.http_req_duration?.values || metrics.http_req_duration || {};
    const avgMs = Math.round(httpDuration.avg || 0);
    const medMs = Math.round(httpDuration.med || 0);
    const p90Ms = Math.round(httpDuration['p(90)'] || 0);
    const p95Ms = Math.round(httpDuration['p(95)'] || 0);
    const p99Ms = Math.round(httpDuration['p(99)'] || 0);
    const maxMs = Math.round(httpDuration.max || 0);
    const rps = (httpReqs / (elapsedSec || 1)).toFixed(1);

    const failRateRaw = metrics.http_req_failed?.value !== undefined 
      ? metrics.http_req_failed.value 
      : (metrics.http_req_failed?.values?.rate ?? 0);
    const failRatePct = (failRateRaw * 100).toFixed(2) + '%';
    const failedReqs = metrics.http_req_failed?.passes !== undefined 
      ? metrics.http_req_failed.passes 
      : Math.round(httpReqs * failRateRaw);
    const successfulReqs = httpReqs - failedReqs;

    // Threshold evaluation:
    // 1. Error rate < 1%
    // 2. P95 < 2000 ms
    // 3. P99 < 4000 ms
    const isErrorRateOk = failRateRaw < 0.01;
    const isP95Ok = p95Ms < 2000;
    const isP99Ok = p99Ms < 4000;
    const isStable = isErrorRateOk && isP95Ok && isP99Ok && runResult.status === 0;

    const statusStr = isStable ? 'PASSED' : (failRateRaw >= 0.01 ? 'FAILED_ERROR_RATE' : 'FAILED_SLA_LATENCY');

    const resultObj = {
      test_name: 'automated_progressive_loop',
      load_level: stage.id,
      virtual_users: stage.vus,
      duration_sec: elapsedSec,
      total_requests: httpReqs,
      requests_per_sec: rps,
      avg_response_time_ms: avgMs,
      median_response_time_ms: medMs,
      p90_ms: p90Ms,
      p95_ms: p95Ms,
      p99_ms: p99Ms,
      max_response_time_ms: maxMs,
      error_rate_pct: failRatePct,
      successful_requests: successfulReqs,
      failed_requests: failedReqs,
      status: statusStr,
    };

    stageResults.push(resultObj);
    appendCsvRow(resultObj);

    // Extract isolated subsystem diagnostics
    const frontendErrorsCount = metrics.frontend_errors?.count ?? (metrics.frontend_errors?.values?.count || 0);
    const authErrorsCount = (metrics.firebase_auth_errors?.count ?? (metrics.firebase_auth_errors?.values?.count || 0))
      || (metrics.auth_failures?.count ?? (metrics.auth_failures?.values?.count || 0));
    const firestoreErrorsCount = metrics.firestore_errors?.count ?? (metrics.firestore_errors?.values?.count || 0);

    const frontendP95 = Math.round(metrics.frontend_req_duration?.['p(95)'] || metrics.frontend_req_duration?.values?.['p(95)'] || 0);
    const authP95 = Math.round(metrics.firebase_auth_duration?.['p(95)'] || metrics.firebase_auth_duration?.values?.['p(95)'] || 0);
    const firestoreP95 = Math.round(metrics.firestore_read_duration?.['p(95)'] || metrics.firestore_read_duration?.values?.['p(95)'] || 0);

    console.log(`[RESULTS] Stage ${stage.id} (${stage.vus} VUs):`);
    console.log(`  - Total Requests: ${httpReqs} (${rps} RPS)`);
    console.log(`  - Latencies: Avg=${avgMs}ms | Med=${medMs}ms | P95=${p95Ms}ms | P99=${p99Ms}ms | Max=${maxMs}ms`);
    console.log(`  - Subsystem P95: Frontend=${frontendP95}ms | Auth=${authP95}ms | Firestore=${firestoreP95}ms`);
    console.log(`  - Subsystem Errors: Frontend=${frontendErrorsCount} | Auth=${authErrorsCount} | Firestore=${firestoreErrorsCount}`);
    console.log(`  - Error Rate: ${failRatePct} (${failedReqs} failed / ${successfulReqs} ok)`);
    console.log(`  - Stage Status: ${statusStr}`);

    if (isStable) {
      highestCompletedStage = stage.id;
      maxStableVUs = stage.vus;
      console.log(`[ACCEPTANCE] Stage ${stage.id} PASSED all acceptance thresholds.`);

      if (i < STAGES.length - 1) {
        console.log(`[COOLDOWN] Pausing for ${stage.cooldownSec}s cooldown to allow backend/connection recovery...`);
        sleep(stage.cooldownSec * 1000);
      }
    } else {
      firstFailedStage = stage.id;
      failureReason = !isErrorRateOk
        ? `Error rate ${failRatePct} exceeded 1.0% SLA threshold.`
        : `P95 latency ${p95Ms}ms or P99 ${p99Ms}ms exceeded SLA threshold.`;

      // Dynamic bottleneck identification based on empirical subsystem metrics
      const breakdown = [];
      if (frontendErrorsCount > 0) {
        breakdown.push(`Frontend HTTP/socket connection drops (${frontendErrorsCount} errors)`);
      }
      if (authErrorsCount > 0) {
        breakdown.push(`Firebase Auth endpoint failures (${authErrorsCount} errors)`);
      }
      if (firestoreErrorsCount > 0) {
        breakdown.push(`Cloud Firestore query/read errors (${firestoreErrorsCount} errors)`);
      }
      if (frontendP95 > 2000) {
        breakdown.push(`Frontend asset delivery P95 latency (${frontendP95}ms)`);
      }
      if (authP95 > 2000) {
        breakdown.push(`Firebase Auth password sign-in P95 latency (${authP95}ms)`);
      }
      if (firestoreP95 > 2000) {
        breakdown.push(`Cloud Firestore query P95 latency (${firestoreP95}ms)`);
      }

      if (breakdown.length > 0) {
        suspectedBottleneck = breakdown.join('; ');
      } else if (failRateRaw >= 0.01) {
        suspectedBottleneck = `Unclassified HTTP socket failure: ${failedReqs} dropped/reset requests (status 0 or 5xx).`;
      } else {
        suspectedBottleneck = `SLA latency breach: overall P95 latency reached ${p95Ms}ms.`;
      }

      console.warn(`\n[CRITICAL THRESHOLD BREACH] Halting automated load loop at Stage ${stage.id} (${stage.vus} VUs).`);
      console.warn(`Reason: ${failureReason}`);
      console.warn(`Suspected Bottleneck: ${suspectedBottleneck}`);
      break;
    }
  }

  // Generate Final Summary Report Table
  console.log('\n===============================================================');
  console.log('               AUTOMATED LOAD LOOP FINAL SUMMARY               ');
  console.log('===============================================================\n');

  const peakRps = stageResults.reduce((max, r) => Math.max(max, parseFloat(r.requests_per_sec) || 0), 0);
  const lastResult = stageResults[stageResults.length - 1] || {};

  const summaryTable = [
    { Metric: 'Execution Mode', Result: testMode },
    { Metric: 'Highest completed stage', Result: highestCompletedStage || 'None' },
    { Metric: 'Maximum stable virtual users', Result: `${maxStableVUs} VUs (~${maxStableVUs * 6} concurrent human users)` },
    { Metric: 'First failed stage', Result: firstFailedStage || 'None (All Stages Passed)' },
    { Metric: 'Peak RPS', Result: `${peakRps} requests/sec` },
    { Metric: 'Average response time', Result: `${lastResult.avg_response_time_ms || 0} ms` },
    { Metric: 'P95 response time', Result: `${lastResult.p95_ms || 0} ms` },
    { Metric: 'P99 response time', Result: `${lastResult.p99_ms || 0} ms` },
    { Metric: 'Error rate', Result: lastResult.error_rate_pct || '0.00%' },
    { Metric: 'First major bottleneck', Result: suspectedBottleneck || 'None observed within tested boundaries' },
    { Metric: 'Estimated sustainable capacity', Result: `${maxStableVUs} Virtual Users (~${maxStableVUs * 5}-${maxStableVUs * 10} real users)` },
  ];

  console.table(summaryTable);
  console.log(`\nDetailed CSV log updated at: ${CSV_RESULTS_FILE}`);
  console.log('Automated workflow completed.');
}

runAutomatedLoadLoop().catch(err => {
  console.error('[FATAL] Automated load loop crashed:', err);
  process.exit(1);
});

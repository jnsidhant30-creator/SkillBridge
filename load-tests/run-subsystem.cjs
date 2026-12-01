/**
 * SkillBridge Subsystem Test Runner
 * ==================================
 * Executes isolated subsystem benchmarks with proper .env loading.
 * Usage: node load-tests/run-subsystem.cjs <TEST_MODE> <VUS> <DURATION> <EXPORT_PATH>
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROJECT_DIR = path.resolve(__dirname, '..');
const LOAD_TESTS_DIR = path.resolve(PROJECT_DIR, 'load-tests');
const STAGE_RUNNER = path.join(LOAD_TESTS_DIR, 'stage-runner.js');

// Load environment variables from .env
require('dotenv').config({ path: path.join(LOAD_TESTS_DIR, '.env') });

const testMode = process.argv[2] || 'frontend_only';
const vus = process.argv[3] || '50';
const duration = process.argv[4] || '20s';
const exportPath = process.argv[5] || path.join(LOAD_TESTS_DIR, 'RAW_RESULTS', `subsystem_${testMode}_summary.json`);

const k6Path = 'C:\\Program Files\\k6\\k6.exe';
if (!fs.existsSync(k6Path)) {
  console.error('[ERROR] k6 executable not found at:', k6Path);
  process.exit(1);
}

const env = {
  ...process.env,
  STAGE_VUS: String(vus),
  STAGE_DURATION: duration,
  TEST_MODE: testMode,
  BASE_URL: process.env.BASE_URL || 'http://127.0.0.1:5173',
  USE_EMULATORS: 'true',
  ALLOW_WRITES: process.env.ALLOW_WRITES || 'false',
};

console.log(`\n===============================================================`);
console.log(`>>> SUBSYSTEM TEST: ${testMode.toUpperCase()} | ${vus} VUs | ${duration}`);
console.log(`>>> Target: ${env.BASE_URL} | Emulators: ${env.USE_EMULATORS}`);
console.log(`===============================================================\n`);

const startTime = Date.now();
const res = spawnSync(k6Path, [
  'run',
  STAGE_RUNNER,
  '--summary-export=' + exportPath,
  '--no-color',
], {
  env,
  cwd: PROJECT_DIR,
  encoding: 'utf-8',
  stdio: 'inherit',
});

const elapsed = Math.round((Date.now() - startTime) / 1000);

if (fs.existsSync(exportPath)) {
  const summary = JSON.parse(fs.readFileSync(exportPath, 'utf-8'));
  const m = summary.metrics;
  console.log(`\n[SUMMARY - ${testMode}]`);
  console.log(`  - Total HTTP Requests: ${m.http_reqs?.count || 0}`);
  console.log(`  - Request Duration Avg: ${Math.round(m.http_req_duration?.avg || 0)}ms | Med: ${Math.round(m.http_req_duration?.med || 0)}ms | P95: ${Math.round(m.http_req_duration?.['p(95)'] || 0)}ms | P99: ${Math.round(m.http_req_duration?.['p(99)'] || 0)}ms`);
  console.log(`  - Global Fail Rate: ${((m.http_req_failed?.value || 0) * 100).toFixed(2)}% (${m.http_req_failed?.passes || 0} failed / ${m.http_req_failed?.fails || 0} ok)`);
  if (m.frontend_errors) console.log(`  - Frontend Errors: ${m.frontend_errors.count} | Success Rate: ${((m.frontend_success_rate?.value || 0) * 100).toFixed(2)}%`);
  if (m.firebase_auth_errors) console.log(`  - Auth Errors: ${m.firebase_auth_errors.count} | Auth P95: ${Math.round(m.firebase_auth_duration?.['p(95)'] || 0)}ms`);
  if (m.firestore_errors) console.log(`  - Firestore Errors: ${m.firestore_errors.count} | Read Rate: ${((m.firestore_read_success_rate?.value || 0) * 100).toFixed(2)}%`);
}

process.exit(res.status || 0);

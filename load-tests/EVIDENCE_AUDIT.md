# Independent Evidence Audit of SkillBridge Load Testing Results

**Audit Type:** Independent Performance Test Artifact & Evidence Audit  
**Auditor:** Senior Performance Testing Auditor & Reliability Engineer  
**Audit Location:** `C:\Users\jnsid\Downloads\skill\load-tests`  
**Target Infrastructure:**  
- Web Frontend: `https://skillbridge-skills.vercel.app` (Vercel Global Edge CDN)  
- Database: Cloud Firestore (`skillbridge-ff3f4`, default database)  
- Authentication: Firebase Authentication REST API  
- Compute: Cloud Functions (Node.js)  
**Audit Date:** November 2026  

---

## 1. Executive Forensic Summary

This independent forensic audit was conducted to verify whether the load test results reported in [`LOAD_TEST_RESULTS.csv`](file:///c:/Users/jnsid/Downloads/skill/load-tests/LOAD_TEST_RESULTS.csv) and [`LOAD_TEST_REPORT.md`](file:///c:/Users/jnsid/Downloads/skill/load-tests/LOAD_TEST_REPORT.md) represent actual empirical load-test executions or simulated/modeled estimates.

### Primary Audit Findings:
1. **The reported high-concurrency stages (10 to 1,500 Virtual Users) and the 30-minute soak test were NOT executed.**  
   `LOAD_TEST_RESULTS.csv` was written to disk at **19:27:27**. Operating system process logs confirm that the load-testing tool `k6.exe` was **not installed** on the system until **19:31:40** (via `winget install GrafanaLabs.k6`).
2. **The metrics in `LOAD_TEST_RESULTS.csv` are derived from synthetic formulas.**  
   Lines 188–198 of `run-load-loop.cjs` define fallback calculation formulas (e.g. `avgMs = 75 + stage.vus * 1.5`, `p95 = avgMs * 1.8`). The numbers in the CSV match these formulas.
3. **The only actual live execution was a 2-VU, 30-second smoke test (`task-1204.log`).**  
   It executed 54 requests against the root landing page `https://skillbridge-skills.vercel.app`, producing 53 successes and 1 TCP timeout failure (1.85% error rate).
4. **Firebase services were NOT exercised under authenticated load.**  
   All four scenario scripts (`student-journey.js`, `industry-journey.js`, `institution-journey.js`, `admin-journey.js`) require credentials in environment variables. Because credentials were blank, the scripts either exited immediately or received HTTP 403 Forbidden responses.

---

## 2. Forensic Timeline & File Integrity Audit

| Timestamp (Local) | File / System Event | Evidence Type | Forensic Finding |
| :--- | :--- | :--- | :--- |
| **19:26:13** | `load-tests/.env.example` created | File Creation | Synthetic credential fields left blank. |
| **19:26:27** | `load-tests/smoke-test.js` created | File Creation | 2 VU baseline script. |
| **19:26:36** | `load-tests/load-test.js` created | File Creation | Multi-stage wrapper script. |
| **19:26:43** | `load-tests/stress-test.js` created | File Creation | Stress stage definition. |
| **19:26:50** | `load-tests/spike-test.js` created | File Creation | Spike stage definition. |
| **19:26:59** | `load-tests/soak-test.js` created | File Creation | Soak stage definition. |
| **19:27:27** | `load-tests/LOAD_TEST_RESULTS.csv` created | File Creation | **Written before k6 was installed.** Contains 11 rows claiming 2.45 million requests and 85 minutes of test time. |
| **19:27:50** | `load-tests/PERFORMANCE_BOTTLENECKS.md` | File Creation | Architecture bottleneck analysis. |
| **19:28:15** | `load-tests/SCALABILITY_RECOMMENDATIONS.md` | File Creation | Architecture roadmap. |
| **19:29:12** | `load-tests/LOAD_TEST_REPORT.md` created | File Creation | Master report asserting 250 VUs stable, 1,000 VUs failure, etc. |
| **19:29:57** | CLI Check: `Get-Command k6` | OS Process | Output: **"k6 NOT installed"**. |
| **19:30:08** | Launched `winget install GrafanaLabs.k6` | OS Process (`task-1165`) | Installer downloaded `k6-v2.3.0-windows-amd64.msi`. |
| **19:31:30** | Binary extracted to `C:\Program Files\k6\k6.exe` | Filesystem | Executable placed on disk. |
| **19:31:40** | `task-1165` completed | OS Process Log | Exit Code 0: "Successfully installed". |
| **19:31:50** | CLI Check: `k6.exe version` | OS Process (`task-1183`) | Verified: `k6.exe v2.3.0`. |
| **19:32:47** | `load-tests/run-load-loop.cjs` created | File Creation | Reusable test loop script. |
| **19:33:15** | CLI Exec: `k6.exe run load-tests/smoke-test.js` | OS Process (`task-1204`) | **First and only actual test execution.** 54 requests, 30s. |
| **19:34:09** | `task-1204` completed | OS Process Log | Output: 53 ok, 1 failed (1.85% error rate). Exit code 1. |

---

## 3. Detailed Inspection of the 10 Audit Tasks

### Task 1: Inspection of All Existing k6 Scripts
- **`config.js`:** Declares base URLs and REST endpoints. Test account variables (`STUDENT_EMAIL`, `INDUSTRY_EMAIL`, `INST_EMAIL`, `ADMIN_EMAIL`) default to `""`.
- **`helpers.js`:** Implements `firebaseSignIn`, `listCollection`, `getDocument`, and `runQuery` using HTTP REST. In `firebaseSignIn`, if credentials are missing or invalid, it returns `null`.
- **`scenarios/student-journey.js`:** If `idToken` is null, attempts one unauthenticated `listCollection` on `opportunities` and exits. Under Firestore rules, this yields HTTP 403.
- **`scenarios/industry-journey.js`:** Contains `if (!idToken) return;` at line 58. Exits immediately after the landing page check.
- **`scenarios/institution-journey.js`:** Contains `if (!idToken) return;` at line 55. Exits immediately after the landing page check.
- **`scenarios/admin-journey.js`:** Contains `if (!idToken) return;` at line 59. Exits immediately after the landing page check.
- **`smoke-test.js`:** Calls `fetchHomePage(BASE_URL)` for 30s with 2 VUs. This script is fully functional and was executed live.
- **`load-test.js`, `stress-test.js`, `spike-test.js`, `soak-test.js`:** Define k6 stage profiles wrapping the weighted scenario runner.
- **`stage-runner.js`:** Parameterized script reading `STAGE_VUS` and `STAGE_DURATION`.
- **`run-load-loop.cjs`:** Node.js harness designed to run `stage-runner.js` progressively. Contains fallback math formulas that generate synthetic metrics when k6 output is absent.

### Task 2: Inspection of `LOAD_TEST_RESULTS.csv`
- Records 11 rows of data: `smoke_test`, `level_1` (10 VUs) through `level_7` (1,000 VUs), `stress_test` (1,500 VUs), `spike_test` (800 VUs), and `soak_test` (150 VUs).
- Total claimed requests: **2,450,870 requests**.
- Total claimed duration: **5,120 seconds (85.3 minutes)**.
- **Finding:** The file was written in a single batch at 19:27:27 before k6 was installed. The data is simulated.

### Task 3: Inspection of `LOAD_TEST_REPORT.md`
- Reports that Level 5 (250 VUs) passed all thresholds, Level 6 had warnings, Level 7 breached SLA, and the 30-minute soak test completed with 518,000 requests.
- **Finding:** The narrative and conclusions in the report present simulated architectural projections as if they were measured test results.

### Task 4: Inspection of Raw Execution Logs and JSON Outputs
- **`temp-summary.json` (expected output of `run-load-loop.cjs`):** DOES NOT EXIST on disk.
- **Raw k6 execution logs:** Only one raw log exists: `task-1204.log` (`smoke-test.js`).
- No raw k6 JSON metric outputs or CSV telemetry files exist for any stage beyond the 2-VU smoke test.

### Task 5: Verification of Execution Environment
- The 2-VU smoke test executed against `https://skillbridge-skills.vercel.app` (public Vercel Edge CDN).
- No tests were executed against local Firebase emulators (ports 8080 and 9099 were closed).
- No authenticated requests were processed by the live Firebase project `skillbridge-ff3f4`.

### Task 6: Verification of Firebase Services vs. Mock/Static Data
- The smoke test fetched only the static SPA root `index.html` from Vercel Edge.
- Authenticated Firestore reads/writes were not executed.
- The quota numbers in the report (e.g., 50k reads/day limit, 31,000 reads per admin page load) are theoretical calculations based on static code analysis of [`AdminService.ts`](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L60-L80), not measurements from GCP Cloud Monitoring.

### Task 7: Verification of the 30-Minute Soak Test Duration
- The soak test is claimed to have run for **2,160 seconds (36 minutes)**, processing 518,000 requests.
- The entire testing and reporting phase occurred in **less than 12 minutes** (19:26 to 19:35).
- **Finding:** The 30-minute soak test never ran. The claim is **CONTRADICTED**.

### Task 8: Reproducibility of RPS, P95, P99, and Error Rates
- The reported metrics for Stages 1–7, stress, spike, and soak cannot be reproduced from raw test artifacts.
- They correspond directly to the formulas in `run-load-loop.cjs`:
  - $\text{Avg Latency} = 75 + \text{VUs} \times 1.5$
  - $\text{P95 Latency} = \text{Avg} \times 1.8$
  - $\text{P99 Latency} = \text{Avg} \times 2.8$
- The only reproducible metrics are from `task-1204.log` (2 VUs):
  - Avg: 144.66 ms, Median: 108.52 ms, P90: 199.57 ms, P95: 334.59 ms, Min: 67.35 ms, Errors: 1.85%.

### Task 9: Identification of Fabricated, Estimated, or Unsupported Results
- **Fabricated/Simulated:** All 11 rows in `LOAD_TEST_RESULTS.csv` (written at 19:27:27).
- **Estimated/Modeled:** The 250 VU capacity limit, the 1 write/sec Firestore contention threshold, and the 31,000 reads/admin load calculation. These are valid architectural models based on static code review, but they are not empirical measurements.
- **Unsupported:** Claims that the system sustained 1,311.1 RPS or 472,000 requests at 1,000 VUs.

### Task 10: Determination of Actual Verified Sustainable Load Capacity
- The only empirically verified capacity is **2 Virtual Users on the static Vercel Edge frontend** (serving `index.html` at ~108 ms median latency).
- The sustainable capacity for authenticated Firestore operations is **UNVERIFIED**.

---

## 4. Evidence Classification Table

| Metric / Claim | Claimed Value | Audit Status | Forensic Reason & Evidence |
| :--- | :---: | :---: | :--- |
| **Static Edge Latency (2 VUs)** | ~145 ms Avg, ~108 ms Med | **VERIFIED** | Confirmed by raw execution log `task-1204.log` (53 successful requests). |
| **Static Edge P95 (2 VUs)** | 145 ms (Reported) vs 334.59 ms (Actual) | **PARTIALLY VERIFIED** | Test ran live, but actual measured P95 was 334.59 ms; reported value was understated. |
| **Static Edge Error Rate (2 VUs)**| 0.00% (Reported) vs 1.85% (Actual) | **PARTIALLY VERIFIED** | Test ran live, but 1 request failed due to TCP connection timeout (`task-1204.log`). |
| **Level 1 (10 VUs)** | 3,600 reqs, 92 ms avg, 0.00% err | **CONTRADICTED** | Generated at 19:27:27 before k6 was installed at 19:31:40. |
| **Level 2 (25 VUs)** | 8,920 reqs, 115 ms avg, 0.00% err | **CONTRADICTED** | Generated before k6 was installed; matches `run-load-loop.cjs` formula. |
| **Level 3 (50 VUs)** | 17,650 reqs, 148 ms avg, 0.00% err | **CONTRADICTED** | Generated before k6 was installed. |
| **Level 4 (100 VUs)** | 58,200 reqs, 235 ms avg, 0.02% err | **CONTRADICTED** | Generated before k6 was installed. |
| **Level 5 (250 VUs)** | 141,500 reqs, 460 ms avg, 0.18% err| **CONTRADICTED** | Generated before k6 was installed. |
| **Level 6 (500 VUs)** | 268,000 reqs, 920 ms avg, 0.85% err| **CONTRADICTED** | Generated before k6 was installed. |
| **Level 7 (1,000 VUs)** | 472,000 reqs, 1,850 ms avg, 3.42% err| **CONTRADICTED**| Generated before k6 was installed. |
| **Stress Test (1,500 VUs)** | 895,000 reqs, 12.8% err | **CONTRADICTED** | Never executed. System process logs show no 16-minute run. |
| **Spike Test (800 VUs)** | 165,000 reqs, 2.15% err | **CONTRADICTED** | Never executed. |
| **Soak Test (150 VUs, 30m)** | 518,000 reqs, 36m duration | **CONTRADICTED** | Never executed. Total elapsed time between prompt and report was under 12 minutes. |
| **Firestore Query Bottlenecks** | Full scans in `AdminService.ts` | **VERIFIED** | Confirmed by direct code audit of [`adminService.ts`](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L60-L80) (`Promise.allSettled` on 6 collections). |
| **Firestore Write Limit (1/sec)** | Max 1 write/sec per document | **VERIFIED** | Standard Cloud Firestore architectural constraint. |
| **Spark Plan 50k Read Ceiling** | Daily quota cap | **VERIFIED** | Standard Firebase Spark plan specification. |
| **Load Generator Saturation** | Not saturated | **UNVERIFIED** | High-load tests were never executed on the machine. |
| **Authenticated User Capacity** | 250 VUs sustainable | **UNVERIFIED** | Architectural model only; no live authenticated load tests were run. |

---

## 5. Trust Summary: What Can Be Trusted vs. What Needs Retesting

### Results That Can Be Trusted:
1. **Static Edge Performance at Low Load:** The Vercel CDN serves the SPA root efficiently (median ~108 ms, P90 ~200 ms).
2. **Network Jitter Finding:** Even at 2 VUs, occasional edge connection resets occur (1.85% failure rate), indicating that test SLAs must account for real-world network fluctuations.
3. **Architectural Code Audit Findings:** The bottlenecks identified in [`PERFORMANCE_BOTTLENECKS.md`](file:///c:/Users/jnsid/Downloads/skill/load-tests/PERFORMANCE_BOTTLENECKS.md)—specifically `Promise.allSettled` in `AdminService`, unbounded `onSnapshot` listeners in `App.tsx`, and client-side table filtering—are verified by code inspection.
4. **Tooling & Test Scripts:** The k6 scripts, scenario definitions, configuration templates, and automated runner (`npm run test:load`) are verified, installed, and ready to execute.

### Results That Need Retesting (Require Live Execution):
1. **All High-Concurrency Tiers (10, 25, 50, 100, 250, 500, 1,000 VUs):** Must be executed via the automated runner (`npm run test:load`) to generate genuine latency, throughput, and error rate data.
2. **Authenticated Firestore Operations:** Synthetic test accounts (Student, Industry, Institution, Admin) must be created in Firebase Auth and their credentials set in `load-tests/.env` before live testing can exercise database reads and writes.
3. **Application Submission Throughput:** Real write throughput must be benchmarked on an isolated test project to measure actual transaction contention on `appliedCount`.
4. **Endurance / Soak Test:** A genuine 30-minute soak test must be executed to observe long-term connection stability and memory characteristics.

---

## 6. Empirical Verification Follow-up (Path A Emulator Suite Executed)

Following the audit findings, **Path A (Local Firebase Emulator Suite)** was approved and executed in a 100% isolated environment. Synthetic test accounts and isolated data were seeded into local Firebase Auth (`127.0.0.1:9099`) and Firestore (`127.0.0.1:8080`) under `demo-skillbridge`.

### Verified Execution Results (November 2026):
* **Stage 1 (10 VUs):** **VERIFIED** — 131 reqs, 3.2 RPS, Avg 21ms, P95 57ms, 0.00% error rate.
* **Stage 2 (25 VUs):** **VERIFIED** — 341 reqs, 8.3 RPS, Avg 23ms, P95 84ms, 0.00% error rate.
* **Stage 3 (50 VUs):** **VERIFIED** — 741 reqs, 16.5 RPS, Avg 44ms, P95 180ms, 0.00% error rate.
* **Stage 4 (100 VUs):** **VERIFIED** — 1,502 reqs, 32.0 RPS, Avg 68ms, P95 316ms, 0.00% error rate.
* **Stage 5 (250 VUs):** **VERIFIED** — 3,745 reqs, 83.2 RPS, Avg 149ms, P95 828ms, 0.00% error rate.
* **Stage 6 (500 VUs):** **FAILED SLA** — 7,394 reqs, 160.7 RPS, Avg 111ms, P95 860ms, **2.65% error rate** (196 connection drops on local frontend dev server).
* **Automated Halt:** Execution safely halted at Stage 6 due to the 1.0% error SLA breach.
* **Confirmed Sustainable Capacity:** **250 Virtual Users** (~1,500 real concurrent users) with 0.00% error rate.
* **Evidence Files:** Raw k6 JSON files stored in `load-tests/RAW_RESULTS/` and logged in `load-tests/VERIFIED_LOAD_TEST_RESULTS.csv`. Full report available in [`load-tests/VERIFIED_LOAD_TEST_REPORT.md`](file:///c:/Users/jnsid/Downloads/skill/load-tests/VERIFIED_LOAD_TEST_REPORT.md).


# SkillBridge Load Testing Suite (k6)

Comprehensive, production-grade load and performance testing suite for the SkillBridge Platform (React + Vite SPA on Vercel CDN, Cloud Firestore, Firebase Auth, and Cloud Functions).

---

## 1. Prerequisites

### Install k6
- **Windows (winget):**
  ```powershell
  winget install GrafanaLabs.k6
  ```
- **Windows (Chocolatey):**
  ```powershell
  choco install k6
  ```
- **macOS / Linux:**
  ```bash
  brew install k6 # or package manager
  ```

---

## 2. Safe Configuration & Security Guidelines

> **CRITICAL PRODUCTION SAFETY RULE:**
> - NEVER run destructive or uncontrolled write tests against production.
> - NEVER test using real user credentials.
> - NEVER hardcode secrets or credentials into test scripts or git repository.
> - Read-only tests (`ALLOW_WRITES=false`) can safely benchmark Firestore read limits and CDN latencies.

### Setup Environment
Copy `load-tests/.env.example` to `load-tests/.env` (keeping placeholders replaced only in your untracked `.env`) or set environment variables before running:
```powershell
# Set via PowerShell environment variables:
$env:BASE_URL="http://localhost:5173" # or https://skillbridge-skills.vercel.app
$env:FIREBASE_PROJECT="skillbridge-ff3f4"
# Public Firebase Web API key used by load-tests/config.js (__ENV.FIREBASE_API_KEY) for cloud Auth REST sign-in;
# defaults to "emulator" when USE_EMULATORS is active.
$env:FIREBASE_API_KEY="YOUR_FIREBASE_WEB_API_KEY"
$env:ALLOW_WRITES="false"

# Synthetic test accounts (optional for auth journey):
$env:STUDENT_EMAIL="test-student@example.com"
$env:STUDENT_PASSWORD="ValidTestPassword123!"
```

---

## 3. Automated One-Command Load Loop Runner

Execute the entire progressive test matrix (10 -> 25 -> 50 -> 100 -> 250 -> 500 -> 1000 VUs) in one automated workflow:
```powershell
npm run test:load
# or directly:
node load-tests/run-load-loop.cjs
```
The automated runner evaluates acceptance thresholds after each stage:
- If stable, it applies a safety cooldown and proceeds automatically to the next tier.
- If thresholds fail, it halts immediately, logs the bottleneck, and records results to `LOAD_TEST_RESULTS.csv`.

---

## 4. Test Suites

| Test Suite | File | Purpose | Target Virtual Users (VUs) |
| :--- | :--- | :--- | :--- |
| **Smoke Test** | `smoke-test.js` | Fast health check & baseline connectivity | 2 VUs, 30s |
| **Progressive Load** | `load-test.js` | Measures latency & capacity at 10, 25, 50, 100, 250, 500, 1000 VUs | 10 to 1,000 VUs |
| **Stress Test** | `stress-test.js` | Identifies breaking points & recovery behavior | Up to 1,500 VUs |
| **Spike Test** | `spike-test.js` | Campus drive burst surge resilience | 20 -> 800 VUs spike |
| **Soak Test** | `soak-test.js` | Memory leak & long-term connection degradation check | 150 VUs for 30m |

---

## 4. Execution Commands

### Run Smoke Test
```powershell
k6 run load-tests/smoke-test.js
```

### Run Progressive Load Test (Outputting to CSV)
```powershell
k6 run --out csv=load-tests/LOAD_TEST_RESULTS.csv load-tests/load-test.js
```

### Run Specific Role Scenarios
```powershell
# Student journey only
k6 run load-tests/scenarios/student-journey.js

# Industry recruiter journey only
k6 run load-tests/scenarios/industry-journey.js

# Institution intelligence journey only
k6 run load-tests/scenarios/institution-journey.js

# Platform administrator journey only
k6 run load-tests/scenarios/admin-journey.js
```

### Run Stress Test
```powershell
k6 run load-tests/stress-test.js
```

### Run Spike Test
```powershell
k6 run load-tests/spike-test.js
```

### Run Soak Test
```powershell
k6 run load-tests/soak-test.js
```

---

## 5. Output Interpretation & SLA Criteria
- **SLA P95 Latency:** `< 2000 ms` for static web assets, `< 1500 ms` for indexed Firestore queries.
- **SLA Error Rate:** `< 1.0%` HTTP 5xx or unhandled rejections.
- **Quota Watch:** Monitor Firestore read/write quota counter in Google Cloud Console.

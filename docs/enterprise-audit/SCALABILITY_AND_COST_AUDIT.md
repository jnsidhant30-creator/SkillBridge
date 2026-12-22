# SkillBridge — Scalability & Cost Audit

**Audit Date:** December 19, 2026  
**Scope:** Production bundle sizing, Firestore read/write amplification, concurrency contention, client-side aggregation, Firebase Spark vs. Blaze quota math, and forensic review of prior `load-tests/` artifacts.

---

## 1. Production Bundle & Frontend Delivery Regression

| Metric | Nov 26 Baseline (`FRONTEND_PERFORMANCE_REPORT.md`) | Verified Dec 19 Build (`npm run build`, Vite `8.4.1`) | Delta / Finding |
|---|---|---|---|
| **Entry JS (`index-*.js`)** | `325.54 kB` (`95.81 kB` gzip) | **`958.88 kB` (`283.92 kB` gzip)** | **+194.6% regression** (`firebase` SDK merged back into `index-*.js` instead of splitting into `firebase-*.js`) |
| **Main CSS (`index-*.css`)** | `88.40 kB` (`15.47 kB` gzip) | `86.52 kB` (`15.26 kB` gzip) | Stable |
| **`institutionSearchIndex` chunk** | `572.75 kB` (`90.13 kB` gzip) | `572.75 kB` (`90.13 kB` gzip) | Still triggers Vite `>500 kB` warning |
| **Recharts (`BarChart-*.js`)** | `351.62 kB` (`102.15 kB` gzip) | `351.29 kB` (`101.96 kB` gzip) | Properly lazy-loaded |

**Impact:** On campus Wi-Fi or 4G mobile devices, nearly `959 kB` of minified JS (~`284 kB` gzip) must be downloaded, parsed, and evaluated on initial load even for static public pages (`/`, `/privacy-policy`).

---

## 2. Backend & Firestore Scalability Bottlenecks

### 2.1 `AdminService.getOverviewStats()` Unbounded Scans (Capped at 250/collection)
- **Location:** [src/services/adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L76-L157)
- **Behavior:** Executes 6 concurrent `getDocs(query(..., limit(250)))` calls across `students`, `institutions`, `industries`, `opportunities`, `applications`, and `users`.
- **Impact:**
  1. **Accuracy Breakdown >250 Records:** Once an institution or platform exceeds 250 students/applications, `AdminDashboard` silently displays `250` as the total count!
  2. **Cost Amplification:** Every admin dashboard load consumes up to `1,500` Firestore reads. Under 100 refreshes/day = `150,000` reads/day for admin overview alone.
- **Remediation:** Use Firestore `getCountFromServer()` aggregation queries or a Cloud Function-maintained `systemStats/overview` counter document.

### 2.2 Client-Side `AdminDataTable` Pagination
- **Location:** [src/components/admin/AdminDataTable.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/admin/AdminDataTable.tsx), [src/services/adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts)
- **Behavior:** Fetches up to `250`–`500` documents upfront and paginates/searches client-side. Records beyond `limit(250)` are unreachable via search/pagination.
- **Remediation:** Implement Firestore cursor pagination (`startAfter`, `limit(25)`) and indexed prefix/server search.

### 2.3 Unbounded `onSnapshot` Listeners in `App.tsx`
- **Location:** [src/App.tsx](file:///c:/Users/jnsid/Downloads/skill/src/App.tsx#L397-L426), [src/lib/firestoreService.ts](file:///c:/Users/jnsid/Downloads/skill/src/lib/firestoreService.ts#L204-L280)
- **Behavior:** Every authenticated `STUDENT` and `INSTITUTION` opens a persistent `onSnapshot` listener on **all** `PUBLISHED` opportunities (`where('status', '==', 'PUBLISHED')` with no `limit()`), and every `STUDENT`/`INDUSTRY` opens a listener on **all** their `applications` (with no `limit()`).
- **Cost & Bandwidth Math:** If 2,000 students are active during a placement drive and 200 published opportunities exist:
  - Initial connect: `2,000 × 200 = 400,000` reads.
  - Every time a single opportunity increments `appliedCount` (on every student application!), **all 2,000 connected listeners receive a live document delta**, generating `2,000` billable reads per application submitted ($O(N \times M)$ amplification)!
  - **2,000 students × 500 applications in a day = 1,000,000+ Firestore reads from `appliedCount` updates alone!**

### 2.4 Single-Document Write Contention (`oppRef.appliedCount`)
- **Location:** [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L971-L974)
- **Behavior:** `createApplicationAuthoritative` executes `transaction.update(oppRef, { appliedCount: FieldValue.increment(1) })` inside the student application transaction.
- **Impact:** Cloud Firestore limits sustained writes to a single document to ~1 write/second. During an IIT placement deadline rush (e.g., 100 students clicking "Apply" to a flagship company in 5 seconds), transactions contend on `oppRef`, causing `ABORTED` retries and user-facing failures—while also triggering the `onSnapshot` read storm described in §2.3.
- **Remediation:** Decouple `appliedCount` from `opportunities/{id}` into sharded counters (`opportunities/{id}/shards/{0..9}`) or asynchronous aggregation triggers, and remove `appliedCount` from student-subscribed opportunity docs.

### 2.5 `getInstitutionAnalytics` Query Fan-Out
- **Location:** [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L1924-L1940)
- **Behavior:** Loads all `students` for an institution, all `PUBLISHED` `opportunities`, and chunks `applications` and `certifications` using `where('studentId', 'in', chunk)` (30 IDs per query).
- **Impact:** For a single IIT cohort of `6,000` students, one call executes `6,000` student reads + `200` `applications` queries + `200` `certifications` queries + `1` full `opportunities` scan on every dashboard refresh. Exceeds Cloud Function memory/timeout limits at ~15,000+ students.
- **Remediation:** Store `institutionId` on `applications` and `certifications`, or maintain incremental rollup documents (`institutionAnalytics/{institutionId}`) updated via Firestore triggers/scheduled Cloud Functions.

---

## 3. Infrastructure Cost & Quota Risk Analysis

| Tier / Scenario | Spark Plan (Free) | Blaze Plan (Pay-as-you-go) | Risk Assessment |
|---|---|---|---|
| **Spark Plan Limits** | 50k reads/day, 20k writes/day, 100 concurrent connections; **no Cloud Functions outbound/runtime** | Usage-based (`$0.06 / 100k` reads, `$0.18 / 100k` writes) | **Spark cannot run Cloud Functions in production.** Even without Functions, `App.tsx` `onSnapshot` + `AdminService` exhausts 50k reads with <30 active users. |
| **IIT Pilot (3,000 students, current `onSnapshot` + `appliedCount` coupling)** | Blocked | ~3M–10M reads/day during active drives (`~$1.80–$6.00/day` reads, plus Cloud Function invocations) | **Unpredictable spike risk** if `onSnapshot` remains coupled to `appliedCount` mutations. |
| **Post-Remediation (Paginated queries, sharded counters, pre-aggregated stats)** | N/A (Blaze required for Functions) | ~150k–400k reads/day (`<$1/day` Firestore + minimal Functions cost) | Predictable, low institutional operating cost. |

---

## 4. Forensic Audit Summary of Existing `load-tests/` Artifacts

Direct review of [load-tests/EVIDENCE_AUDIT.md](file:///c:/Users/jnsid/Downloads/skill/load-tests/EVIDENCE_AUDIT.md) and [VERIFIED_LOAD_TEST_REPORT.md](file:///c:/Users/jnsid/Downloads/skill/VERIFIED_LOAD_TEST_REPORT.md) confirms:
- **Initial `LOAD_TEST_REPORT.md` / `LOAD_TEST_RESULTS.csv` (10–1,500 VUs, 2.45M requests, 30-min soak):** **Disproved / Fabricated** by prior forensic audit (generated via math formulas before `k6` was installed).
- **Subsequent Local Emulator Retest (`VERIFIED_LOAD_TEST_REPORT.md`):** Empirically executed with `k6 v2.3.0` against **local emulators** (`demo-skillbridge`). Demonstrated **250 VUs** with `0.00%` error rate (`P95 828 ms`), failing at **500 VUs** (`2.65%` error rate due to local Vite dev server TCP connection drops while Auth/Firestore emulators had `0%` errors).
- **Auditor Caveat:** Local emulator benchmarks do **not** measure real production Cloud Firestore distributed contention, real Cloud Functions cold starts, or Vercel Edge + GCP regional network latency.

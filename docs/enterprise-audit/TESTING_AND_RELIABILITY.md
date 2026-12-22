# SkillBridge — Testing & Reliability Audit

**Audit Date:** December 19, 2026  
**Objective:** Independently verify reported baselines, diagnose parallel Vitest worker heap exhaustion, validate emulator-dependent security suites, verify Cloud Functions tests, and execute safe 4-role authenticated browser smoke tests against local emulators.

---

## 1. Independent Baseline Verification Matrix

| Check | Previously Reported Baseline (`UI_UX_FINAL_AUDIT.md`) | Observed Result Today (Dec 19, 2026) | Status |
|---|---|---|---|
| **Frontend TypeScript (`npx tsc --noEmit`)** | PASS (`exit 0`) | **PASS (`exit 0`, 0 errors)** | Verified |
| **Functions TypeScript (`functions/npx tsc --noEmit`)** | Not reported | **PASS (`exit 0`, 0 errors)** | Verified |
| **Production Build (`npm run build`)** | PASS (`2,384` modules, `2.41s`–`8.76s`, main JS `325.54 kB`) | **PASS (`exit 0`, `2,389` modules, `3.33s`, main JS `958.88 kB`)** | Verified (bundle regression noted) |
| **Vitest Default Suite (`npx vitest run`)** | `28` passed, `2` skipped (`351` passed, `19` skipped) | **`30` passed \| `5` skipped (`35` files); `354` passed \| `47` skipped (`401` tests), `90.34s`** | Verified (5 new security/rollout suites added since Nov) |
| **Vitest Emulator Security Suites** | `2` emulator suites (`19` tests) | **`6` emulator files passed (`48/48` tests, `123.37s`, `exit 0`)** | Verified (`354 + 47 = 401` total) |
| **Functions App Workflow Unit Test (`functions/test/application-workflow.cjs`)** | Not reported | **FAIL (`3` passed, `1` failed, `exit 1`)** | New regression detected |
| **Public-Route Browser Checks** | `54` checks (`6` viewports × `9` routes) | **`9/9` public routes (`1440x900`) passed (`0` console/page errors, `0` overflow)** | Verified (1 viewport today) |
| **Authenticated 4-Role Browser Smoke Tests** | **NOT TESTED** in live browser | **EXECUTED** against local Chrome + Firebase Emulators (`STUDENT`, `INDUSTRY`, `INSTITUTION`, `ADMIN`) | Verified with 1 selector finding |

---

## 2. Root-Cause Analysis: Parallel Vitest Worker Heap Exhaustion

Previously, running `npx vitest run` with parallel workers failed with `exit 134` (V8 heap OOM at 4096 MB). Direct inspection of [src/lib/firebase.ts](file:///c:/Users/jnsid/Downloads/skill/src/lib/firebase.ts#L78-L96), [vitest.config.ts](file:///c:/Users/jnsid/Downloads/skill/vitest.config.ts#L9-L11), and Vitest stderr logs establishes the exact mechanism:

1. **Unconditional Emulator Socket Initialization in Test Mode:** `src/lib/firebase.ts:79` evaluates `import.meta.env.MODE === 'test'` and immediately invokes `connectFirestoreEmulator(db, '127.0.0.1', 8080)` (alongside Auth, Storage, Functions).
2. **gRPC Retry Buffer Accumulation:** When `npx vitest run` executes without running emulators, every test file importing `firebase.ts` without mocking `firebase/firestore` logs:
   `GrpcConnection RPC 'Write'/'Listen' stream error. Code: 14 UNAVAILABLE: connect ECONNREFUSED 127.0.0.1:8080`
   and continuously retries with backoff timers and buffered streams.
3. **Large Static JSON + `jsdom` Multiplication:** Parallel worker processes simultaneously instantiate `jsdom` DOM environments and import `institutionSearchIndex.json` (572.75 kB) / `rajasthanComprehensiveDirectory.json` (2.6 MB), pushing aggregate worker memory past 4 GB.
4. **Current Mitigation:** [vitest.config.ts](file:///c:/Users/jnsid/Downloads/skill/vitest.config.ts#L9-L11) now pins `fileParallelism: false` and `maxWorkers: 1`, which stabilizes `npx vitest run` (`exit 0`, `90.34s`). However, this masks the underlying leak: tests that do not need Firestore should mock `src/lib/firebase.ts` or gate `connectFirestoreEmulator` on an explicit env var (`FIRESTORE_EMULATOR_HOST` / `VITE_USE_FIREBASE_EMULATORS`).

---

## 3. Prerequisites & Results for Emulator-Dependent Suites

### Prerequisites Verified
- **Java Runtime:** OpenJDK `21.0.13.1` LTS (required by Firestore Emulator).
- **Firebase CLI:** `firebase-tools` `15.30.1`.
- **Compiled Functions:** `functions/lib/index.js` built from `functions/src/*.ts`.
- **Local Ports Free:** `8080` (Firestore), `9099` (Auth), `9199` (Storage), `5001` (Functions), `4000` (Emulator UI).
- **Isolation:** Executed with `--project demo-skillbridge` via `firebase emulators:exec`, never touching `skillbridge-ff3f4`.

### Emulator Suite Breakdown (`6` files, `48` tests passed)
1. `src/__tests__/firestore_security.test.ts` — **23/23 passed** (role immutability, pending org isolation, `AUTHORIZED_ADMIN_UID` guard, cross-institution student/cert/placement isolation, scoped list queries).
2. `src/__tests__/storage_security.test.ts` — **3/3 passed** (`verification_documents`, `messageAttachments`, `resumes`/`certificates`/`portfolio` with `storageAccessGrants` and per-file consent).
3. `src/__tests__/functions_security.test.ts` — **8/8 passed** (`setUserRoleClaim`, `syncUserRoleClaim`, `verifyStudentCredential`, `getInstitutionAnalytics`, `searchMentors`, `createApplicationAuthoritative`/`withdrawApplicationAuthoritative`, `scheduleInterviewAuthoritative`, `submitAssessmentAuthoritative`, `adminExportDatasetAuthoritative`).
4. `src/__tests__/rollout_blockers.test.ts` — **4/4 passed** (1 non-emulator `getBlob` test + 3 emulator migration/backfill/org-claim tests).
5. `src/__tests__/directory_projection.test.ts` — **3/3 passed** (Firestore trigger projections, search, backfill).
6. `src/__tests__/registration_architecture.test.ts` — **7/7 passed** (atomic batch registration and cross-role rejection).

---

## 4. Broken / Stale Tests & Coverage Gaps

### Verified Failure: `functions/test/application-workflow.cjs`
- Command: `node --test functions/test/application-workflow.cjs` (`npm --prefix functions run test:applications`)
- Outcome: **3 passed, 1 failed (`exit 1`)**.
- Failure: `student submits a project, recruiter reviews and shortlists, history is retained` threw `TypeError: Cannot read properties of undefined (reading 'find')` at `syncApplicationStorageGrant` (`functions/lib/index.js:109:37`) because the in-memory Firestore mock returns `{ empty: !found }` without `docs: []`.

### Missing Critical Test Coverage
1. **End-to-End Browser Placement, Interview & Certification Workflows:** No automated E2E tests exercise live Firestore persistence for interviews, placements, certifications, or notifications (because those services currently write to `localStorage`).
2. **`seasons.ts` and `tournaments.ts` Authorization Tests:** Zero tests cover these exported endpoints.
3. **Storage & Firestore Rules Negative Edge Cases for `institutionStaff` `VIEWER`/`MENTOR` Restrictions:** Partially tested in `TEST 22`, but UI enforcement for staff roles does not exist yet.
4. **WCAG & Multi-Viewport Regression CI Gate:** Playwright checks exist only as ad-hoc audit runs, not in `package.json` CI scripts.

---

## 5. Authenticated 4-Role Browser Smoke Test Results (Local Emulators)

Executed using headless Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) + Playwright against `vite` (`127.0.0.1:4174`) connected to local Firebase Emulators (`demo-skillbridge`) with synthetic emulator-only accounts (`student.smoke@demo.local`, `industry.smoke@demo.local`, `institution.smoke@demo.local`, `admin.smoke@demo.local` mapped to `AUTHORIZED_ADMIN_UID`).

| Role / Route | Initial Landing & Heading | Tab Navigation Checks | Console / Page Errors | Overflow (`scrollWidth > innerWidth`) | Notes |
|---|---|---|---|---|---|
| **Public Routes (9)** | `/`, `/login`, `/register`, `/forgot-password`, `/about`, `/privacy-policy`, `/terms-and-conditions`, `/contact`, `/passport/nonexistent-check` | N/A | **0** / **0** | **0** | `/passport/nonexistent-check` remained in loading spinner at 1s snapshot (`bodyLen: 42`). |
| **Student** | `/student/dashboard` (`Hello, Smoke Student`) | **3/3 passed** (`Explore Opportunities`, `My Applications`, `Skill Passport`) | **0** / **0** | **0** | Clean navigation & rendering. |
| **Industry** | `/industry/recruitment` (`Recruitment Hub`) | **3/3 passed** (`Candidate Pipeline`, `Comparison Matrix`, `Talent Analytics`) | **0** / **0** | **0** | `/industry/analytics` chunk still settling at 600ms post-click (`h1` still read previous view heading). |
| **Institution** | `/institution/dashboard` (`Institution Dashboard`) | **0/2 button matches** (`Skill Intelligence`, `Certifications`) | **0** / **0** | **0** | `AppLayout.tsx:39` disables `AppSidebar` for `INSTITUTION`; modules render as dashboard links/cards rather than sidebar buttons. |
| **Administrator** | `/admin` (`Good morning, Administrator`) | **3/3 passed** (`Approvals & Accreditation`, `Institutions`, `Audit Logs`) | **0** / **0** | **0** | Clean access & navigation under emulator custom claims. |

### Tests That Cannot Be Executed Safely in This Audit
- **Live Production Authenticated Smoke Tests (`skillbridge-ff3f4`):** Excluded per mandatory restriction against accessing/modifying live production accounts or data.
- **Production Firebase Concurrent Load & Cloud Function Cold-Start Benchmarks:** Cannot be executed without an isolated Firebase Blaze staging project.

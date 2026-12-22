# Technical Interview Guide — SkillBridge P1 Architecture & Security

Designed to prepare the developer for principal/senior full-stack systems & AppSec interviews based strictly on P1 code actually implemented in this repository.

---

## Question 1: Why didn't Firestore `rules` alone prevent `Null value error` when checking unverified institutions or first-time learning progress?
- **What interviewers test:** Deep understanding of Firestore Rules evaluation semantics vs. static query constraints (`rules are not filters`).
- **Evidence from repo:**
  1. Changing `isAffiliatedInstitution()` (`firestore.rules`) to fail closed (`'institutionAffiliationStatus' in studentData && studentData.institutionAffiliationStatus == 'VERIFIED'`) broke unscoped `students` queries (`where('institutionId', '==', id)` alone) because Firestore requires list queries to statically prove every returned document matches rules. Adding `.where('institutionAffiliationStatus', '==', 'VERIFIED')` in `FirestoreDataService.getStudents()` + a composite index `(institutionId, institutionAffiliationStatus)` in `firestore.indexes.json` satisfied static rule checking.
  2. Calling `getDoc()` on a non-existent document (`learningProgress/{uid}_{resId}` before first click) caused `resource.data.studentId == request.auth.uid` to fail with `Null value error`. Adding `(resource == null && progressId.matches('^' + request.auth.uid + '_.*'))` fixed non-existent owner reads without exposing other users' IDs.

## Question 2: How did you prevent `localStorage` fallback from hiding backend security failures?
- **Evidence from repo (`src/lib/runtimeMode.ts`):**
  - During P1, every migrated service (`CertificationService`, `InterviewService`, `PlacementService`, `NotificationService`, `LearningService`, `CareerService`, `DevelopmentPlanService`, `InstitutionAnalyticsService`) removed catch-block `localStorage` fallbacks in browser/emulator execution.
  - Only `isUnitTestFixtureMode()` (`NODE_ENV === 'test' && !FIRESTORE_EMULATOR_HOST && !FIREBASE_AUTH_EMULATOR_HOST && !auth?.currentUser`) unlocks in-memory unit fixtures. If Firebase Auth or rules reject a request in production or emulator mode, the error propagates explicitly to the UI/caller (`p1_end_to_end_workflows.test.ts` verifies explicit rejection when unauthenticated).
  - Real bug caught via tests: `NotificationService` initially fell back to `caller.authUid` when `auth.currentUser` was null; removing `caller.authUid` fallback ensured unauthenticated mutations fail cleanly.

## Question 3: Why keep recruiter interview notes in a separate collection (`recruiterNotes`) instead of filtering fields on read?
- **Evidence from repo (`functions/src/index.ts`, `firestore.rules`):**
  - Firestore document reads are all-or-nothing: any rule allowing a student to `get`/`list` `interviews/{id}` exposes every field stored on that document directly over the Firestore REST/WebChannel API, even if the React UI hides `.notes`.
  - Storing internal notes exclusively in `recruiterNotes/int_{interviewId}` with a rule denying students and institutions ensures confidentiality at the database boundary (`assertFails(getDoc(doc(stuFs, 'recruiterNotes', ...)))` verified in E2E tests).

## Question 4: Why did parallel Vitest cause V8 heap exhaustion, and how did you resolve it without losing emulator coverage?
- **Evidence from repo (`src/lib/firebase.ts`, `vitest.config.ts`, `package.json`):**
  - `firebase.ts` previously connected to localhost emulators (`connectFirestoreEmulator`, etc.) unconditionally whenever `MODE === 'test'`, even when no emulator process was running. Across parallel Vitest workers, dozens of unMocked imports initialized Firestore networking/retry buffers and exhausted heap memory.
  - Gating SDK initialization on `hasExplicitEmulatorEnv` (`VITE_USE_FIREBASE_EMULATORS === 'true'` or `FIRESTORE_EMULATOR_HOST`) reduced parallel unit-test runtime across all `38` files (`358` tests) to `~28s` cleanly, while `npm run test:emulators` executes all `9` emulator suites sequentially (`--no-file-parallelism`) so suites never race on `resetAll()`.

## Question 5: How does your institutional trust model handle a college onboarding where the coordinator UID differs from the pre-seeded institution document ID, and why don't you auto-verify `.ac.in` emails?
- **Evidence from repo (`functions/src/index.ts`, `RegisterForm.tsx`):**
  - Email domains are insufficient because alumni addresses, compromised student accounts, or generic subdomains do not prove active institutional coordinator authority or current student enrollment.
  - Organization signups enter `PENDING` / `PENDING_APPROVAL` and must pass manual Platform Admin review (`adminApproveOrganizationAccount`). `resolveOrganizationProfile()` safely binds a differing canonical `organizationRecordId` to the coordinator UID while verifying ownership (`permission-denied` on foreign docs), and `AdminService` propagates `partialSuccess` warnings if Auth claims sync fails.

## Question 6: When should you shard `appliedCount` instead of updating the `opportunities/{id}` doc inside `createApplicationAuthoritative`?
- **Evidence from repo (`functions/src/index.ts`, `firestoreService.ts`):**
  - Currently `createApplicationAuthoritative` increments `appliedCount` inside the same Firestore transaction (`oppRef`), prioritizing atomic consistency (`application-workflow.cjs`) for typical campus batches.
  - Under simultaneous burst traffic (>25–50 applicants/sec on one flagship listing), shared writes trigger transaction retries and `onSnapshot` fan-out across connected student clients (already mitigated on read via `limit(100)` listeners). Decoupling `appliedCount` via post-commit distributed shards (`opportunities/{id}/appliedCountShards/{0..9}`) is an explicit P2 optimization when pilot telemetry demands high-concurrency mega-drives.

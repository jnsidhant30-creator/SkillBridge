# Service-by-Service Migration Report (P1)

**Cross-Cutting Principle:** All domain services check `isUnitTestFixtureMode()` (`src/lib/runtimeMode.ts`). Unit test offline isolation retains in-memory test fixtures only when running in Vitest without emulators or Firebase users; browser and emulator runtimes communicate exclusively with Firestore and Cloud Functions without `localStorage` fallback.

---

## Module Migration Status Matrix

| Stage | Module / Service | Cloud Functions / Rules Used | Client Callers Wired | Status |
|---|---|---|---|---|
| **Stage 3** | **Institution Analytics** (`InstitutionAnalyticsService`) | `getInstitutionAnalytics` (real `students`, `placements`, `learningProgress`, `learningResources`, `studentCareerTargets`, `careerTargets`, `dataAvailability` flags, cohort filters, bounded caps) | `InstitutionDashboard.tsx` (`customRole` from AuthContext, missing-data banners, retry control) | **Completed** |
| **Stage 4** | **Certifications & Passports** (`CertificationService`, `passportService`) | `certifications` collection + `verifyStudentCredential` (`VERIFIED`/`REJECTED`/`REVOKED`) + `publishPublicPassport` immediate scrub on revoke | `StudentCertificationsView.tsx`, `InstitutionDashboard.tsx` | **Completed** |
| **Stage 5** | **Interview Scheduling** (`InterviewService`) | `scheduleInterviewAuthoritative` + `updateInterviewAuthoritative` + `interviews` + isolated `recruiterNotes/int_{id}` | `ScheduleInterviewModal.tsx`, `CandidateDossierModal.tsx`, `StudentPlacementsView.tsx`, `StudentInterviewPlacementDetails.tsx` | **Completed** |
| **Stage 6** | **Notifications** (`NotificationService`) | Normalized `notifications` (`recipientId`/`userId`, `isRead`/`read`), paginated query, `writeBatch` markAllAsRead, server `emitDomainNotification` helper | `NotificationCenter.tsx` | **Completed** |
| **Stage 7** | **Learning & Career Development** (`LearningService`, `CareerService`, `DevelopmentPlanService`) | `learningResources`, `learningProgress`, `careerTargets`, `studentCareerTargets`, `learningPlans`; URL sanitization via `sanitizeExternalUrl()` | `LearningDashboard.tsx`, `StudentCareerDashboard.tsx` | **Completed** |
| **Stage 8** | **Placement Management** (`PlacementService`) | `createPlacementOfferAuthoritative`, `respondToPlacementOfferAuthoritative`, `updatePlacementStatusAuthoritative`, `placements` transition rules | `ExtendPlacementOfferModal.tsx`, `CandidateDossierModal.tsx`, `StudentPlacementsView.tsx`, `StudentInterviewPlacementDetails.tsx` | **Completed** |
| **Stage 9** | **Institutional Onboarding & Affiliation Verification** (`AffiliationService`) | `submitAffiliationRequestAuthoritative`, `reviewAffiliationRequestAuthoritative`, `affiliationRequests`, `institutions`/`industries` `PENDING_APPROVAL` batch creation | `RegisterForm.tsx`, `StudentProfileView.tsx`, `InstitutionDashboard.tsx` | **Completed** |
| **Stage 10** | **Bounded Queries & Overview Stats** (`FirestoreDataService`, `AdminService`) | `limit(100)` on `onSnapshot` listeners; `getCountFromServer()` on `AdminService.getOverviewStats()` with mock-safe fallback | `App.tsx`, `AdminDashboard.tsx` | **Completed** |
| **Stage 11** | **Test Runtime Isolation** (`src/lib/firebase.ts`, `vitest.config.ts`) | Conditional emulator attachment requiring explicit env flags; parallel Vitest restored (`fileParallelism` enabled) | Unit & Emulator Test Suites | **Completed** |

---

## Notable Defects Discovered and Fixed During Migration
1. **`FieldPath.documentId()` undefined inside Cloud Functions (`functions/src/index.ts`):** `getInstitutionAnalytics` crashed with `INTERNAL [500]` when resolving `studentCareerTargets` by document ID via `admin.firestore.FieldPath` rather than modular `FieldPath` from `firebase-admin/firestore`. Fixed and verified in E2E tests.
2. **Non-existent document read null error on `learningProgress` (`firestore.rules` L402):** `LearningService.startLearningResourceAsync()` checks `getDoc(doc(db, 'learningProgress', progressId))` before creating progress, which previously threw `PERMISSION_DENIED: Null value error` when `resource == null`. Fixed with key-prefixed owner existence guard (`resource == null && progressId.matches('^' + request.auth.uid + '_.*')`).
3. **Notification offline fallback loophole (`src/services/notificationService.ts`):** `auth?.currentUser?.uid || caller.authUid` allowed unauthenticated callers passing a synthetic `caller.authUid` to attempt Firestore reads/updates instead of failing on missing Firebase authentication. Fixed strictly to require `auth?.currentUser?.uid`.
4. **Missing auto-ID in `DevelopmentPlanService.savePlanAsync()`:** Calling `savePlanAsync()` with an unsaved plan lacking `id` previously passed `undefined` to `doc(db, 'learningPlans', plan.id)`. Added safe deterministic fallback ID generation (`plan_${studentId}_${Date.now()}`).
5. **`InstitutionDashboard.tsx` TypeScript & AuthContext alignment:** Fixed `customRole` nullability narrowing, `CertificationService.reviewCertificationAuthoritative` argument signature, and `issuingOrganization` field rendering.

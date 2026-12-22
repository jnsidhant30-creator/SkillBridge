# SkillBridge — Phase 2 (P1) Baseline and Change Manifest

**Phase:** Phase 2 (P1) — Authoritative Backend, Institutional Trust and Data Integrity  
**Date:** December 20, 2026  
**Workspace:** `C:\Users\jnsid\Downloads\skill` (`skillbridge-ff3f4` in `.env.example`; local verification uses `demo-skillbridge` emulators)

---

## 1. Pre-P1 Git State & Cryptographic Integrity Baseline

- **Total `git status --porcelain` entries:** `58` (`28` staged entries in index, `3` untracked: `docs/`, `src/lib/urlSafety.ts`, `src/__tests__/p0_remediation_security.test.ts`).
- **SHA-256 of `git diff --cached`:** `9D6E07C0232E7D4212738048CB5FC421659806DE37D748EAA598FAC8585C8BA9`

### Staged Index Blob Checksums (28 Entries Preserved Byte-for-Byte)

| File | Git Staged Blob SHA-1 |
|---|---|
| `.env.example` | `83d92c8297d606927ef87af532463061f340ba89` |
| `firestore.rules` | `d405da73fc26f37c6818dc90fdf67c3fafb79863` |
| `functions/lib/index.js` | `e5b16950d836bf559564d8ca5998b98ecf24bd31` |
| `functions/lib/index.js.map` | `e3e6d4db8e4d2c26c2bea8fe9ab84fdf40f0cba7` |
| `functions/lib/searchFunctions.js` | `56a406817a20b97993b55dc0b19f433385c381c6` |
| `functions/lib/searchFunctions.js.map` | `f68b2630279b1a524b663d1486fb6d2867a6717f` |
| `functions/src/index.ts` | `8bfca80ff043b9dfcb3e8ac6134f10fdc00cb67f` |
| `functions/src/searchFunctions.ts` | `bac7ded952699882ca8ef62dbbd0b6d772f81756` |
| `load-tests/.env.example` | `bb7ecb39b2279f0c81a854dd335c02cc4815b04c` |
| `load-tests/README.md` | `91dd733b03e03c92314d4609be90d42b54cafed3` |
| `scripts/audit_stale_org_claims.cjs` | `84fa9d1b3b2fc08a494291d0cd5d07d0898977d2` |
| `scripts/backfill_storage_access_grants.cjs` | `d593a95648f171fe9d77671c3365848245c1d464` |
| `scripts/migrate_legacy_resume_paths.cjs` | `9f46d19f15d90ddf56bf723e4b59d92c5f8fef71` |
| `src/__tests__/firestore_security.test.ts` | `3320a51effd6887e5c5429cec8e1cca4fb719b7e` |
| `src/__tests__/functions_security.test.ts` | `bd8a7e3f1ba7697665ad7021ad9356635d5567ca` |
| `src/__tests__/rollout_blockers.test.ts` | `0cb64f769409e468664f85658cc5d104fcfe6afa` |
| `src/__tests__/storage_security.test.ts` | `8d9609856e2887b972a5e51e20bdb9beeeb7dcf9` |
| `src/components/industry/CandidateDossierModal.tsx` | `a7445af8f0b9d03cc67ae25ef60b1a316f073dec` |
| `src/components/student/StudentApplicationsView.tsx` | `7b7f18f041fdbe2b05b0bafe455147ec635d0d4a` |
| `src/components/student/StudentOpportunitiesView.tsx` | `fa1c26ab57a2f33bb187be474f57db85fc549a5b` |
| `src/lib/firestoreService.ts` | `fa5c07aba2c582836a968d4a6bc2d4dcf12ed76f` |
| `src/lib/storageFileHelper.ts` | `370cbbd8064572d8d77327caec1c4cf4a77a54d2` |
| `src/services/applicationService.ts` | `2b287ea7b8ba1e8a1ac2db29b1a771450991b4e8` |
| `src/services/conversationService.ts` | `74503858f32b05d2916b5dd0ab05776aa4be1c07` |
| `src/services/studentService.ts` | `b8dd85a2caf95b152284c45442ebe23bc11d8416` |
| `src/types/application.ts` | `194a7628abdbe2c0f3433cb2fb7efeceaff6fe72` |
| `src/types/user.ts` | `06edd27bb12247aae3716358225b0cf7a88a7c6b` |
| `storage.rules` | `89f4b7ab32a5e933779036614ebaa125e1b44894` |

### Key Working-Tree SHA-256 Checksums (Pre-P1)

| File | Pre-P1 SHA-256 |
|---|---|
| `firestore.rules` | `e482516faeae6caed9c69d70aeb8def6059427c702176ff2667fee93d4d6235b` |
| `firestore.indexes.json` | `6bbf82138b42c3898d456c3ebd5d9f6f8ad6a24a9e59066d244bfe1786fa1dc2` |
| `storage.rules` | `8c4a726c678872b714de6e904909bf3493bb0142d252f1a485be1ac367343ffb` |
| `functions/src/index.ts` | `9c24e2849b136a5516049bd1bbb9f5eb404aa4015381aa3b5ea17125cf11af2c` |
| `src/lib/firebase.ts` | `dfc1dc1ebbde1c918cf2783c8b5d266d54c11bb45f2f464d066d9fede62c654f` |
| `package.json` | `7a9988cef7d60fb...` (`7a9988cef7d6839fb7683661c1e8f2ecba800a7c8cd04ceb03943ca647f71e90d`) |
| `package-lock.json` | `5f4b6be56aee52aad8e3da126a45004becd71cad9dad874abd148ddaf91381bb` |
| `functions/package.json` | `8eae56e082559f3ae039fa613cbdbdd0ddd902303c9eebe2c714fe7ce25b994c` |
| `functions/package-lock.json` | `f9832e738d6bf596f5229fb47acd22b9d97d9388d09abde4abb2645011251838` |

---

## 2. Pre-P1 Dependency & Runtime Baseline

- **Toolchain:** Node `v24.22.3`, npm `11.19.1`, `firebase-tools` `15.30.1`, OpenJDK `21.0.13.1` LTS
- **Root Production Packages:** `@google/genai@^2.4.0`, `dotenv@^17.2.3`, `express@^4.21.2`, `firebase@^12.19.0` (`@firebase/firestore@4.17.2`, `@grpc/grpc-js@1.9.16`), `gaxios@^8.2.0`, `glob@^13.0.6` (`13.0.7`), `lucide-react@^0.546.0`, `motion@^12.23.24`, `react@^19.0.1`, `react-dom@^19.0.1`, `recharts@^3.10.1`
- **Functions Production Packages:** `firebase-admin@^12.0.0` (`12.7.0`), `firebase-functions@^5.0.0` (`5.1.1`), `uuid@10.0.0`, `semver@7.8.5`
- **Pre-P1 Test Results (End of P0):**
  - `npx tsc --noEmit`: Exit `0`
  - `npm --prefix functions run build`: Exit `0`
  - `npm run build` (Vite `v8.4.1`, `2390` modules): Exit `0`
  - `npx vitest run` (single-worker): `31 passed | 5 skipped (36)` files, `356 passed | 51 skipped (407)` tests, Exit `0`
  - `node --test functions/test/application-workflow.cjs`: `4/4` pass, Exit `0`
  - 7 Emulator Security Suites: `54/54` pass across `firestore_security` (23), `storage_security` (3), `directory_projection` (3), `registration_architecture` (7), `p0_remediation_security` (6), `functions_security` (8), `rollout_blockers` (4)
  - Browser smoke: `9/9` public routes + `4/4` roles + `5/5` mobile (`390x844`), `0` errors, Exit `0`

---

## 3. Planned P1 Change Manifest (Authorized Scope Only)

1. **Stage 1 (Residual P0 Closure):**
   - `firestore.rules` & `storage.rules`: Fail closed on missing/unverified `institutionAffiliationStatus`; enforce `'VERIFIED'` explicitly.
   - `functions/src/index.ts`: Server-side `verifyStudentAffiliation` / `requestStudentAffiliation` / `auditLegacyAffiliations` helpers; fix `adminApproveOrganizationAccount` `organizationRecordId` vs `cleanUid` lookup/sync; reconcile `verifyStudentCredential` to check `institutionAffiliationStatus === 'VERIFIED'`.
   - `src/services/adminService.ts` + Admin pages (`AdminApprovals.tsx`, `AdminInstitutions.tsx`, `AdminIndustries.tsx`, `AdminUsers.tsx`): Propagate `warning` / `claimsSynced` / `authSynced` partial-success responses visibly with retry support.
   - Legacy affiliation backfill/dry-run audit script under `scripts/` + `rollout_blockers.test.ts` / P1 tests.
2. **Stage 3 (Institution Analytics):**
   - `src/services/institutionAnalyticsService.ts` & `functions/src/index.ts`: Wire UI runtime to `getInstitutionAnalytics` (no fabricated numbers or `SkillBridgeStorage` browser fallback); verify affiliation status (`institutionAffiliationStatus === 'VERIFIED'`) when querying cohort metrics; distinguish missing data from zero; bound queries cleanly.
3. **Stage 4 (Certifications & Credential Verification):**
   - `src/services/certificationService.ts`, `src/components/student/StudentCertificationsView.tsx`, `src/components/institution/InstitutionDashboard.tsx` (or certification verification view), `functions/src/index.ts`, `firestore.rules`: Authoritative Firestore persistence + `verifyStudentCredential` / revocation callable; separate self-reported vs institution-verified credentials.
4. **Stage 5 (Interview Scheduling):**
   - `src/services/interviewService.ts`, `functions/src/index.ts`, `src/components/industry/ScheduleInterviewModal.tsx`, `src/components/industry/CandidateDossierModal.tsx`, `src/components/student/StudentPlacementsView.tsx`, `src/components/student/StudentInterviewPlacementDetails.tsx`, `firestore.rules`: Wire to `scheduleInterviewAuthoritative`, Firestore `interviews`, and new authoritative `updateInterviewAuthoritative` (reschedule/cancel/complete, idempotency, timezone preservation, strict privacy stripping `notes` for students/institutions).
5. **Stage 6 (Notifications):**
   - `src/services/notificationService.ts`, `src/components/common/NotificationCenter.tsx`, `functions/src/index.ts`, `firestore.rules`, `firestore.indexes.json`: Authoritative Firestore `notifications` reads (bounded pagination + `recipientId`/`userId`), `updateDoc` read/markAllRead, remove client `createNotificationInternal` arbitrary forging in browser runtime (use trusted Cloud Function triggers/callables for domain notifications).
6. **Stage 7 (Learning & Career Development):**
   - `src/services/learningService.ts`, `src/services/careerService.ts`, `src/services/developmentPlanService.ts`, `src/components/learning/LearningDashboard.tsx`, `src/components/student/StudentCareerDashboard.tsx`, `firestore.rules`, `firestore.indexes.json`: Persist `learningResources`, `learningProgress`, `careerTargets`, `studentCareerTargets`, and `learningPlans` in Firestore with strict student ownership and empty/error states.
7. **Stage 8 (Placement Management):**
   - `src/services/placementService.ts`, `functions/src/index.ts`, `firestore.rules`, `firestore.indexes.json`, `src/components/industry/ExtendPlacementOfferModal.tsx`, `src/components/industry/CandidateDossierModal.tsx`, `src/components/student/StudentPlacementsView.tsx`, `src/components/student/StudentInterviewPlacementDetails.tsx`: Authoritative Cloud Functions for `createPlacementOfferAuthoritative`, `respondToPlacementOfferAuthoritative`, and `updatePlacementStatusAuthoritative`; lock `placements` client writes in `firestore.rules`; reconcile placement counts in `getInstitutionAnalytics`.
8. **Stage 9 (Institutional Onboarding & Affiliation Verification):**
   - `src/components/auth/RegisterForm.tsx`, `src/components/student/StudentProfileView.tsx`, `src/components/institution/InstitutionDashboard.tsx`, `functions/src/index.ts`, `firestore.rules`: Pending institutional/employer onboarding flow into `PENDING` queue, student affiliation request submission + institutional coordinator verification/rejection/revocation UI + audit history.
9. **Stage 10 (Bounded Queries & Scalability):**
   - `src/lib/firestoreService.ts`, `src/App.tsx`, `src/services/adminService.ts`, `functions/src/index.ts`, `firestore.indexes.json`: Measure and bound `onSnapshot` listeners (`limit` + unsubscribe lifecycle), upgrade `AdminService.getOverviewStats()` to `getCountFromServer()` where accurate totals exceed 250, evaluate `appliedCount` contention/sharding and decouple `opportunities` subscription noise cleanly.
10. **Stage 11 (Test Infrastructure Reliability):**
    - `src/lib/firebase.ts`, `vitest.config.ts`, `package.json`: Gate emulator connections on explicit emulator env variables (`FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` / `VITE_USE_FIREBASE_EMULATORS === 'true'`), verify parallel unit tests complete cleanly without heap exhaustion, retain strict separation of unit vs emulator vs workflow vs E2E commands.

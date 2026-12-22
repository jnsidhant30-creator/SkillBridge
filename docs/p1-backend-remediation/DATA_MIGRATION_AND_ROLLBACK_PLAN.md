# Data Migration and Rollback Plan (Stage 12)

**Zero-Production-Access Policy:** All migration design and script verification below was tested exclusively against isolated synthetic Firebase Emulator datasets. No production database migration was performed.

---

## 1. Legacy Data Trustworthiness & Eligibility Matrix

Because pre-P1 browser `localStorage` (`SkillBridgeStorage`) is completely user-writable via browser developer tools, **untrusted client browser data must NEVER be promoted silently to verified authoritative state**.

| Domain Module | Pre-P1 Storage Location | Target Firestore Schema | Auto-Import Allowed? | Trust & Eligibility Rule |
|---|---|---|---|---|
| **Institutional Affiliation** | `students/{uid}.institutionId` without `institutionAffiliationStatus` | `students/{uid}.declaredInstitutionId`, `institutionAffiliationStatus`, `affiliationRequests/{uid}_{instId}` | **No (Reclassify only via script)** | Missing status reclassified strictly as `'UNVERIFIED'`, clearing unverified `institutionId` (`scripts/migrate_legacy_affiliations.cjs`). Verification requires explicit coordinator action (`reviewAffiliationRequestAuthoritative`). |
| **Certifications** | `sb_certifications` (`localStorage`) / legacy `students.certifications[]` | `certifications/{certId}` (`status`, `verified`, `verifiedByInstitutionId`) | **Self-Declared Draft Only (Manual UI)** | Never promoted as `'VERIFIED'`. Any legacy entry begins as `'SELF_DECLARED'` with `verified: false` until verified by an accredited institution via `verifyStudentCredential`. |
| **Interviews & Placements** | `sb_interviews`, `sb_placements` (`localStorage`) | `interviews/{id}`, `recruiterNotes/int_{id}`, `placements/{appId}` | **Denied** | Must be originated authoritatively via Cloud Functions (`scheduleInterviewAuthoritative`, `createPlacementOfferAuthoritative`) tied to a valid `applications/{id}` document (`SELECTED` for offers). |
| **Notifications** | `sb_notifications` (`localStorage`) | `notifications/{id}` (`recipientId`, `userId`, `isRead`, `read`) | **Denied** | Notifications are server/trigger generated (`createApplicationAuthoritative`, `reviewAffiliationRequestAuthoritative`, `verifyStudentCredential`, interview/placement callables). |
| **Learning & Career Plans** | `sb_learning_progress`, `sb_career_plans`, `sb_dev_plans` (`localStorage`) | `learningProgress/{uid}_{resId}`, `studentCareerTargets/{uid}`, `learningPlans/{planId}` | **Student Owner Re-Save Only (Self-Scoped)** | Students may save their own personal study progress and target preferences under strict `request.auth.uid == studentId` Firestore rules; never alters verified institutional scores. |

---

## 2. Legacy Institutional Affiliation Migration Procedure (`scripts/migrate_legacy_affiliations.cjs`)

### Implemented Behavior (Verified on Synthetic Emulator Records)
1. **Dry-Run Default (`apply: false`):** Scans `students` collection in batches without mutating records, outputting structured counters: `alreadyVerified`, `reclassifiedToUnverified`, `clearedRevokedOrRejected`, `unlinkedClean`, `appliedUpdates`.
2. **Preserve Already Verified Records:** Any student with `institutionAffiliationStatus === 'VERIFIED'` and non-empty `institutionId` is left untouched (`idempotent`).
3. **Reclassify Missing/Unverified Legacy Links:** When `institutionId` is non-empty and `institutionAffiliationStatus` is absent or `'UNVERIFIED'`, copies `institutionId` -> `declaredInstitutionId`, sets `institutionId = ''`, sets `institutionAffiliationStatus = 'UNVERIFIED'`, and stamps `affiliationMigratedAt`.
4. **Clean Rejected/Revoked Stale Links:** Ensures `'REJECTED'` and `'REVOKED'` student documents have `institutionId = ''`.
5. **Idempotency:** A second run on already migrated records results in `appliedUpdates: 0` (verified by test case in `src/__tests__/p1_residual_p0_closure.test.ts`).

---

## 3. Rollback & Recovery Design

| Scenario | Safe Rollback Mechanism | Data Integrity Safeguard |
|---|---|---|
| **Faulty `migrate_legacy_affiliations.cjs` Run** | Pre-migration Firestore export (`gcloud firestore export`) + restore only `declaredInstitutionId` / `institutionAffiliationStatus` diff from `auditLogs` / backup snapshot | Never re-enables missing-field `'VERIFIED'` rule fallback; rules fail closed by design |
| **P1 Cloud Function Regression** | Re-deploy previous tested Cloud Functions revision while retaining additive Firestore fields (`isRead` + `read`, `recipientId` + `userId`, dual `joinedPlacements` field) | Additive/backwards-compatible field writes prevent breaking older clients during rollback |
| **Frontend Service Regression** | Revert Vite static build on hosting CDN; backend Cloud Functions and `firestore.rules` remain authoritative | Clients cannot bypass server state machines even across mixed client versions |
| **Accidental Credential/Affiliation Revocation** | Reversible via coordinator re-invoking `verifyStudentCredential` or `reviewAffiliationRequestAuthoritative` (`VERIFIED`) | Every grant/revocation emits an immutable `auditLogs` trail entry with actor UID and timestamp |

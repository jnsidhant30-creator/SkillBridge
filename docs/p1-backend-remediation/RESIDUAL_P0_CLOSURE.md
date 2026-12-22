# Stage 1 — Mandatory Residual P0 Closure

**Scope:** Closure of remaining P0 security, authorization, synchronization, and dependency triage gaps prior to P1 service migrations.  
**Verification Basis:** Verified directly in source files (`firestore.rules`, `storage.rules`, `functions/src/index.ts`, `src/services/adminService.ts`, `scripts/migrate_legacy_affiliations.cjs`), production audit (`npm audit --omit=dev`), and emulator regression tests (`p1_residual_p0_closure.test.ts`, `rollout_blockers.test.ts`).

---

## 1A. Fail-Closed Institutional Affiliation Enforcement

### Vulnerability Fixed
Previously, `firestore.rules` and legacy fallback paths risked treating students with an assigned `institutionId` and a missing `institutionAffiliationStatus` field as implicitly `'VERIFIED'`. Any legacy self-declared or partially migrated record lacking explicit status verification could expose PII, resumes, or cohort controls to an organization without coordinator verification.

### Implemented Remediations
1. **Firestore Security Rules (`firestore.rules`):**
   - `isAffiliatedInstitution(studentData)` strictly requires BOTH `'institutionId' in studentData` AND `'institutionAffiliationStatus' in studentData && studentData.institutionAffiliationStatus == 'VERIFIED' && isCallerInstitutionIdMatch(studentData.institutionId)`. Missing, `'UNVERIFIED'`, `'PENDING_VERIFICATION'`, `'REJECTED'`, and `'REVOKED'` states fail closed.
   - `facultyCollaborations` rules updated to validate institution scope via `isCallerInstitutionIdMatch(...)` consistently.
2. **Cloud Storage Security Rules (`storage.rules`):**
   - `isAffiliatedInstitution(studentId)` checks `firestore.get(studentPath).data.get('institutionAffiliationStatus', 'UNVERIFIED') == 'VERIFIED'`. Missing field defaults to `'UNVERIFIED'` and is denied download access.
3. **Cloud Functions (`functions/src/index.ts`):**
   - `verifyStudentCredential` explicitly checks `studentData.institutionAffiliationStatus === 'VERIFIED'` before allowing institution credential review.
   - `getInstitutionAnalytics` filters and queries cohort records scoped strictly to `institutionAffiliationStatus == 'VERIFIED'`.
4. **Frontend Scoped Student Queries (`src/lib/firestoreService.ts`) & Composite Index (`firestore.indexes.json`):**
   - `FirestoreDataService.getStudents()` appends `where('institutionAffiliationStatus', '==', 'VERIFIED')` paired with composite index `(institutionId ASC, institutionAffiliationStatus ASC)` on `students` so Firestore list queries remain statically satisfiable by security rules.
5. **Idempotent Legacy Affiliation Audit & Migration Script (`scripts/migrate_legacy_affiliations.cjs`):**
   - Runs in `--dry-run` mode by default (`apply: false`).
   - Preserves existing `institutionAffiliationStatus === 'VERIFIED'` records only when already accompanied by a valid `institutionId`.
   - Never automatically upgrades historical missing/self-declared affiliations to `'VERIFIED'`; instead moves legacy unverified `institutionId` into `declaredInstitutionId`, clears `institutionId` to `""`, and sets `institutionAffiliationStatus: 'UNVERIFIED'`.
   - Clears stale `institutionId` links on `'REJECTED'` and `'REVOKED'` records.
   - Confirmed idempotent (`0` applied updates on second run in synthetic emulator verification). No production migration was executed.

---

## 1B. Organization Approval & Profile Reference Integrity

### Vulnerability Fixed
Organization records can have a distinct Firestore document ID (`organizationRecordId`) separate from the coordinator's Firebase Auth UID (`cleanUid`)—for example, pre-seeded institutional directory entities linked to an administrator login. Previously, approval or suspension logic could target the wrong document or leave foreign-owned organization documents unguarded.

### Implemented Remediations
- **Canonical Resolver (`functions/src/index.ts`):** Added `resolveOrganizationProfile(profileCol, cleanUid, requestedOrgId, userData)` across `adminApproveOrganizationAccount`, `adminSetUserAccountStatus`, and `syncUserRoleClaim`.
- **Ownership Validation:** Validates `existingOrg.userId` / `existingOrg.uid` against `cleanUid`, returning `permission-denied` if a caller attempts to link an organization record owned by another user.
- **State Synchronization:** Synchronizes `users/{uid}` (`organizationRecordId`, `institutionId`/`industryId`, `approvalStatus`, `status`), the canonical profile doc (`institutions/{orgId}` or `industries/{orgId}`), Firebase Auth custom claims (`role`, `institutionId`/`industryId`), and `revokeRefreshTokens` / Auth `disabled` state on suspension.

---

## 1C. Administrative Partial-Success Warning Propagation

### Vulnerability Fixed
UI calls to `AdminService.approveInstitution()`, `approveIndustry()`, and account status helpers previously discarded warnings when Firestore state updated but Firebase Auth claim synchronization (`claimsSynced: false`) or Auth account status updates (`authSynced: false`) failed partially.

### Implemented Remediations
- **Typed Result Contract (`src/services/adminService.ts`):** Defined `AdminActionResult` carrying `{ success, decision, organizationRecordId, claimsSynced, authSynced, partialSuccess, warning }`.
- **Explicit UID Propagation & Retry UI (`src/components/admin/AdminActionBanner.tsx`, `src/pages/admin/AdminApprovals.tsx`, `AdminInstitutions.tsx`, `AdminIndustries.tsx`, `AdminUsers.tsx`):** Passes explicit `targetUid` (`item.targetUid` / `userId`), computes `partialSuccess` whenever sync flags are false or warnings exist, and renders amber warning banners with an actionable `Retry Sync` control instead of reporting false full success.

---

## 1D. Dependency Triage & Test Reconciliation

1. **Applied Compatible Security Patch (`functions/`):**
   - Executed `npm --prefix functions update semver` (`7.8.5` -> `7.8.6`), resolving `GHSA-rfgr-cjwv-66j6` cleanly inside semver bounds. Functions production advisories decreased from `9` to `8`.
2. **Remaining Non-Major-Upgrade Blocked Advisories (`npm audit --omit=dev`):**
   - **Root (`6` advisories: `2` moderate, `4` high):**
     - `@grpc/grpc-js <=1.13.5` (`GHSA-m9gg-hp2v-232j`, `GHSA-f596-whhp-79r4`) via `@firebase/firestore` / `firebase@12.19.0`: Requires breaking `firebase@13.5.1` major upgrade. Browser bundles use WebChannel/REST transport rather than server-side gRPC, making browser runtime exposure non-reachable; Node server `server.ts` is contained/non-authoritative.
     - `glob <=14.0.5` & `minimatch` (`GHSA-qxr8-q827-836c`, `GHSA-c6wh-w8c3-cv3g`, `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`): Requires breaking `glob@15.0.9` major upgrade. Excluded under P1 constraints (`no npm audit fix --force` / broad upgrades).
   - **Functions (`8` moderate advisories):**
     - `uuid <11.1.1` (`GHSA-w5hq-g745-h8pq`) via `google-gax` / `teeny-request` / `firebase-admin@12.7.0`: Requires breaking `firebase-admin@14.7.0` major upgrade. Cloud Functions code relies on Node/Firestore IDs and auth tokens rather than passing untrusted user buffers to `uuid.v3/v5/v6`.
3. **Test Reconciliation:**
   - Default non-emulator Vitest skips (`56` tests across `5` emulator-only files plus guarded emulator describe blocks in `rollout_blockers`, `p0_remediation_security`, `p1_residual_p0_closure`, `p1_end_to_end_workflows`) are fully executed and reconciled via `npm run test:emulators`.

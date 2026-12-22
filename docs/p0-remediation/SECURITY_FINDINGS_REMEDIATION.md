# SkillBridge — Security Findings Remediation Summary (P0)

**Date:** December 20, 2026  
**Original Baseline Audit:** `docs/enterprise-audit/SECURITY_AUDIT.md` (not overwritten)

---

## Finding-by-Finding Status

| Finding ID | Severity | Title | Root Cause | Solution Implemented | Status |
|---|---|---|---|---|---|
| **SEC-CRIT-01** | Critical | Legacy gamification callables (`seasons.ts`, `tournaments.ts`) exposed without strict auth | `functions/src/index.ts` re-exported obsolete `seasons`/`tournaments` modules lacking centralized `requireAdmin` / `requireRole` checks. | Removed `export * from './seasons'` and `export * from './tournaments'` from `functions/src/index.ts` (line 2533). Added defense-in-depth `requireAdmin` / `requireRole` / active-status checks inside `seasons.ts` and `tournaments.ts`. Documented `firebase functions:delete` rollout step for any previously deployed live endpoints. | **Remediated locally** (production delete required at deploy) |
| **SEC-HIGH-01** | High | Client-side privileged org approval & suspension in `AdminService` | `AdminService` wrote approval/suspension updates directly to Firestore without updating Firebase Auth disabled state, revoking tokens, or syncing custom claims. | Hardened `adminSetUserAccountStatus` and `adminApproveOrganizationAccount` in `functions/src/index.ts` (auth disable, refresh token revocation, role-mismatch rejection, org profile sync, partial-failure warning reporting, unified `auditLogs`). Rewired all 11 `AdminService` methods to call them via `callAdminCallable`. | **Remediated locally** |
| **SEC-HIGH-02** | High | Role claim self-minting & missing `users/{uid}` fallback | `setUserRoleClaim` and `syncUserRoleClaim` permitted unsafe self-minting / legacy `students/{uid}` fallback when `users/{uid}` was missing or account was suspended. | Added `isDisallowedAccountStatus()` (`SUSPENDED`, `DEACTIVATED`, `REJECTED`). Required `users/{uid}` existence, role match, `approvalStatus === 'APPROVED'`, and active status in `setUserRoleClaim` and `syncUserRoleClaim`; removed `students/{uid}` fallback. | **Remediated locally** |
| **SEC-AFFIL (Stage 4)** | High | Self-declared `students/{uid}.institutionId` granted institutional privileges | Students could write `institutionId` directly; `firestore.rules` trusted `institutionId` without a verification status check. | Locked `institutionId`, `institutionAffiliationStatus`, `institutionVerifiedAt`, and `institutionVerifiedBy` in `firestore.rules` (`create` + `update`). Required `institutionAffiliationStatus == 'VERIFIED'` in `isAffiliatedInstitution()`. Separated self-declared `declaredInstitutionId` / `declaredInstitutionName` in `src/types/user.ts`, `StudentService`, and `StudentProfileView`. | **Remediated locally** (live data review required before tightening legacy default) |
| **SEC-HIGH-03** | High | Unauthenticated legacy Express endpoints in `server.ts` | Legacy `SkillBridgeStorage` routes (`/api/assessments*`, `/api/passport/:studentId`, `/api/passport/publish`, `/api/projects/:studentId`) remained mounted in `server.ts`. | Confirmed 0 active consumers; replaced all 6 routes with `legacyApiGone` returning HTTP `410 Gone`. | **Remediated locally** |
| **SEC-HIGH-04** | High | Unsafe external URLs (`javascript:`, `data:`, credentials) & `resumeUrl` / `institutionRequests` privacy exposure | Unvalidated external links rendered in `<a href>` and stored in `publishPublicPassport` / `createApplicationAuthoritative`; broad `institutionRequests` read rule. | Created `src/lib/urlSafety.ts` (`sanitizeExternalUrl`) and server-side `sanitizeHttpUrl` / `validateExternalResumeUrl` in `functions/src/index.ts`. Applied across `PublicPassportView`, `AdminApprovals`, `AdminInstitutions`, `AdminIndustries`, `publishPublicPassport`, and `createApplicationAuthoritative` (also blocking tokenized Storage URLs). Restricted `institutionRequests` reads to owner/admin in `firestore.rules`. | **Remediated locally** |
| **P0-5 (Index)** | Medium / Integrity | Missing `conversations` composite index | Queries in `conversationFunctions.ts:523-524` and `conversationService.ts:153-154` filter `participantIds` (`array-contains`) + order by `updatedAt` `DESC`. | Added composite index to `firestore.indexes.json`. | **Remediated locally** (deploy indexes before production launch) |
| **P0-6 (Workflow Test)** | Medium / Reliability | Failing `functions/test/application-workflow.cjs` | Mock query snapshot omitted `docs`, causing `TypeError` in `syncApplicationStorageGrant`. | Fixed mock to return `{ empty, docs }` and support `doc().set`/`.delete`; added storage access grant lifecycle assertions (`4/4` PASS). | **Remediated locally** |

---

## Detailed File Cross-Reference

- **Backend & Rules:** `functions/src/index.ts`, `functions/src/seasons.ts`, `functions/src/tournaments.ts`, `functions/lib/*`, `firestore.rules`, `firestore.indexes.json`, `server.ts`.
- **Frontend & Services:** `src/lib/urlSafety.ts`, `src/services/adminService.ts`, `src/services/studentService.ts`, `src/types/user.ts`, `src/components/student/StudentProfileView.tsx`, `src/components/passport/PublicPassportView.tsx`, `src/pages/admin/AdminApprovals.tsx`, `src/pages/admin/AdminInstitutions.tsx`, `src/pages/admin/AdminIndustries.tsx`.
- **Tests:** `functions/test/application-workflow.cjs`, `src/__tests__/p0_remediation_security.test.ts`.

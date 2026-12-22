# SkillBridge — Authorization and Identity Verification (Stages 1–3)

**Date:** December 20, 2026  
**Findings Covered:** `SEC-CRIT-01`, `SEC-HIGH-01`, `SEC-HIGH-02`

---

## Stage 1: Legacy Gamification Authorization (`SEC-CRIT-01`)

### Root Cause
`functions/src/index.ts` previously re-exported obsolete gamification callables (`seasons.ts`, `tournaments.ts`) with missing/insufficient server-side authorization checks.

### Consumer Check
Searched `src/`, `scripts/`, and `load-tests/` for references to `adminCreateSeason`, `adminUpdateSeasonStatus`, `setActiveTitle`, `joinTournament`, `startTournament`, and related collections — **0 active consumers found**.

### Implemented Controls
1. **Export removal:** Removed `export * from './seasons';` and `export * from './tournaments';` from `functions/src/index.ts` (line 2533 comment documents removal). Confirmed compiled `functions/lib/index.js` exports **none** of the 5 callables (asserted in `p0_remediation_security.test.ts`).
2. **Defense-in-depth inside source files:**
   - `functions/src/seasons.ts`: `adminCreateSeason` (line 14) and `adminUpdateSeasonStatus` (line 33) call `await requireAdmin(context);`; `setActiveTitle` (line 67) enforces `profile.approvalStatus === 'APPROVED'` and rejects `SUSPENDED`, `DEACTIVATED`, `REJECTED`.
   - `functions/src/tournaments.ts`: `joinTournament` (line 10) calls `await requireRole(context.auth.uid, 'STUDENT');`; `startTournament` (line 78) calls `await requireAdmin(context);`.

### Required Future Production Rollout Step
> **IMPORTANT:** Removing local exports does **not** delete functions that were previously deployed to Cloud Functions production. During an approved deployment window, an operator must verify deployed functions (`firebase functions:list`) and remove any live legacy endpoints using `firebase functions:delete adminCreateSeason adminUpdateSeasonStatus setActiveTitle joinTournament startTournament`.

---

## Stage 2: Authoritative Organization Approval & Suspension (`SEC-HIGH-01`)

### Root Cause
`AdminService` previously wrote privileged approval/suspension mutations directly from the client SDK to Firestore without updating Firebase Auth disabled state, revoking refresh tokens, or synchronizing authoritative custom claims.

### Implemented Controls

#### Server-Side (`functions/src/index.ts`)
1. **`adminSetUserAccountStatus` (`functions/src/index.ts:290-395`):**
   - Calls `await requireAdmin(context);`.
   - Blocks admin self-suspension (`cleanUid === context.auth.uid && status !== 'ACTIVE'`).
   - Requires non-empty `reason` for `SUSPENDED`.
   - Supports optional `organizationType` (`INSTITUTION` | `INDUSTRY`) and synchronizes matching profile doc (`status`, `approvalStatus`, `verificationStatus`, `verified`, `isSuspended`, `suspensionReason`).
   - Updates `users/{uid}` (`status`, `approvalStatus`, `statusChangeReason`).
   - Calls `auth.updateUser(cleanUid, { disabled: shouldDisableAuth })` and, for `SUSPENDED`/`DEACTIVATED`, calls `auth.revokeRefreshTokens(cleanUid)`.
   - Handles partial Auth sync failure cleanly without throwing after Firestore commit; returns `{ success: true, status, authSynced, warning? }` and writes unified `auditLogs` (`targetUid`, `targetId`, `targetType`, `previousStatus`, `newStatus`, `authSynced`, `authWarning`).
2. **`adminApproveOrganizationAccount` (`functions/src/index.ts:399-485+`):**
   - Calls `await requireAdmin(context);`.
   - Requires `reason` (minimum 5 chars) when `decision === 'REJECTED'`.
   - Rejects when neither `users/{uid}` nor org profile exists.
   - Rejects role mismatches (`userData.role !== role`).
   - Updates both `users/{uid}` and org profile (`institutions`/`industries`) with consistent `status`, `approvalStatus`, `verificationStatus`, and `verified`.
   - Sets `{ role, institutionId|industryId }` custom claims on `APPROVED`; clears custom claims (`{}`) and calls `auth.revokeRefreshTokens(cleanUid)` on `REJECTED`.
   - Returns `{ success: true, decision, organizationRecordId, claimsSynced, warning? }` and logs unified `auditLogs`.

#### Client-Side (`src/services/adminService.ts`)
- Added `AdminService.callAdminCallable<TReq, TRes>(name, payload)` (`src/services/adminService.ts:460-468`).
- Rewired `approveInstitution`, `rejectInstitution`, `suspendInstitution`, `reactivateInstitution`, `approveIndustry`, `rejectIndustry`, `suspendIndustry`, `reactivateIndustry`, `suspendStudent`, `reactivateStudent`, and `updateUserAccountStatus` to invoke the authoritative Cloud Functions instead of direct Firestore writes.
- Preserved existing Admin UI (`AdminApprovals`, `AdminUsers`, `AdminInstitutions`, `AdminIndustries`) and client-side precondition checks.

#### Subtle Implementation Nuances Noted (Follow-Up)
1. `adminApproveOrganizationAccount` currently resolves `profileRef` using `cleanUid` (`db.collection(profileCol).doc(cleanUid)`), even when `organizationRecordId` differs from `cleanUid`. Standard org records use `docId === uid`; non-UID org doc lookups should be reconciled in P1/P2.
2. `AdminService.approveInstitution` returns `{ success: Boolean(data?.success), error: undefined }` when `data?.warning` is present — surface `claimsSynced`/`authSynced` warnings visibly in the Admin UI during P1 so partial cross-service sync failures prompt admin retry.

---

## Stage 3: Role Claim & Registration Integrity (`SEC-HIGH-02`)

### Root Cause
`setUserRoleClaim` and `syncUserRoleClaim` previously allowed unsafe self-minting or legacy `students/{uid}` fallback when `users/{uid}` was missing.

### Implemented Controls (`functions/src/index.ts`)
- Added `isDisallowedAccountStatus(status)` (`functions/src/index.ts:73-75`) covering `SUSPENDED`, `DEACTIVATED`, and `REJECTED`.
- `setUserRoleClaim` (`functions/src/index.ts:197`):
  - Self-assignment of `STUDENT` now **requires** `targetUserSnap.exists && targetUserData.role === 'STUDENT' && targetUserData.approvalStatus === 'APPROVED' && !isDisallowedAccountStatus(targetUserData.status)`.
  - Admin organization claim grants also require `targetUserSnap.exists && targetUserData.role === role`.
- `syncUserRoleClaim` (`functions/src/index.ts:639`):
  - Removed legacy `students/{uid}` fallback when `users/{uid}` does not exist.
  - Enforces `isDisallowedAccountStatus()` so suspended, deactivated, or rejected accounts cannot refresh claims.

### Verified Emulator Evidence (`src/__tests__/p0_remediation_security.test.ts` — 6/6 PASS)
- Orphan `students/{uid}` without `users/{uid}` is **denied** by both `setUserRoleClaim` and `syncUserRoleClaim`.
- `SUSPENDED` student is **denied** by both `setUserRoleClaim` and `syncUserRoleClaim`.
- Legitimate `APPROVED` + `ACTIVE` student succeeds via `syncUserRoleClaim` (`role: 'STUDENT'`).
- Non-admin calling `adminApproveOrganizationAccount` or `adminSetUserAccountStatus` is **denied**.
- Admin self-suspension and role-mismatch org approval are **denied**.
- Legitimate org approval sets Auth custom claims + `users/{uid}` + org doc.
- Suspension disables Firebase Auth (`disabled: true`), sets org `verified: false`, revokes refresh tokens, and **blocks stale pre-suspension token claims** in Firestore security rules.

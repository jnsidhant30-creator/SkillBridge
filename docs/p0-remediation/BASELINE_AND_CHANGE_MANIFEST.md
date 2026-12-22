# SkillBridge — Baseline and Change Manifest (Phase 1B / P0)

**Date:** December 20, 2026  
**Project ID (`.env.example`):** `skillbridge-ff3f4` (all local tests run against isolated `demo-skillbridge` emulators)  
**Authorized Scope:** P0 Security and Data Integrity Remediation ONLY (Stages 0–10).

---

## Pre-P0 Verified Baseline (Phase 1 Audit)

| Check | Pre-P0 Result | Duration / Notes |
|---|---|---|
| Frontend TypeScript (`npx tsc --noEmit`) | Exit `0` | Clean |
| Functions TypeScript (`npm --prefix functions exec tsc -- --noEmit`) | Exit `0` | Clean |
| Production Build (`npm run build`) | Exit `0` | `vite v8.4.1`, `2389` modules, `3.33s`; `dist/assets/index-C17_7KWf.js` `958.88 kB` (`283.92 kB` gzip) |
| Default Vitest (`npx vitest run`, single-worker) | Exit `0` | `30 passed \| 5 skipped (35)` files; `354 passed \| 47 skipped (401)` tests (`90.34s`) |
| 6 Emulator Security Suites (`firebase emulators:exec`) | Exit `0` | `6/6` files; `48/48` tests (`123.37s`) |
| Functions App Workflow (`node --test functions/test/application-workflow.cjs`) | **Exit `1`** | `3` passed / `1` failed (`TypeError` in `syncApplicationStorageGrant` due to incomplete mock) |
| Root Prod Audit (`npm audit --omit=dev`) | Exit `1` | `6` advisories (`0` crit, `4` high, `2` mod) |
| Functions Prod Audit (`npm --prefix functions audit --omit=dev`) | Exit `1` | `9` advisories (`0` crit, `0` high, `9` mod) |
| Browser Smoke (Pre-P0) | Partial | `9` public routes + `4` roles loaded (`0` console/page errors, `0` overflow); Institution `0/2` button selector mismatch (`AppLayout.tsx:39` disables sidebar for `INSTITUTION`) |

**Toolchain Verified:** Node `v24.22.3`, npm `11.19.1`, `firebase-tools` `15.30.1`, OpenJDK `21.0.13.1` LTS, Chrome + Playwright.

---

## Pre-Existing Uncommitted Workspace State

- **42 pre-existing uncommitted Git entries** (28 staged entries in index, plus unstaged modifications across `.env.example`, `firebase.json`, `firestore.rules`, `functions/*`, `load-tests/*`, `package-lock.json`, `recoverStudent.js`, `scripts/*`, `server.ts`, `src/*`, `storage.rules`, `vercel.json`).
- **Phase 1 deliverable directory preserved untouched:** `docs/enterprise-audit/` (12 reports).
- **Zero Git commits, pushes, merges, stashes, resets, or branch creations executed.**

---

## P0 Change Manifest (Exact Files Modified / Added)

### Modified Files (Authorized P0 Scope Only)

| File | Stage | Purpose |
|---|---|---|
| `functions/src/index.ts` | Stages 1, 2, 3, 6 | Removed `seasons`/`tournaments` exports; hardened `adminSetUserAccountStatus`, `adminApproveOrganizationAccount`, `setUserRoleClaim`, `syncUserRoleClaim`; added `isDisallowedAccountStatus`, `sanitizeHttpUrl`, `validateExternalResumeUrl`; applied URL checks in `publishPublicPassport` and `createApplicationAuthoritative`. |
| `functions/src/seasons.ts` | Stage 1 | Defense-in-depth: enforced `requireAdmin(context)` on `adminCreateSeason`/`adminUpdateSeasonStatus` and active/approved status check on `setActiveTitle`. |
| `functions/src/tournaments.ts` | Stage 1 | Defense-in-depth: enforced `requireRole(context.auth.uid, 'STUDENT')` on `joinTournament` and `requireAdmin(context)` on `startTournament`. |
| `functions/lib/*` | Build Output | Recompiled TypeScript output (`index.js`, `seasons.js`, `tournaments.js`, maps) via `npm --prefix functions run build`. |
| `functions/test/application-workflow.cjs` | Stage 7 | Fixed mock query snapshot (`docs`) and `doc().set`/`.delete`; added storage access grant assertions. |
| `firestore.rules` | Stages 4, 6 | Locked `institutionId` / `institutionAffiliationStatus` / `institutionVerifiedAt` / `institutionVerifiedBy` on student create/update; required `institutionAffiliationStatus == 'VERIFIED'` (default `'VERIFIED'` for legacy compat) in `isAffiliatedInstitution`; scoped `institutionRequests` reads to owner/admin. |
| `firestore.indexes.json` | Stage 7 | Added composite index on `conversations` (`participantIds` CONTAINS + `updatedAt` DESC). |
| `server.ts` | Stage 5 | Replaced 6 unauthenticated legacy `SkillBridgeStorage` routes with HTTP `410 Gone` handler (`legacyApiGone`). |
| `src/services/adminService.ts` | Stage 2 | Added `callAdminCallable`; rewired all institution/industry/student approve, reject, suspend, reactivate, and status update methods to `adminApproveOrganizationAccount` / `adminSetUserAccountStatus`. |
| `src/types/user.ts` | Stage 4 | Added optional `declaredInstitutionId`, `declaredInstitutionName`, and `institutionAffiliationStatus` to `Student`. |
| `src/services/studentService.ts` | Stage 4 | Initialized `institutionId: ''` on create; stored user input in declared fields; stripped authoritative affiliation fields on update. |
| `src/components/student/StudentProfileView.tsx` | Stage 4 | Updated institution selection/input handlers to write declared fields instead of authoritative `institutionId`. |
| `src/components/passport/PublicPassportView.tsx` | Stage 6 | Validated `credentialUrl`, `githubUrl`, and `liveUrl` via `sanitizeExternalUrl` with `rel="noopener noreferrer"`. |
| `src/pages/admin/AdminApprovals.tsx` | Stage 6 | Validated `item.website` via `sanitizeExternalUrl(..., true)`. |
| `src/pages/admin/AdminInstitutions.tsx` | Stage 6 | Validated `inst.website` via `sanitizeExternalUrl(..., true)`. |
| `src/pages/admin/AdminIndustries.tsx` | Stage 6 | Validated `ind.website` via `sanitizeExternalUrl(..., true)`. |

### New Files Created

| File | Stage | Purpose |
|---|---|---|
| `src/lib/urlSafety.ts` | Stage 6 | Shared strict URL parser/validator (`http:`/`https:` only, no embedded credentials, max 2048 chars). |
| `src/__tests__/p0_remediation_security.test.ts` | Stages 1–6 | Unit + emulator regression test suite covering all P0 security remediations. |
| `docs/p0-remediation/*.md` | Stage 10 | 10 P0 remediation reports (this directory). |

# SkillBridge — Remaining Risks, Rollout Requirements, and Blockers

**Date:** December 20, 2026  
**Scope:** Items intentionally outside P0 authorization or requiring production deployment actions after owner approval.

---

## Mandatory Production Rollout Steps (NOT Executed in P0)

1. **Delete previously deployed legacy gamification Cloud Functions:**
   - Local export removal in `functions/src/index.ts` does **not** remove endpoints already deployed to GCP/Firebase.
   - Operator action during approved deploy:
     ```bash
     firebase functions:list
     firebase functions:delete adminCreateSeason adminUpdateSeasonStatus setActiveTitle joinTournament startTournament
     ```
2. **Deploy updated Firestore rules, indexes, and Cloud Functions together:**
   - Deploy `firestore.rules`, `firestore.indexes.json` (includes new `conversations` composite index), and rebuilt `functions/`.
   - Confirm `vercel.json` / hosting rewrites do **not** expose `server.ts` as an active API backend.
3. **Manual production review of legacy `students/{uid}.institutionId` records:**
   - Because `firestore.rules` defaults missing `institutionAffiliationStatus` to `'VERIFIED'` for backward compatibility with legitimate pre-P0 records, perform a read-only audit of live `students` before any IIT pilot.
   - Backfill confirmed affiliations with `institutionAffiliationStatus: 'VERIFIED'` and unverified records with `'UNVERIFIED'` (copying self-declared value into `declaredInstitutionId`), then flip the rule default to `'UNVERIFIED'` in P1.
4. **Run existing rollout migration scripts in production only after staging dry-runs:**
   - `scripts/audit_stale_org_claims.cjs`
   - `scripts/backfill_storage_access_grants.cjs`
   - `scripts/migrate_legacy_resume_paths.cjs`

---

## Subtle Implementation Follow-Ups Identified During P0

| Item | Risk | Recommended Phase |
|---|---|---|
| `adminApproveOrganizationAccount` uses `cleanUid` as `profileRef` even when `organizationRecordId` differs from `cleanUid` | Low (standard org records use `docId === uid`; non-UID org IDs would need lookup) | P1 |
| `AdminService.approveInstitution` suppresses `data.warning` when `claimsSynced === false` | Low/Medium (partial Auth sync failure could be missed by admin) | P1 |
| `semver@7.8.5` ReDoS advisory (`GHSA-rfgr-cjwv-66j6`) in `functions/` | Low (internal to `jsonwebtoken`; patch `7.8.6` available) | P1/P2 lockfile maintenance |
| `firebase@12.19.0` -> `@grpc/grpc-js@1.9.16` High advisory (`GHSA-m9gg-hp2v-232j`) and `firebase-admin@12.7.0` -> `uuid@10.0.0` Moderate (`GHSA-w5hq-g745-h8pq`) | Low runtime impact (browser SPA does not bundle `@grpc/grpc-js`; requires semver-major upgrade) | P2 |
| `glob@13.0.7` / `minimatch@10.2.6` in root `dependencies` | None at runtime (used only in `scripts/*.mjs`) | P2 (move to `devDependencies`) |
| Functions `engines.node` targets Node `20` while local host uses Node `24.22.3` | Medium (align runtime target & CI Node version) | P2 |

---

## Previously Audited Non-P0 Risks Still Open (Unchanged by Design)

These findings belong to **P1 / P2 / P3** and were **not** authorized in Phase 1B:
- **P1:** `localStorage` split-brain in `InstitutionAnalyticsService`, `CertificationService`, `InterviewService`, `NotificationService`, `LearningService`, `CareerService`, and `PlacementService`.
- **P1:** Single-document counter contention (`appliedCount`), unbounded `App.tsx` `onSnapshot`, 250-doc `AdminService.getOverviewStats` scans, missing cursor pagination.
- **P1:** Organization/employer self-registration & IIT verification UI; DPDP / Grievance Officer legal disclosures; PITR + automated backups.
- **P2:** Bundle splitting (`index` `~959 kB` raw / `284 kB` gzip; `institutionSearchIndex` `573 kB`), repository script/archive cleanup, retiring `server.ts` entirely, gating `src/lib/firebase.ts` emulator auto-connect to fix parallel Vitest OOM (`fileParallelism: false` currently mitigates it).
- **P2:** Scoping institution updates on `students/{id}` to verification fields only; adding Admin UI tab for `moderationReports`.
- **P3:** Multi-admin RBAC with MFA, multi-recruiter teams, TnP policy engine, GitHub Actions CI/CD.

---

## Verification Environment Limitations

- All emulator tests verify **local rules and functions behavior**, not deployed production IAM, App Check enforcement, network latency, or GCP alerting.
- Windows Node 24 Functions emulator exhibited occasional cold-start discovery timeouts (`10s` default) and multi-suite worker spawn contention (`ENOENT` on missing cached ADC path) when running 7 emulator suites consecutively inside a single session; isolated runs and `FUNCTIONS_DISCOVERY_TIMEOUT=60` avoid this without altering application code.
- Production `npm` / Firebase credentials were **never** accessed.

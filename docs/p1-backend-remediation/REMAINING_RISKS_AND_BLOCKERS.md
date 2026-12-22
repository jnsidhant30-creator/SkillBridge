# Remaining Risks, Pilot Blockers & Pre-Production Requirements

**Scope Guard:** P1 completed backend persistence, residual P0 closure, and institutional affiliation trust workflows locally. Production deployment remains unauthorized until P2/rollout actions are approved and executed.

---

## 1. Remaining Institutional Pilot Blockers (Before Onboarding First Real Campus Cohort / IIT)

1. **Un-deployed Indexes, Rules & Cloud Functions:**
   - The new composite indexes (`students`, `notifications`, `interviews`, `certifications`, `learningPlans`, `affiliationRequests`) and P0/P1 rules/Cloud Functions exist locally only and have not been deployed to live Firebase.
2. **Legacy Production Endpoints / Functions Cleanup Required Before Go-Live:**
   - Removing local exports of legacy gamification functions (`seasons.ts` / `tournaments.ts`) does not delete already-deployed endpoints in Firebase Cloud Functions (`firebase functions:delete` required on rollout if previously deployed).
   - `server.ts` remains contained locally as a non-authoritative server artifact and must not be deployed as an alternative backend bypassing Cloud Functions.
3. **Single Platform Administrator SPOF (`AUTHORIZED_ADMIN_UID`):**
   - `functions/src/index.ts` and `firestore.rules` still authorize administrative privileges via a single hardcoded `AUTHORIZED_ADMIN_UID`. Production governance requires a multi-admin / break-glass identity rotation strategy before institutional pilot operation.
4. **Bulk Institutional Student Roster Onboarding & SIS Export (P2):**
   - Individual students can now submit affiliation verification requests reviewed by coordinators, which works for small cohorts, but onboarding 500–2,000+ campus students in one intake batch lacks CSV/SIS bulk import and multi-coordinator staff delegation UI.
5. **Firebase Blaze Plan, App Check Enforcement & Backup Policy Verification:**
   - `functions/` requires Firebase Blaze billing; Cloud Functions App Check verification (`verifications.app: "MISSING"` in local emulator logs) should be configured for production web builds, and scheduled automated Firestore PITR/GCS exports (`gcloud firestore export`) must be verified prior to live PII storage.

---

## 2. Technical Debt & Engineering Items Deferred to P2

1. **Client Bundle Code-Splitting (`npm run build`):**
   - Main bundle `dist/assets/index-*.js` is `965.01 kB` (`285.82 kB` gzip) and `institutionSearchIndex` is `572.75 kB` (`90.13 kB` gzip). Lazy route splitting and server/indexed directory search will reduce initial public landing payload.
2. **Major-Version Dependency Upgrades (`npm audit --omit=dev`):**
   - Root retains `6` vulnerabilities (`firebase@^12.19.0` -> `13.5.1` for `@grpc/grpc-js`; `glob@13` -> `15.0.9`), and `functions/` retains `8` moderate advisories (`firebase-admin@^12.7.0` -> `14.7.0` for `uuid`). Excluded under P1 narrow-patch rules; evaluate carefully in a dedicated upgrade branch.
3. **`functions` Node Engine Target (`20` vs `24`):**
   - Local environment runs `node@24` while `functions/package.json` specifies `20` (emulator emitted mismatch warning). Align runtime target during deployment preparation.
4. **`appliedCount` Mega-Drive Contention & Analytics Caching:**
   - Monitor concurrent application bursts; if single-posting burst concurrency exceeds transactional retry budgets in load tests, decouple `appliedCount` to a distributed counter shard in P2 and add cached snapshot summaries for large institutions (`>1,000` students).
5. **Workspace Hygiene:**
   - `28` pre-existing staged files, legacy root scripts (`recoverStudent.js`, `scripts/`), and `SkillBridge-Internship-Update/` still coexist in the workspace pending owner review and clean commit hygiene.
6. **Public Passport Non-Existent Document Rule Polish (`firestore.rules` L420):**
   - Unauthenticated `getDoc` on non-existent `publicPassports/{id}` hits `resource.data.isPublic == true` on null resource, emitting an expected `PERMISSION_DENIED` Null value error console line before UI renders `"Passport is Private"`. Adding `resource != null && resource.data.isPublic == true` in P2 keeps fail-closed behavior cleaner in browser console logs.

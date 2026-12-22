# SkillBridge — Executive Summary

**Audit Phase:** Phase 1 — Enterprise Technical Due Diligence  
**Audit Date:** December 19, 2026  
**Target Repository:** `C:\Users\jnsid\Downloads\skill` (Firebase Project ID in `.env.example`: `skillbridge-ff3f4`)  
**Audit Scope:** Read-only code, architecture, security, database/RBAC, testing, scalability, stakeholder, IIT pilot readiness, and technical hiring evaluation. Zero source edits, zero deployments, zero Git mutations, and zero production account access occurred.

---

## 1. Executive Determination

| Assessment Dimension | Verdict | Summary |
|---|---|---|
| **Overall Engineering Maturity** | **68 / 100** | Strong security-rules engineering, deterministic domain engines, and server-authoritative Cloud Functions on core workflows (`applications`, `assessments`, `messaging`, `search`), offset by split-brain `localStorage` vs Firestore persistence across secondary modules, un-wired Cloud Functions, and client-side scaling bottlenecks. |
| **IIT / Institutional Pilot Readiness** | **NOT READY (Conditional on P0/P1 Remediation)** | Requires wiring client services to existing Firestore/Cloud Function backends (`certifications`, `interviews`, `learningProgress`, `notifications`, `institutionAnalytics`, `adminApproveOrganizationAccount`), fixing gamification authorization bypasses (`seasons.ts`/`tournaments.ts`), completing DPDP Act legal disclosures, and implementing server-side pagination/aggregations. |
| **Public / Commercial Launch Readiness** | **BLOCKED** | Blocked by missing operator legal identity, registered office, Grievance Officer contact, retention policies, and security/architecture P0 items. |
| **Technical Hiring Portfolio Signal** | **Strong Mid-to-Senior Full-Stack Signal (with Targeted Review Questions)** | Demonstrates genuine depth in Firestore security rules, Cloud Functions transactions, deterministic scoring/matching, and automated emulator testing, while showing realistic growth areas in end-to-end backend wiring, bundle optimization, and repository hygiene. |

---

## 2. Verified Project Capabilities (Observed in Code & Execution)

1. **Multi-Role Authentication & Route Separation:** Firebase Auth (Email/Password + Google OAuth) backed by authoritative `users/{uid}` documents and custom claims, strictly isolating `STUDENT`, `INDUSTRY`, `INSTITUTION`, `PENDING_*`, `SUSPENDED`, and single-UID `ADMIN` (`AUTHORIZED_ADMIN_UID = 'vSqv8j3sima1LUvFSsaphAiwdKe2'`) views ([AuthContext.tsx](file:///c:/Users/jnsid/Downloads/skill/src/context/AuthContext.tsx), [App.tsx](file:///c:/Users/jnsid/Downloads/skill/src/App.tsx)).
2. **Server-Authoritative Core Workflows (Cloud Functions):**
   - **Applications:** Atomic transactional application creation (`createApplicationAuthoritative`), deterministic `${studentId}_${opportunityId}` deduplication, `PUBLISHED` + deadline validation, state-machine transitions (`updateApplicationStatusAuthoritative`, `withdrawApplicationAuthoritative`), and automatic `storageAccessGrants` synchronization ([functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts)).
   - **Assessments:** Answer-key stripping (`getPublishedAssessmentsAuthoritative`) and server-side deterministic grading (`submitAssessmentAuthoritative`) writing to `assessmentResults` and `students.assessedSkills` ([functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts)).
   - **Opportunity Matching:** Locked 50/15/15/10/5/5 deterministic formula (`calculateAuthoritativeOpportunityMatch` & `matchingEngine.ts`) capping unverified self-declared skills at 60 on the server ([functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L1377-L1406), [matchingEngine.ts](file:///c:/Users/jnsid/Downloads/skill/src/lib/matchingEngine.ts)).
   - **Public Skill Passport:** PII-stripped `publicPassports/{uid}` projection via `publishPublicPassport` and public `/passport/:studentId` viewer ([PublicPassportView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/passport/PublicPassportView.tsx)).
   - **Messaging & Directory Search:** Relationship-validated conversations (`startConversation`, `sendMessage`, `reportMessage`) and rate-limited search callables (`searchOpportunities`, `searchSkills`, `searchMentors`) plus Firestore-triggered sanitized directory projections (`syncInstitutionDirectoryOnWrite`, `syncIndustryDirectoryOnWrite`) ([conversationFunctions.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/conversationFunctions.ts), [searchFunctions.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/searchFunctions.ts), [directoryProjection.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/directoryProjection.ts)).
3. **Hardened Firestore & Storage Security Rules:** Comprehensive RBAC, cross-institution affiliation checks (`isAffiliatedInstitution`), immutable role/approval fields, `getBlob()`-based private file access (`storageFileHelper.ts`), and server-managed `storageAccessGrants` ([firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules), [storage.rules](file:///c:/Users/jnsid/Downloads/skill/storage.rules)).

---

## 3. Critical & High-Priority Findings Summary

| ID | Severity | Finding | Primary Location |
|---|---|---|---|
| **SEC-CRIT-01** | **Critical** | Leftover gamification Cloud Functions (`adminCreateSeason`, `adminUpdateSeasonStatus`, `startTournament`) bypass `requireAdmin(context)` / `AUTHORIZED_ADMIN_UID`, checking only `userData` or `token` flags, and `setActiveTitle`/`joinTournament` operate on collections absent from `firestore.rules`. | [functions/src/seasons.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/seasons.ts#L12-L88), [functions/src/tournaments.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/tournaments.ts#L75-L84) |
| **ARCH-HIGH-01** | **High** | **Split-Brain Persistence (`localStorage` vs Firestore):** Several core services (`InstitutionAnalyticsService`, `CertificationService`, `InterviewService`, `LearningService`, `NotificationService`, `CareerService`, `DevelopmentPlanService`, `PlacementService.respondToOffer`/`updatePlacementStatus` partially) read/write only `SkillBridgeStorage` (`localStorage`) in browser runtime instead of Firestore or the existing Cloud Functions (`getInstitutionAnalytics`, `verifyStudentCredential`, `scheduleInterviewAuthoritative`). | [institutionAnalyticsService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/institutionAnalyticsService.ts), [certificationService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/certificationService.ts), [interviewService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/interviewService.ts), [notificationService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/notificationService.ts) |
| **SEC-HIGH-01** | **High** | `AdminApprovals` / `AdminService` approves/suspends organizations via direct client Firestore `updateDoc()` instead of calling `adminApproveOrganizationAccount` / `adminSetUserAccountStatus`, omitting Firebase Auth custom claims (`institutionId`, `industryId`), omitting `users/{uid}.institutionId`, and failing to disable suspended Firebase Auth accounts. | [adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L420-L563), [adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L1032-L1072) |
| **SEC-HIGH-02** | **High** | `setUserRoleClaim` allows any authenticated user without an existing `users/{uid}` doc to self-mint `{ role: 'STUDENT' }` custom claim; `syncUserRoleClaim` retains a legacy fallback minting `STUDENT` claim if `students/{uid}` exists without `users/{uid}`. | [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L165-L176), [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L483-L488) |
| **SEC-HIGH-03** | **High** | Unauthenticated `/api/assessments`, `/api/assessments/:id`, `/api/passport/:studentId`, and `/api/projects/:studentId` handlers in `server.ts` read from `SkillBridgeStorage` (empty in Node prod) and lack Firestore/tenant isolation if `server.ts` is deployed as a Node server (`npm run start`). | [server.ts](file:///c:/Users/jnsid/Downloads/skill/server.ts#L194-L321) |
| **PERF-HIGH-01** | **High** | **Bundle & Scaling Bottlenecks:** Current production build (`vite v8.4.1`) bundles `firebase` back into main entry JS (`958.88 kB` / `283.92 kB` gzip vs prior `325.54 kB`); `AdminService.getOverviewStats()` runs 6 collection scans (up to 1,500 docs/refresh); `App.tsx` opens unbounded `onSnapshot` on all `PUBLISHED` opportunities; `createApplicationAuthoritative` increments `oppRef.appliedCount` on a single document (1 write/sec contention cliff); `getInstitutionAnalytics` runs unbounded `students` + chunked `in` queries. | [adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L76-L157), [App.tsx](file:///c:/Users/jnsid/Downloads/skill/src/App.tsx#L397-L426), [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L971-L974) |
| **QA-HIGH-01** | **High** | `functions/test/application-workflow.cjs` fails 1 of 4 tests (`TypeError` in `syncApplicationStorageGrant` mock); 47 Vitest tests require emulators (`npm run test:emulator`) and are skipped under default `npx vitest run`. | [functions/test/application-workflow.cjs](file:///c:/Users/jnsid/Downloads/skill/functions/test/application-workflow.cjs#L65-L76) |
| **OPS-HIGH-01** | **High** | Root directory contains 42 uncommitted changes (19 modified, 4 added), 11+ ad-hoc `.cjs`/`.js`/`.mjs` patch scripts, `skillbridge.zip`, stale compiled artifacts in `functions/lib/` (e.g., deleted gamification `.js.map` files), and a gitignored `firebase-service-account-key.json` on disk. | Repository root, [functions/lib/](file:///c:/Users/jnsid/Downloads/skill/functions/lib) |

---

## 4. Verification Snapshot

- **TypeScript (Frontend & Functions):** `npx tsc --noEmit` (`exit 0`); `functions` `npx tsc --noEmit` (`exit 0`).
- **Production Build (`npm run build`):** `exit 0` (`2,389` modules in `3.33s`; main bundle `958.88 kB` / `283.92 kB` gzip).
- **Vitest (Default Single-Worker):** `30 passed | 5 skipped (35)` files; `354 passed | 47 skipped (401)` tests (`90.34s`, `exit 0`).
- **Vitest (Firebase Emulator Security/Integration Run):** `6/6` emulator files passed (`48/48` tests, `exit 0`, `123.37s`).
- **Functions Workflow Test (`node --test functions/test/application-workflow.cjs`):** `3` passed, `1` failed (`exit 1`).
- **Authenticated Browser Smoke Tests (Local Emulators + Chrome):** All 9 public routes and all 4 role portals (`STUDENT`, `INDUSTRY`, `INSTITUTION`, `ADMIN`) loaded with `0` console errors, `0` page errors, and `0` horizontal overflow.
- **Production Dependency Audit (`npm audit --omit=dev`):** Root: `6` advisories (`0` critical, `4` high, `2` moderate); Functions: `9` moderate advisories.

---

## 5. Deliverable Index

1. [EXECUTIVE_SUMMARY.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/EXECUTIVE_SUMMARY.md)
2. [SYSTEM_ARCHITECTURE.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/SYSTEM_ARCHITECTURE.md)
3. [SECURITY_AUDIT.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/SECURITY_AUDIT.md)
4. [TESTING_AND_RELIABILITY.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/TESTING_AND_RELIABILITY.md)
5. [DATABASE_AND_RBAC_AUDIT.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/DATABASE_AND_RBAC_AUDIT.md)
6. [SCALABILITY_AND_COST_AUDIT.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/SCALABILITY_AND_COST_AUDIT.md)
7. [STAKEHOLDER_BENEFIT_ANALYSIS.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/STAKEHOLDER_BENEFIT_ANALYSIS.md)
8. [IIT_PILOT_READINESS.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/IIT_PILOT_READINESS.md)
9. [TECHNICAL_HIRING_EVALUATION.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/TECHNICAL_HIRING_EVALUATION.md)
10. [PRIORITIZED_REMEDIATION_PLAN.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/PRIORITIZED_REMEDIATION_PLAN.md)
11. [VERIFICATION_EVIDENCE.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/VERIFICATION_EVIDENCE.md)
12. [MASTER_AUDIT_REPORT.md](file:///c:/Users/jnsid/Downloads/skill/docs/enterprise-audit/MASTER_AUDIT_REPORT.md)

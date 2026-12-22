# SkillBridge — Prioritized Remediation Plan

**Audit Date:** December 19, 2026  
**Approval Gate:** **NO REMEDIATION EXECUTED.** Explicit owner approval is required before modifying any source code, rules, dependencies, or deployment configs.

---

## P0 — Immediate Security, Data Integrity & Broken-Test Blockers (Days 1–4)

| ID | Action | Target Files | Acceptance Criteria |
|---|---|---|---|
| **P0-1** | **Remove or harden `seasons.ts` and `tournaments.ts`** (enforce `requireAdmin(context)` or delete unused gamification code + clean stale `functions/lib/*`). | `functions/src/index.ts`, `functions/src/seasons.ts`, `functions/src/tournaments.ts`, `functions/lib/` | Zero unguarded admin callables; clean `functions` build with zero stale `.js`/`.map` files. |
| **P0-2** | **Wire `AdminApprovals` & `AdminUsers` to server-authoritative Cloud Functions** (`adminApproveOrganizationAccount`, `adminSetUserAccountStatus`) and revoke refresh tokens on suspension. | `src/services/adminService.ts`, `functions/src/index.ts` | Approving orgs sets `institutionId`/`industryId` custom claims + `users/{uid}` fields; suspending disables Auth + revokes tokens. |
| **P0-3** | **Harden `setUserRoleClaim` & `syncUserRoleClaim`** to require an existing `APPROVED` `users/{uid}` record before minting `STUDENT` claims. | `functions/src/index.ts` | Self-minting `STUDENT` claim without `users/{uid}` returns `failed-precondition`/`permission-denied`. |
| **P0-4** | **Sanitize external URLs in `PublicPassportView` & `publishPublicPassport`** (`https?://` check) and validate `resumeUrl` scheme in `createApplicationAuthoritative`. | `src/components/passport/PublicPassportView.tsx`, `functions/src/index.ts` | `javascript:` or non-HTTP(S) URLs rejected server-side and never rendered in `<a href>`. |
| **P0-5** | **Add missing `conversations` composite index** (`participantIds` + `updatedAt`) to `firestore.indexes.json` and scope `institutionRequests` reads to owner/admin. | `firestore.indexes.json`, `firestore.rules` | Messaging queries succeed in production Firestore; cross-user `institutionRequests` reads fail. |
| **P0-6** | **Fix failing `functions/test/application-workflow.cjs`** mock (`docs: []` / transaction alignment) so all Functions unit tests pass. | `functions/test/application-workflow.cjs` | `npm --prefix functions run test:applications` exits `0` (`4/4` passing). |

---

## P1 — Institutional Pilot Readiness & Split-Brain Elimination (Weeks 1–2)

| ID | Action | Target Files | Acceptance Criteria |
|---|---|---|---|
| **P1-1** | **Eliminate `localStorage` split-brain in core services:** Wire `InstitutionAnalyticsService` -> `getInstitutionAnalytics`; `CertificationService` -> Firestore + `verifyStudentCredential`; `InterviewService` -> `scheduleInterviewAuthoritative` + Firestore; `NotificationService` -> Firestore `notifications`; `LearningService` & `CareerService` -> Firestore; `PlacementService` -> authoritative Cloud Functions. | `src/services/*.ts`, `functions/src/index.ts` | All student, institution, and employer actions persist across browsers/devices in Firestore. |
| **P1-2** | **Verify student `institutionId` affiliation:** Lock `students/{uid}.institutionId` updates behind institution approval or verified academic email domain (`@iit*.ac.in`) so students cannot self-attach to an IIT cohort unverified. | `firestore.rules`, `functions/src/index.ts`, `src/components/student/StudentProfileView.tsx` | Unverified students cannot access/appear in IIT cohort analytics or trigger `isAffiliatedInstitution`. |
| **P1-3** | **Eliminate scaling bottlenecks:** Replace `oppRef.appliedCount` single-doc increment with 10-shard counters; bound `App.tsx` `onSnapshot` with `limit()` or paginated fetch; replace `AdminService.getOverviewStats` 250-doc scans with `getCountFromServer()`; add cursor pagination to `AdminDataTable`; store `institutionId` on `applications`/`certifications` to remove `getInstitutionAnalytics` `in`-chunk fan-out. | `functions/src/index.ts`, `src/App.tsx`, `src/lib/firestoreService.ts`, `src/services/adminService.ts`, `src/components/admin/AdminDataTable.tsx` | Zero 1-write/sec contention on applications; `AdminOverview` reads ≤10 ops; accurate counts >250. |
| **P1-4** | **Build Org/Employer self-registration & IIT verification UI:** Allow Institutions & Employers to register into `PENDING` queue via UI and Institutions to verify student certs/projects/affiliations via UI. | `src/components/auth/RegisterForm.tsx`, `src/components/institution/InstitutionDashboard.tsx` | End-to-end onboarding & credential verification testable in browser without admin scripts. |
| **P1-5** | **Populate Owner Legal, DPDP & Operational Disclosures:** Legal entity, address, Grievance Officer, support email, retention schedule, minor consent gate, and Firebase PITR + daily backups. | `PrivacyPolicyPage.tsx`, `TermsPage.tsx`, `ContactSupportPage.tsx`, `adminService.ts` | Pre-launch blocker banners cleanly resolved with real operator metadata. |

---

## P2 — Performance, Security Hardening & Repository Hygiene (Weeks 3–4)

| ID | Action | Target Files | Acceptance Criteria |
|---|---|---|---|
| **P2-1** | **Fix Vite bundle splitting & static data loading:** Split `firebase` + `vendor` via `manualChunks`/`codeSplitting`, lazy-initialize Firebase on public static routes, and serve `institutionSearchIndex.json` as an async fetched asset from `public/data/`. | `vite.config.ts`, `src/lib/firebase.ts`, `src/services/institutionSearchService.ts` | Initial entry JS on `/` drops below `150 kB` gzip; Vite `>500 kB` chunk warnings resolved. |
| **P2-2** | **Clean repository debt & retire/align `server.ts`:** Remove root `fix_*.cjs`, `update_app.cjs`, `scratch_approve.mjs`, `skillbridge.zip`, `*.log`, duplicate `SkillBridge-Internship-Update/`, and old fabricated `LOAD_TEST_RESULTS.csv` (or archive clearly); retire `server.ts` API endpoints or bind to Admin SDK. | Repo root, `server.ts`, `package.json`, `load-tests/` | Clean Git working tree; clear single backend architecture; passing `npm audit` / updated Firebase SDKs. |
| **P2-3** | **Fix Vitest test isolation properly:** Gate emulator connection in `src/lib/firebase.ts` on `FIRESTORE_EMULATOR_HOST || VITE_USE_FIREBASE_EMULATORS === 'true'` so non-emulator unit tests don't spawn gRPC retry loops, enabling safe parallel Vitest execution. | `src/lib/firebase.ts`, `vitest.config.ts` | `npx vitest run` succeeds with parallel workers without OOM. |
| **P2-4** | **Restrict institution updates on `students/{id}` & add `moderationReports` Admin tab:** Scope `firestore.rules:173` to verification fields only; add Admin UI to triage `moderationReports`. | `firestore.rules`, `src/pages/admin/AdminPortal.tsx` | Least-privilege institution writes; complete message moderation loop. |

---

## P3 — Enterprise & Multi-Campus Scale Enhancements (Post-Pilot)

1. Multi-admin RBAC (`ADMIN` role management with hardware/TOTP MFA enforcement) replacing single hardcoded `AUTHORIZED_ADMIN_UID`.
2. Multi-recruiter company teams & `institutionStaff` UI delegation (`COORDINATOR`, `FACULTY`, `PLACEMENT_OFFICER`, `VIEWER`).
3. IIT Placement Cell (TnP) policy engine (CGPA/branch cutoffs, dream-offer caps, slot booking).
4. GitHub Actions CI/CD running `tsc`, `eslint`, `npm run build`, `vitest` + Firebase Emulator security suites, and Playwright smoke tests on every PR.

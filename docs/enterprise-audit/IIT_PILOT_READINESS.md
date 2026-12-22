# SkillBridge — IIT Institutional Pilot Readiness Assessment

**Audit Date:** December 19, 2026  
**Verdict:** **NOT READY FOR IIT PILOT AS-IS — FEASIBLE FOR A CONTROLLED 100–300 STUDENT PILOT AFTER P0/P1 REMEDIATION (EST. 2–4 WEEKS)**

---

## 1. Domain-by-Domain Readiness Scorecard

| Readiness Area | Current State (Verified) | Pilot Status | Blocking Gaps |
|---|---|---|---|
| **1. Institutional Onboarding** | `institutions/{uid}` registration + Admin approval queue exist; `institutionDirectory` projection works via trigger. | **Partial** | `AdminService.approveInstitution` omits custom claims (`institutionId`); no self-serve institution signup UI flow distinct from student `RegisterForm` (wait: `RegisterForm` only creates `STUDENT`! Org onboarding relies on Admin creation or external registration script). |
| **2. Student Verification & Affiliation** | Students can pick `institutionId` via fuzzy search (`StudentProfileView`); `verifyStudentCredential` Cloud Function exists. | **Not Ready** | Any student can freely set `institutionId` to an IIT's ID without institutional approval/domain check (`@iit*.ac.in`); no UI calls `verifyStudentCredential`; `CertificationService` is `localStorage`-only. |
| **3. Placement Management** | Opportunities, applications, interviews, and placements types/views exist. | **Not Ready** | `InterviewService` is `localStorage`-only; `PlacementService` updates lack Cloud Function validation; no IIT Placement Cell (TnP) rules (CGPA cutoffs, one-offer caps, slot scheduling). |
| **4. Employer Onboarding** | `industries/{uid}` + `industryDirectory` projection + Admin approval queue exist. | **Partial** | Same custom-claim omission in `AdminApprovals`; 1 employer = 1 single UID (no multi-recruiter HR team support). |
| **5. Data Ownership & Consent** | Per-file Storage consent (`shareResumeWithRecruiters`, etc.) + `storageAccessGrants` + DPDP-structured `/privacy-policy`. | **Partial** | No DPDP-compliant student export/erasure self-service; `isPublic: true` default on passport settings; missing parent/guardian consent if any admitted 1st-year student is <18. |
| **6. Accessibility (WCAG 2.2 AA)** | Prior audit fixed ARIA dialogs, contrast tokens (`#52627A`, `#1457D9`), and `<h1>` hierarchy; 0 horizontal overflows in today's smoke test. | **Ready (Baseline)** | Needs manual screen-reader (NVDA/VoiceOver) and keyboard-only E2E verification on complex tables and modals. |
| **7. Administrative Controls** | 11-tab Admin Portal, `adminExportDatasetAuthoritative`, `auditLogs`. | **Partial** | Single hardcoded `AUTHORIZED_ADMIN_UID` SPOF; no `moderationReports` UI; `AdminUsers` suspension does not disable Auth session; `AdminOverview` caps counts at 250. |
| **8. Legal & DPDP Act 2023 Readiness** | `/privacy-policy`, `/terms-and-conditions`, `/contact` explicitly display pre-launch pending notices without fabricating facts. | **Blocked** | Missing legal entity, registered address, Grievance Officer email/SLA, governing jurisdiction, and data retention timelines ([OWNER_INFORMATION_REQUIRED.md](file:///c:/Users/jnsid/Downloads/skill/OWNER_INFORMATION_REQUIRED.md)). |
| **9. Data Retention** | No TTL/archival policies in Firestore/Storage (`auditLogs`, `applications`, `resumes`). | **Not Ready** | Undefined retention windows; no automated cleanup or semester cohort archival. |
| **10. Backup & Recovery** | No scheduled Firestore/Storage automated export/PITR configuration visible in repo (`firebase.json`). | **Not Ready** | Must enable Firestore Point-in-Time Recovery (PITR) + scheduled GCS backups on Blaze plan prior to live student records. |
| **11. Operational Support** | No configured support inbox, SLA, error alerting (Sentry/Cloud Monitoring), or runbook. | **Not Ready** | Placeholder Rajasthan defaults in `adminService.ts:1332-1336` (`admin@skillbridge.rajasthan.gov.in`, `+91 141 270 0000`). |
| **12. Pilot Feasibility** | Core matching, assessments, applications, messaging, and security rules are strong and verified. | **Conditional Go** | Achievable for a controlled single-department pilot (e.g., 150–300 students + 5–10 vetted employers) once P0/P1 blockers are resolved. |

---

## 2. Minimum Mandatory Changes Before Approaching an IIT

1. **Fix Security & Auth Gaps (P0):**
   - Remove or lock down `seasons.ts` / `tournaments.ts`.
   - Wire `AdminApprovals` and `AdminUsers` to `adminApproveOrganizationAccount` and `adminSetUserAccountStatus` (plus `revokeRefreshTokens`).
   - Add `https?://` link validation to `PublicPassportView` and `publishPublicPassport`.
   - Add missing `conversations` composite index (`participantIds` + `updatedAt`) to `firestore.indexes.json`.
2. **Eliminate Split-Brain `localStorage` Persistence (P1):**
   - Wire `InstitutionDashboard` / `InstitutionAnalyticsService` to `getInstitutionAnalytics`.
   - Wire `CertificationService` to Firestore + `verifyStudentCredential`, `InterviewService` to `scheduleInterviewAuthoritative`, `NotificationService` to Firestore `notifications`, and `LearningService` to Firestore `learningResources`/`learningProgress`.
3. **Institute Student Affiliation Verification (P1):**
   - Prevent students from arbitrarily claiming `institutionId` (an IIT's ID) on `students/{uid}` without institution verification (e.g., `@iit*.ac.in` domain verification or institution approval queue) so unauthorized users cannot appear inside IIT cohort analytics or unlock `isAffiliatedInstitution` access.
4. **Fix Scaling & Reliability Blockers (P1):**
   - Decouple `oppRef.appliedCount` into sharded/async counters and paginate `App.tsx` `onSnapshot` / `AdminService.getOverviewStats` (`getCountFromServer()`).
   - Fix `functions/test/application-workflow.cjs` and restore Firebase chunk splitting (`index-*.js` < 400 kB).
5. **Complete Legal, DPDP & Operational Governance (P0/P1):**
   - Populate real legal entity, Grievance Officer, support email, retention schedule, and remove `rajasthan.gov.in` placeholders if non-applicable.
   - Enable Firebase Blaze plan, Cloud Monitoring alerts, and Firestore PITR + daily backups.
   - Provide an explicit **Institution & Industry Onboarding Sign-Up Flow** (currently `RegisterForm.tsx` creates `STUDENT` accounts only, forcing manual/admin creation for IIT coordinators and employers).

# SkillBridge — Stakeholder Benefit & Gap Analysis

**Audit Date:** December 19, 2026  
**Standard:** Strictly distinguishes **Implemented & Verified** capabilities from **Missing / Local-Only / Unwired** capabilities.

---

## 1. Students

- **Real-World Problems:** Fragmented resumes with unverified claims; opaque hiring eligibility criteria; lack of structured skill-gap visibility; difficulty proving project/certification authenticity to off-campus recruiters.
- **Implemented & Verified Solutions:**
  - Account registration & profile management ([StudentProfileView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/student/StudentProfileView.tsx), [institutionSearchService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/institutionSearchService.ts) with typo-tolerant Rajasthan/institutional autocomplete).
  - Server-graded assessments without client answer-key exposure ([StudentAssessmentsView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/student/StudentAssessmentsView.tsx), `submitAssessmentAuthoritative`).
  - Deterministic 50/15/15/10/5/5 opportunity matching & gap explanations ([StudentOpportunitiesView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/student/StudentOpportunitiesView.tsx), `calculateAuthoritativeOpportunityMatch`).
  - Atomic application submission, resume upload to private Storage (`resumes/{uid}/...`), and `APPLIED -> WITHDRAWN` withdrawal (`createApplicationAuthoritative`, `withdrawApplicationAuthoritative`).
  - Shareable public Skill Passport (`/passport/:studentId`) with PII stripping (`publishPublicPassport`, [PublicPassportView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/passport/PublicPassportView.tsx)).
  - Relationship-gated messaging with mentors/recruiters ([MessagingView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/common/MessagingView.tsx)).
- **Missing / Incomplete Capabilities:**
  - Certifications, learning progress, career preferences, development plans, notifications, and interviews persist only to `localStorage` in browser sessions (lost across devices/browsers).
  - `institutionId` self-selection on profile is unverified by the target institution (can be edited freely in `StudentProfileView` if not yet locked, though `students` update rule allows student edits to `institutionId`!).
  - No student-initiated account export/deletion workflow for DPDP Act rights.
- **Expected Benefits:** Faster gap-to-learning targeting, credible non-inflated skill signals, transparent match explanations.
- **Measurable Success Criteria:** ≥75% profile completion within 14 days; ≥1 completed assessment per active student; 0 leaked PII fields on `/passport/:id`.
- **Adoption Barriers:** Empty catalog if institutions haven't authored published assessments/resources; loss of local-only learning/certification data across devices.
- **Privacy & Security Requirements:** Explicit consent toggles for recruiter file access (`shareResumeWithRecruiters`, etc.), private-by-default passport option, minor/under-18 parental consent if applicable.

---

## 2. Educational Institutions

- **Real-World Problems:** Delayed visibility into student employability gaps; manual Excel tracking of internship/placement pipelines; difficulty validating external student certificates; curriculum misalignment with hiring trends.
- **Implemented & Verified Solutions:**
  - 12-section institutional dashboard UI ([InstitutionDashboard.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/institution/InstitutionDashboard.tsx)) and Faculty Collaboration module ([InstitutionFacultyCollaborationsView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/institution/InstitutionFacultyCollaborationsView.tsx)).
  - Server-side `getInstitutionAnalytics` and `verifyStudentCredential` Cloud Functions implemented and tested in emulator unit tests ([functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts)).
  - Strict cross-institution Firestore/Storage isolation rules (`isAffiliatedInstitution`, `institutionStaff` rules).
- **Missing / Incomplete Capabilities:**
  - **Critical UI Wiring Gap:** `InstitutionDashboard` / `InstitutionAnalyticsService` reads `localStorage` instead of calling `getInstitutionAnalytics`, so real cloud cohort metrics do not appear in the browser.
  - No UI workflow for institutions to verify student certifications/projects via `verifyStudentCredential`, manage `institutionStaff` sub-accounts, or review/approve student affiliation claims (`institutionId` linking).
  - No bulk student CSV/ERP roster import UI.
- **Expected Benefits:** Real-time department readiness heatmaps, verifiable credential issuance, structured industry-faculty collaboration tracking.
- **Measurable Success Criteria:** Time to verify student certifications <48h; 100% cohort scoping with zero cross-institution data exposure.
- **Adoption Barriers:** Manual 1-by-1 student verification without bulk/SSO (e.g., institute email domain verification or ERP sync); missing institutional admin multi-staff delegation UI.
- **Privacy & Security Requirements:** Strict `institutionId` tenant isolation; role separation between Placement Officers, Faculty Mentors, and Read-Only Reviewers (`institutionStaff` roles).

---

## 3. Placement Officers (Campus Placement Cells)

- **Real-World Problems:** High-volume drive coordination; tracking offer acceptances/declines ("one student, one job" / dream-company policies); recruiter outreach and interview scheduling collisions.
- **Implemented & Verified Solutions:**
  - Pipeline funnel views (`inst-applications`, `inst-recruitment`, `inst-placements`), CSV report export (`InstitutionAnalyticsService.exportReportToCSV`).
- **Missing / Incomplete Capabilities:**
  - No placement policy engine (tier/dream-offer caps, CGPA/backlog cutoffs, batch eligibility enforcement).
  - No campus drive / slot booking / pre-placement talk (PPT) scheduling.
  - Placement offer state updates (`PlacementService`) sync via client `setDoc` without server-authoritative Cloud Function validation or institutional oversight hooks.
- **Expected Benefits:** Reduced spreadsheet coordination, real-time offer acceptance tracking, auditable recruiter interactions.
- **Measurable Success Criteria:** ≥90% placement offers tracked end-to-end (`OFFERED -> ACCEPTED/JOINED`); <5% schedule conflicts.
- **Adoption Barriers:** Lack of CGPA/academic transcript eligibility gates and multi-round drive management required by IIT Placement Cells (TnP).
- **Privacy & Security Requirements:** Segregation of academic grades vs public passport; prevention of unauthorized bulk student resume scraping.

---

## 4. Employers (Industry Partners)

- **Real-World Problems:** High noise-to-signal ratio in student resumes; inflated self-declared skills; manual screening of hundreds of campus applicants; disorganized interview feedback.
- **Implemented & Verified Solutions:**
  - Opportunity publishing & lifecycle (`DRAFT`/`PUBLISHED`/`CLOSED`) ([IndustryDashboard.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/industry/IndustryDashboard.tsx)).
  - Deterministic candidate ranking & side-by-side comparison matrix ([CandidateComparisonMatrix.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/industry/CandidateComparisonMatrix.tsx), [IndustryCandidatePipeline.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/industry/IndustryCandidatePipeline.tsx)).
  - Server-authoritative status progression (`APPLIED -> UNDER_REVIEW -> SHORTLISTED -> INTERVIEW -> SELECTED/REJECTED`) and candidate dossier inspection ([CandidateDossierModal.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/industry/CandidateDossierModal.tsx)) with private `recruiterNotes` collection and `getBlob()` protected resume viewing.
  - Relationship-scoped messaging and mentorship management.
- **Missing / Incomplete Capabilities:**
  - `IndustryAnalyticsView` and `InterviewService` read `localStorage` rather than Firestore/Cloud Function (`scheduleInterviewAuthoritative`).
  - Placement offer creation/status updates lack a server-authoritative Cloud Function.
  - No multi-recruiter team accounts per company (1 company = 1 Firebase Auth UID).
- **Expected Benefits:** Higher interview-to-offer conversion by filtering on `ASSESSED`/`VERIFIED` skills rather than unverified claims.
- **Measurable Success Criteria:** ≥30% reduction in screening time per shortlist; 100% private recruiter notes isolation.
- **Adoption Barriers:** Single-user company login (no HR team invites); manual interview/offer persistence gaps.
- **Privacy & Security Requirements:** Access to candidate resumes strictly bound to active applications (`storageAccessGrants`) or explicit student consent; revocation on withdrawal/rejection.

---

## 5. Platform Administrators

- **Real-World Problems:** Preventing fraudulent colleges/employers from onboarding; maintaining deduplicated institution directories; moderating bad postings; investigating security incidents.
- **Implemented & Verified Solutions:**
  - Dedicated 11-tab Admin Portal ([AdminPortal.tsx](file:///c:/Users/jnsid/Downloads/skill/src/pages/admin/AdminPortal.tsx)) gated by `AdminAccessGuard` and `AUTHORIZED_ADMIN_UID`.
  - Approval queue, user suspension UI, opportunity moderation, CSV export (`adminExportDatasetAuthoritative`), and institution/industry deduplication helpers (`institutionDeduplication.ts`).
- **Missing / Incomplete Capabilities:**
  - **Approval & Suspension Drift:** UI calls client `updateDoc()` instead of `adminApproveOrganizationAccount` / `adminSetUserAccountStatus`, failing to mint org custom claims or disable Auth accounts.
  - **Single-Admin Bottleneck:** Only 1 hardcoded UID can administer the platform; no multi-admin RBAC or break-glass rotation.
  - **No Moderation Queue UI for `moderationReports`:** `reportMessage` writes to `moderationReports`, but no Admin tab reads or resolves `moderationReports`!
  - `AdminOverview` caps collection reads at `250`, causing inaccurate totals at scale.
- **Expected Benefits:** Controlled ecosystem trust, rapid org vetting, exportable compliance trails.
- **Measurable Success Criteria:** 100% org approvals synced with Auth custom claims; 100% admin mutations logged server-side in `auditLogs`.
- **Adoption Barriers:** Single-operator bottleneck; lack of automated domain/AISHE/GST verification aids.
- **Privacy & Security Requirements:** MFA enforcement on Admin UID, immutable server-only `auditLogs`, strict least-privilege exports.

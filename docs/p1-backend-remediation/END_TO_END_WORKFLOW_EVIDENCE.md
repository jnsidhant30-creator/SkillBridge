# End-to-End Multi-Role Workflow Evidence (Stage 13)

**Primary E2E Test Suite:** [`src/__tests__/p1_end_to_end_workflows.test.ts`](file:///C:/Users/jnsid/Downloads/skill/src/__tests__/p1_end_to_end_workflows.test.ts) (`3/3` passed in `36.39s` inside `npm run test:emulators`)  
**Browser E2E Smoke Run:** `browser-smoke.mjs` against Vite dev server (`127.0.0.1:4174`) + `demo-skillbridge` Auth/Firestore/Storage/Functions Emulators (`BROWSER_EXIT=0`).

---

## 1. Authoritative Multi-Role Backend Workflows Proven (`p1_end_to_end_workflows.test.ts`)

1. **Zero `localStorage` Fallback Guard When Unauthenticated:**
   - Verified `CertificationService.addCertificationAsync`, `InterviewService.createInterview`, `PlacementService.createPlacementOffer`, `DevelopmentPlanService.savePlanAsync`, `CareerService.setCareerTargetPreferences`, and `NotificationService.markAsReadAsync` reject explicitly (`/Authentication required/i` or `/Authentication mismatch/i`) when Firebase Auth lacks a signed-in user, rather than silently saving to `localStorage`.
2. **Cross-Session Student Persistence + Spoof Denial:**
   - Signed in as `stu_e2e_1`, created a certification (`SELF_DECLARED`), saved a `LearningPlan` (`learningPlans`), saved career target preferences (`studentCareerTargets`), and started a learning module (`learningProgress`).
   - Verified `assertFails` when the student attempts direct Firestore `updateDoc` to self-verify a certification, self-grant `institutionAffiliationStatus: 'VERIFIED'`, or forge a notification for an employer (`emp_e2e_1`).
3. **Institutional Affiliation Verification & Cross-Institution Isolation:**
   - `stu_e2e_1` submitted `submitAffiliationRequestAuthoritative` for `inst_iit_a`, transitioning student state to `PENDING_VERIFICATION` without populating `institutionId`.
   - Verified `inst_iit_a` still receives `PERMISSION_DENIED` on `students/stu_e2e_1` while pending.
   - Verified foreign coordinator `inst_iit_b` is rejected when calling `reviewAffiliationRequestAuthoritative` for `inst_iit_a`.
   - Authorized `inst_iit_a` approved (`VERIFIED`), unlocking `assertSucceeds` on `students/stu_e2e_1` for `inst_iit_a` while `inst_iit_b` remained denied (`assertFails`).
4. **Credential Accreditation, Public Passport Sync & Revocation:**
   - `inst_iit_a` accredited `createdCert.id` via `CertificationService.reviewCertificationAuthoritative(..., 'VERIFIED')`.
   - `stu_e2e_1` re-fetched persistent certifications & plans across sessions and called `publishPublicPassport({ isPublic: true })`; verified `publicPassports/stu_e2e_1` included `createdCert.id` inside `verifiedCertifications`.
   - `inst_iit_a` subsequently revoked `createdCert.id` (`REVOKED`), confirming `publicPassports/stu_e2e_1` immediately removed it.
5. **Recruitment -> Idempotent Interview (Confidential Notes) -> Offer -> Joined -> Live Analytics:**
   - Student applied via `createApplicationAuthoritative`; recruiter transitioned `APPLIED -> UNDER_REVIEW -> SHORTLISTED`.
   - Employer scheduled interview with `idempotencyKey: 'e2e_int_once'`, `timezone: 'Asia/Kolkata'`, and confidential `notes`. Second call with the same `idempotencyKey` returned the exact same interview ID without creating duplicates.
   - Student read interviews (`InterviewService.fetchStudentInterviews`) receiving `notes === undefined`, and direct Firestore read on `recruiterNotes/int_{id}` failed (`assertFails`).
   - Employer advanced `INTERVIEW -> SELECTED` and extended `OFFERED` placement (`PlacementService.createPlacementOffer`); student accepted (`ACCEPTED`); student fetched cross-session persisted server notifications (`fetchMyNotifications`) and marked one read (`markAsReadAsync`), verifying `isRead === true` persisted on re-fetch; employer transitioned offer to `JOINED`.
   - `inst_iit_a` fetched live server analytics (`InstitutionAnalyticsService.getInstitutionAnalytics`) reflecting exact metrics (`totalStudents: 1`, `totalApplications: 1`, `placements.joinedPlacements: 1`, `learning.inProgressModules: 1`, `careerTrends.studentsWithTarget: 1`, `dataAvailability.hasPlacements: true`), while `inst_iit_b` saw `totalStudents: 0, totalApplications: 0`.

---

## 2. Browser Smoke, Accessibility & Responsive Verification (`browser-smoke.mjs`)

- **Public Routes (`9/9`):** `/`, `/login`, `/register`, `/forgot-password`, `/about`, `/privacy-policy`, `/terms-and-conditions`, `/contact`, `/passport/nonexistent-check`. All `html[lang="en"]`, `missingAlt: 0`, `unlabeledButtons: 0`, `overflow: false`, `pageErrors: 0`. *(Note: `/passport/nonexistent-check` logs 2 expected Firestore `PERMISSION_DENIED` console messages caught gracefully to render `"Passport is Private"`.)*
- **Authenticated Roles (`4/4`):**
  - `STUDENT` (`/student/dashboard` -> `Explore Opportunities`, `My Applications`, `Skill Passport`): `0` console/page errors, `0` overflow.
  - `INDUSTRY` (`/industry/recruitment` -> `Candidate Pipeline`, `Comparison Matrix`, `Talent Analytics`): `0` console/page errors, `0` overflow.
  - `INSTITUTION` (`/institution/dashboard` -> `Skill Intelligence`, `Certifications`): `0` console/page errors, `0` overflow.
  - `ADMIN` (`/admin` -> `Approvals & Accreditation`, `Institutions`, `Industries`, `Audit Logs`): `0` console/page errors, `0` overflow.
- **Mobile Viewport Checks (`5/5` at `390x844`):** `PublicPassportView`, `StudentProfileView`, `AdminApprovals`, `AdminInstitutions`, `AdminIndustries` — all `scrollWidth === 390`, `overflow: false`.

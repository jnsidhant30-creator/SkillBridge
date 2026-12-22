# SkillBridge — Database, Schema, Storage & RBAC Audit

**Audit Date:** December 19, 2026  
**Scope:** Firestore collections (`firestore.rules`, `firestore.indexes.json`, `firebase-blueprint.json`), Cloud Storage (`storage.rules`), Role-Based Access Control (RBAC), Custom Claims, Multi-Tenant Isolation, and Client-Backend Data Sync.

---

## 1. RBAC & Authority Model

SkillBridge defines four primary roles (`STUDENT`, `INDUSTRY`, `INSTITUTION`, `ADMIN`) plus transitional states (`PENDING_INDUSTRY`, `PENDING_INSTITUTION`, `SUSPENDED`, `ROLE_CONFLICT`, `ROLE_MISSING`):

1. **Authoritative Source in Firestore (`users/{uid}`):** `hasApprovedRole(role)` in [firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules#L12-L18) and `requireRole()` in [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L22-L35) verify:
   - Document `users/{uid}` exists.
   - `role == expectedRole`.
   - `approvalStatus == 'APPROVED'`.
   - `status` is not `SUSPENDED`, `DEACTIVATED`, or `REJECTED`.
2. **Custom Claims (`request.auth.token`):**
   - `ADMIN` requires **both** `request.auth.uid == 'vSqv8j3sima1LUvFSsaphAiwdKe2'` (`AUTHORIZED_ADMIN_UID`) **and** `token.admin === true || token.platformAdmin === true` (plus `token.role === 'ADMIN'` in `AuthContext.tsx` / `requireAdmin`).
   - `INSTITUTION` / `INDUSTRY` custom claims may carry `institutionId` / `industryId`, checked via `isCallerInstitutionIdMatch(instId)` ([firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules#L57-L80)).
3. **RBAC Drift Defect:** Because `AdminService` approves organizations via direct client `updateDoc()` instead of `adminApproveOrganizationAccount` ([adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L420-L563)), approved institutions/industries created or approved through the UI lack `institutionId`/`industryId` custom claims and `users/{uid}.institutionId` until a separate script (`scripts/audit_stale_org_claims.cjs`) or Cloud Function (`syncUserRoleClaim`) reconciles them.

---

## 2. Firestore Collections & Security Posture

| Collection | Client Read Rule | Client Write Rule | Server / Trigger Authority | Audit Finding |
|---|---|---|---|---|
| `users/{userId}` | Owner (`get`) or Admin (`read`) | Owner create (`STUDENT`/`APPROVED` or org/`PENDING`); Owner update excludes `role`, `approvalStatus`, `platformAdmin`, `admin`, `institutionId`; Delete denied | `adminApproveOrganizationAccount`, `adminSetUserAccountStatus` | Strong. Note `AdminService` updates `users` directly via client SDK instead of callable. |
| `students/{studentId}` | Owner, Admin, affiliated Institution, or Industry (`shareWithRecruiters == true`) | Owner create (with `users` `APPROVED` & no org doc); Owner update blocks 11 authoritative fields; Affiliated Institution update blocks `['institutionId','uid','email']` | `submitAssessmentAuthoritative`, `verifyStudentCredential` | **Gap:** Affiliated institution can still update non-verification student fields (`fullName`, `skills`, `phone`, etc.). |
| `industries/{industryId}` | Owner or Admin | Owner create (`PENDING_APPROVAL`); Owner update blocks 16 status/verification/tax fields | `syncIndustryDirectoryOnWrite` | Strong private isolation. |
| `institutions/{institutionId}` | Owner or Admin | Owner create (`PENDING_APPROVAL`); Owner update blocks 17 accreditation/status fields | `syncInstitutionDirectoryOnWrite` | Strong private isolation. |
| `opportunities/{opportunityId}` | `PUBLISHED` (any auth), owner Industry, or Admin | Owner Industry or Admin | `createApplicationAuthoritative` increments `appliedCount` | **Gap:** `appliedCount` single-doc hotspot. |
| `assessments/{assessmentId}` | Owning Institution or Admin (hides answer keys from students!) | Owning Institution or Admin | `getPublishedAssessmentsAuthoritative`, `submitAssessmentAuthoritative` | Strong answer-key protection. |
| `assessmentResults/{resultId}` | Student owner, affiliated Institution, or Admin | **Denied (`false`)** | `submitAssessmentAuthoritative` | Strong server-authoritative integrity. |
| `certifications/{certId}` | Student, affiliated Inst, active grant, cert consent, or Admin | Student create (non-verified); Affiliated Inst verify | `verifyStudentCredential` | **Gap:** `CertificationService.ts` does not call Firestore! |
| `applications/{applicationId}` | Student owner, Industry owner, or Admin | Create/Delete **denied**; Industry updates ONLY `recruiterNotes` & `updatedAt` | `createApplicationAuthoritative`, `updateApplicationStatusAuthoritative`, `withdrawApplicationAuthoritative` | Strong state-machine isolation. |
| `recruiterNotes/{noteId}` | Industry owner only | Industry owner only | N/A | Strong privacy boundary. |
| `interviews/{interviewId}` | Student, Industry owner, affiliated Inst, Admin | Industry owner (must own parent application) or Admin | `scheduleInterviewAuthoritative` | **Gap:** `InterviewService.ts` uses `localStorage` instead of Firestore/callable. |
| `placements/{placementId}` | Student, Industry owner, affiliated Inst, Admin | Industry create/update; Student `OFFERED -> ACCEPTED|DECLINED` only | N/A | **Gap:** `PlacementService` writes via `SkillBridgeStorage` -> `FirestoreDataService.savePlacement`, skipping server validation on `respondToOffer` / `createPlacementOffer`! |
| `publicPassports/{passportId}` | `isPublic == true` or owner | **Denied (`false`)** | `publishPublicPassport` | Strong write protection; `credentialUrl` needs URL scheme check. |
| `mentorshipRequests/{id}` | Student or target Industry | Student create (`PENDING`) / cancel; Industry update | N/A | Works client-side + Firestore sync. |
| `facultyCollaborations/{id}` | Owning Inst or associated Industry | Owning Institution | N/A | Uses `token.institutionId` or `uid` (inconsistent with `isCallerInstitutionIdMatch`). |
| `conversations/{id}/messages` | Participants only | `readState[uid]` update only; Messages **denied** | `conversationFunctions.ts` | Strong participant isolation. |
| `storageAccessGrants/{id}` | **Denied (`false`)** | **Denied (`false`)** | `createApplicationAuthoritative` & `onWrite` trigger | Strong server-only grant ledger. |
| `institutionDirectory` / `industryDirectory` | Auth users (`VERIFIED`/`isActive`) or Admin | **Denied (`false`)** | `directoryProjection.ts` triggers | Strong sanitized public projections. |
| `institutionRequests/{id}` | **Any authenticated user** | Auth create; Admin update/delete | N/A | **Gap:** `allow read: if isAuthenticated()` leaks requests across users. |
| `auditLogs/{logId}` | Admin only | Admin only | Cloud Functions | **Gap:** Client `AdminService` can write arbitrary logs; schema keys inconsistent. |
| `seasons` / `tournaments` | **Default-denied** | **Default-denied** | `seasons.ts`, `tournaments.ts` | **Critical:** Exposed Functions operate on collections missing from `firestore.rules`. |

---

## 3. Cloud Storage Rules (`storage.rules`) Evaluation

- **Private Resumes, Certificates, Portfolios (`resumes/`, `certificates/`, `portfolio/`):** Readable only by owner, Platform Admin, `isAffiliatedInstitution(userId)` (via `students/{userId}.institutionId`), or approved `INDUSTRY` with an active `storageAccessGrants/{studentId}_{industryId}` doc OR explicit per-file consent (`shareResumeWithRecruiters`, `shareCertificatesWithRecruiters`, `sharePortfolioWithRecruiters`). Generic `shareWithRecruiters` does NOT unlock private files (verified by `storage_security.test.ts` TEST 3).
- **Verification Documents (`verification_documents/{userId}/...`):** Owner + Platform Admin only (`<10 MB`, PDF or image). Previously flagged broad read issue has been resolved in uncommitted `storage.rules`.
- **Message Attachments (`messageAttachments/{conversationId}/{messageId}/{fileName}`):** Strictly scoped to `participantIds` in Firestore `conversations/{conversationId}` (`<10 MB`, allowlisted MIME types).
- **Public Avatars (`students/{userId}/avatar/{fileName}`):** `allow read: if true;` — unauthenticated readable (`<5 MB`, `image/*`).

---

## 4. Firestore Indexes (`firestore.indexes.json`) & Query Audit

18 composite indexes are declared in `firestore.indexes.json`. Verified potential **missing composite indexes** if server-side queries expand:
- `conversations`: `conversationService.ts:154-158` and `conversationFunctions.ts:494-497` query `.where('participantIds', 'array-contains', userId).orderBy('updatedAt', 'desc')` — **no composite index for `conversations` (`participantIds` + `updatedAt`) exists in `firestore.indexes.json`!** In production Firestore, this query will fail with `FAILED_PRECONDITION: The query requires an index` until added (it works in the Firestore Emulator only because the emulator does not enforce composite indexes).
- `auditLogs`: `adminService.ts` / `adminExportDatasetAuthoritative` query `orderBy('timestamp', 'desc')` (single-field index works, unless combined with `where('targetType', '==', ...)`).
- `students`: `getInstitutionAnalytics` queries `where('institutionId', '==', institutionId)` (single-field index works).

---

## 5. Multi-Tenant Data Isolation Assessment

- **Student-to-Student:** Strong in `firestore.rules` and `storage.rules`.
- **Industry-to-Industry:** Strong isolation on draft opportunities, applications, `recruiterNotes`, `interviews`, and `placements`.
- **Institution-to-Institution:** Strong in `firestore.rules` (`isAffiliatedInstitution` / `isCallerInstitutionIdMatch`) and `getInstitutionAnalytics` Cloud Function (`functions/src/index.ts`), **EXCEPT**:
  1. `facultyCollaborations` rule ([firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules#L430-L441)) checks `request.auth.token.institutionId || request.auth.uid` instead of `isCallerInstitutionIdMatch`, which fails if `organizationRecordId` is stored on `users/{uid}` without custom claim propagation.
  2. Client-side `InstitutionAnalyticsService` reads `SkillBridgeStorage` (`localStorage`), meaning institutional isolation in the browser UI is bypassed/empty in real multi-tenant sessions until wired to `getInstitutionAnalytics`.

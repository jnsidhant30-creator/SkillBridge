# Database Schema, Security Rules, and Composite Indexes

**Files Modified in P1:** [`firestore.rules`](file:///C:/Users/jnsid/Downloads/skill/firestore.rules), [`storage.rules`](file:///C:/Users/jnsid/Downloads/skill/storage.rules), [`firestore.indexes.json`](file:///C:/Users/jnsid/Downloads/skill/firestore.indexes.json).

---

## 1. Entity Relationship & Isolation Architecture

```mermaid
erDiagram
  USERS ||--o| STUDENTS : "uid == studentId (role=STUDENT)"
  USERS ||--o| INSTITUTIONS : "organizationRecordId / uid"
  USERS ||--o| INDUSTRIES : "organizationRecordId / uid"
  INSTITUTIONS ||--o{ AFFILIATION_REQUESTS : "institutionId"
  STUDENTS ||--o{ AFFILIATION_REQUESTS : "studentId"
  STUDENTS ||--o{ CERTIFICATIONS : "studentId"
  STUDENTS ||--o| PUBLIC_PASSPORTS : "studentId"
  STUDENTS ||--o{ LEARNING_PROGRESS : "studentId"
  STUDENTS ||--o{ LEARNING_PLANS : "studentId"
  STUDENTS ||--o| STUDENT_CAREER_TARGETS : "studentId"
  INDUSTRIES ||--o{ OPPORTUNITIES : "industryId"
  OPPORTUNITIES ||--o{ APPLICATIONS : "opportunityId"
  STUDENTS ||--o{ APPLICATIONS : "studentId"
  APPLICATIONS ||--o{ INTERVIEWS : "applicationId"
  INTERVIEWS ||--o| RECRUITER_NOTES : "int_{interviewId} (industry only)"
  APPLICATIONS ||--o| PLACEMENTS : "applicationId"
  APPLICATIONS ||--o| STORAGE_ACCESS_GRANTS : "{studentId}_{industryId}"
  USERS ||--o{ NOTIFICATIONS : "recipientId / userId"
```

---

## 2. Key Schema & Rule Hardening Changes in P1

| Collection | Access Model & P1 Rule Changes |
|---|---|
| `students/{studentId}` | Institutional read/update strictly requires `isAffiliatedInstitution(resource.data)` (`institutionAffiliationStatus == 'VERIFIED'`). Students cannot create or update `institutionId`, `institutionAffiliationStatus`, `institutionVerifiedAt`, or verified skill fields. |
| `affiliationRequests/{requestId}` | Added in P1. Read scoped to Admin, owning `studentId`, or matching `institutionId` coordinator. **All client writes denied** (`submitAffiliationRequestAuthoritative` / `reviewAffiliationRequestAuthoritative` only). |
| `certifications/{certId}` | Added `REVOKED` status + `verifiedByInstitutionId`, `verifiedByUid`, `verificationNotes`, `revokedAt`, `revokedBy`. Students locked from creating/modifying status to `VERIFIED`/`REVOKED` or verification metadata. Coordinators review strictly via `verifyStudentCredential`. |
| `interviews/{interviewId}` | Added `timezone`, `idempotencyKey`, `cancellationReason`, `meetingLink`, `RESCHEDULED` state. Student/Institution reads never include internal recruiter notes. |
| `recruiterNotes/{noteId}` | Added in P1 for confidential interview notes (`int_{interviewId}`). Strictly readable and writable only by the owning `INDUSTRY` (`industryId == request.auth.uid`) or Platform Admin; denied for students and institutions. |
| `placements/{placementId}` | Added state-transition rule enforcement: client create requires verifying parent `applications/{applicationId}` is `'SELECTED'` for the same `industryId`/`studentId` with `status == 'OFFERED'`. Client updates enforce `OFFERED -> ACCEPTED|DECLINED` (student) and `OFFERED -> CANCELLED`, `ACCEPTED -> JOINED|CANCELLED`, `JOINED -> COMPLETED` (industry). Primary lifecycle uses Callables. |
| `notifications/{notificationId}` | Normalized schema using `recipientId` + `userId` and `isRead` + `read`. Users may read/delete or update ONLY `['isRead', 'readAt']` on their own notifications. Client `create` remains `false`. |
| `learningProgress/{progressId}` | Preserves owner/affiliated-institution/admin scope; P1 fixed `Null value error` on non-existent owner `getDoc` via `resource == null && progressId.matches('^' + request.auth.uid + '_.*')`. |
| `learningPlans/{planId}` | Added in P1 with `learningPlans` rule (owner create/update/delete, owner/verified-affiliated-institution/admin read, safe `plan_{uid}_*` non-existent owner `get` guard). |

---

## 3. Composite Indexes Added (`firestore.indexes.json`)

| Collection | Fields | Purpose |
|---|---|---|
| `students` | `(institutionId ASC, institutionAffiliationStatus ASC)` | Supports fail-closed `isAffiliatedInstitution` scoped student roster queries in `FirestoreDataService.getStudents()` |
| `notifications` | `(recipientId ASC, createdAt DESC)` | Bounded paginated notification feed (`NotificationService.fetchMyNotifications()`) |
| `interviews` | `(studentId ASC, scheduledAt DESC)` | Student interview schedule listing |
| `interviews` | `(industryId ASC, scheduledAt DESC)` | Recruiter interview pipeline listing |
| `certifications` | `(studentId ASC, createdAt DESC)` | Student credential list ordered by recency |
| `learningPlans` | `(studentId ASC, updatedAt DESC)` | Student development plan history ordered by update time |
| `affiliationRequests` | `(institutionId ASC, status ASC, createdAt DESC)` | Institution coordinator filtered queue |
| `affiliationRequests` | `(institutionId ASC, createdAt DESC)` | Institution verification audit history |
| `affiliationRequests` | `(studentId ASC, createdAt DESC)` | Student affiliation request status tracking |

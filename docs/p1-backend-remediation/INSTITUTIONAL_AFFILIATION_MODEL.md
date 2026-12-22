# Institutional Affiliation & Trust Model

**Scope:** Student-institution relationship lifecycle, coordinator verification authority, cross-tenant boundaries, and non-sufficiency of email domains.  
**Core Source Files:** [`firestore.rules`](file:///C:/Users/jnsid/Downloads/skill/firestore.rules), [`storage.rules`](file:///C:/Users/jnsid/Downloads/skill/storage.rules), [`functions/src/index.ts`](file:///C:/Users/jnsid/Downloads/skill/functions/src/index.ts), [`src/services/affiliationService.ts`](file:///C:/Users/jnsid/Downloads/skill/src/services/affiliationService.ts), [`src/components/student/StudentProfileView.tsx`](file:///C:/Users/jnsid/Downloads/skill/src/components/student/StudentProfileView.tsx), [`src/components/institution/InstitutionDashboard.tsx`](file:///C:/Users/jnsid/Downloads/skill/src/components/institution/InstitutionDashboard.tsx).

---

## 1. Security Principle: Self-Declaration Is Not Affiliation

A student typing or selecting an institution name (including an IIT or NIT) or signing up with an `.ac.in` / `.edu` email address **does not** establish verified institutional membership:
- **Email domains are NOT treated as proof of enrollment:** Alumni addresses, shared aliases, unverified subdomains, or compromised/reassigned student mailboxes do not confer coordinator trust. Domain ownership alone never grants `VERIFIED` status.
- **No implicit IIT endorsement:** The presence of any Indian university or institute in the static search catalog (`institutionSearchIndex`) represents directory discovery only, not institutional partnership or endorsement.

---

## 2. State Machine & Field Separation

```mermaid
stateDiagram-v2
  [*] --> UNVERIFIED: Student saves declaredInstitutionId / name
  UNVERIFIED --> PENDING_VERIFICATION: submitAffiliationRequestAuthoritative
  PENDING_VERIFICATION --> VERIFIED: Coordinator / Admin (VERIFIED)
  PENDING_VERIFICATION --> REJECTED: Coordinator / Admin (REJECTED)
  VERIFIED --> REVOKED: Coordinator / Admin (REVOKED)
  REJECTED --> PENDING_VERIFICATION: Student submits new request
  REVOKED --> PENDING_VERIFICATION: Student submits new request
```

### Authoritative Student Profile Fields (`students/{studentId}`)
| Field | Editable by Student? | Meaning |
|---|---|---|
| `declaredInstitutionId`, `declaredInstitutionName` | Yes (self-declared display only) | Student-entered university selection; grants **zero** institutional access |
| `institutionAffiliationStatus` | **No** (server/admin only via `firestore.rules`) | Must strictly equal `'VERIFIED'` for institutional reads, storage resume access, credential review, and cohort analytics |
| `institutionId` | **No** (locked in `firestore.rules` create/update) | Authoritative link written only by `reviewAffiliationRequestAuthoritative` (or Platform Admin) |
| `institutionVerifiedAt`, `institutionVerifiedBy` | **No** | Server timestamp and reviewer UID when verified or revoked |

---

## 3. Collection & Authorization Boundaries

### `affiliationRequests/{studentUid}_{institutionId}`
- **Write Access:** Strictly disabled on clients (`allow create, update, delete: if false` in `firestore.rules`).
- **Submit (`submitAffiliationRequestAuthoritative`):** Requires authenticated `APPROVED` `STUDENT` with an existing `students/{uid}` profile and a valid active target in `institutions/{institutionId}` or `institutionDirectory/{institutionId}`. Sets request to `PENDING` and student's `institutionAffiliationStatus` to `'PENDING_VERIFICATION'` without granting `institutionId`.
- **Review (`reviewAffiliationRequestAuthoritative`):**
  - Requires either Platform Admin (`AUTHORIZED_ADMIN_UID` + admin claim) OR an `APPROVED` `INSTITUTION` coordinator whose `getTrustedInstitutionId()` strictly equals `targetInstitutionId`.
  - Read-only institutional roles (`VIEWER`, `READ_ONLY`, `MENTOR`) are rejected with `permission-denied`.
  - Cross-institution requests (`targetInstitutionId !== callerInstitutionId`) fail immediately with `permission-denied`.
  - On `VERIFIED`: sets `students/{uid}.institutionId = targetInstitutionId` and `institutionAffiliationStatus = 'VERIFIED'`.
  - On `REJECTED` or `REVOKED`: clears matching `students/{uid}.institutionId = ""` and sets `institutionAffiliationStatus = decision`.
  - Writes immutable `auditLogs` (`AFFILIATION_VERIFIED|REJECTED|REVOKED`) and emits a non-blocking notification to the student.

---

## 4. Organization Onboarding Lifecycle

1. [`RegisterForm.tsx`](file:///C:/Users/jnsid/Downloads/skill/src/components/auth/RegisterForm.tsx) exposes explicit account type selection (`Student`, `Institution`, `Employer`).
2. `Student` accounts start immediately in `STUDENT / APPROVED` status (without institution affiliation).
3. `Institution` and `Employer` signups batch-create `users/{uid}` (`approvalStatus: 'PENDING'`, `organizationRecordId: uid`) and `institutions/{uid}` or `industries/{uid}` (`status: 'PENDING_APPROVAL'`, `verified: false`).
4. Pending organizations are blocked by `firestore.rules`, `storage.rules`, and Cloud Functions (`requireRole`) until Platform Admin approves them via `adminApproveOrganizationAccount`, preventing unverified college/recruiter impersonation.

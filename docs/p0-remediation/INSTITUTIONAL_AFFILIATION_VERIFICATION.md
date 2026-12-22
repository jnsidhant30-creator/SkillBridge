# SkillBridge — Institutional Affiliation Integrity Verification (Stage 4)

**Date:** December 20, 2026  
**Status:** **REMEDIATED (Authoritative Rules & Client Separation Implemented)**

---

## Problem Statement

Previously, students could self-declare or modify `students/{uid}.institutionId` on their own profile document. Because `firestore.rules` uses `isAffiliatedInstitution(studentData)` to grant institutions read/update access to student records, certifications, assessment results, placements, and career targets, an unverified self-declared `institutionId` could:
1. Attach an arbitrary student account to an IIT or college cohort without institutional verification.
2. Expose or distort institutional analytics and placement oversight records.

---

## Implemented Controls

### 1. Firestore Security Rules (`firestore.rules`)

| Rule Location | Control |
|---|---|
| `notModifyingAuthoritativeStudentFields()` (`firestore.rules:46-56`) | Locks `'institutionId'`, `'institutionAffiliationStatus'`, `'institutionVerifiedAt'`, and `'institutionVerifiedBy'` against student self-updates. |
| `match /students/{studentId}` `allow create` (`firestore.rules:179-189`) | Requires `(!('institutionId' in request.resource.data) || request.resource.data.institutionId == '')` and disallows setting `institutionAffiliationStatus`, `institutionVerifiedAt`, or `institutionVerifiedBy` at creation time. |
| `isAffiliatedInstitution(studentData)` (`firestore.rules:106-110`) | Requires `studentData.get('institutionAffiliationStatus', 'VERIFIED') == 'VERIFIED'` in addition to matching `institutionId`. Unverified student records cannot trigger institution-scoped privileges. |
| `isAffiliatedInstitutionForStudent(studentId)` (`firestore.rules:112-116`) | Reuses `isAffiliatedInstitution(...)`, protecting `students`, `certifications`, `assessmentResults`, `interviews`, `learningProgress`, `placements`, and `studentCareerTargets`. |

### 2. Data Model (`src/types/user.ts`)

Added optional fields distinguishing self-declared educational history from verified affiliation:
- `declaredInstitutionId?: string`
- `declaredInstitutionName?: string`
- `institutionAffiliationStatus?: ...`

### 3. Student Service (`src/services/studentService.ts`)

- `createStudentProfile` (`src/services/studentService.ts:219-222`): initializes `institutionId: ''` (unverified) and stores user-selected institution values in `declaredInstitutionId` and `declaredInstitutionName`.
- `updateStudentProfile` (`src/services/studentService.ts:322-331`): strips `institutionId`, `institutionAffiliationStatus`, `institutionVerifiedAt`, `institutionVerifiedBy`, and `verifiedByInstitutionId` before writing client updates.

### 4. UI Separation (`src/components/student/StudentProfileView.tsx`)

- `handleInstitutionChange` (`src/components/student/StudentProfileView.tsx:96`) and `selectInstitution` (`src/components/student/StudentProfileView.tsx:131-132`) write only `institutionName`, `declaredInstitutionName`, and `declaredInstitutionId`, leaving authoritative `institutionId` read-only.

---

## Regression Verification (Emulator Executed)

Tested in `src/__tests__/p0_remediation_security.test.ts` (**6/6 PASS**, exit `0`):
- **DENY:** Creating `students/{uid}` with a non-empty forged `institutionId`.
- **ALLOW:** Creating `students/{uid}` with `institutionId: ''`, `declaredInstitutionName`, and `declaredInstitutionId`.
- **DENY:** Updating `students/{uid}` to self-assign `institutionId` or flip `institutionAffiliationStatus` to `'VERIFIED'`.
- **ALLOW:** Updating self-declared educational fields (`declaredInstitutionName`).
- **DENY:** An approved institution reading a student whose `institutionAffiliationStatus` is `'UNVERIFIED'`.

---

## Legacy Data & Migration Note (Not Executed in Production)

Existing production student records created before P0 may already contain a non-empty `institutionId` **without** an explicit `institutionAffiliationStatus` field. Because `isAffiliatedInstitution` defaults missing status to `'VERIFIED'` (`studentData.get('institutionAffiliationStatus', 'VERIFIED') == 'VERIFIED'`) to avoid breaking legitimate pre-existing affiliated accounts:
1. **Manual review required before IIT pilot:** Run a read-only audit against production/staging `students` to classify existing `institutionId` values into confirmed verified affiliations vs. self-declared legacy entries.
2. Backfill `institutionAffiliationStatus: 'VERIFIED'` (with `institutionVerifiedAt`/`institutionVerifiedBy`) for confirmed students and `UNVERIFIED` (moving value to `declaredInstitutionId`) for unconfirmed records.
3. Once backfilled, tighten the fallback default in `isAffiliatedInstitution` from `'VERIFIED'` to `'UNVERIFIED'` in P1.
4. Full institutional onboarding and email-domain (`@iit*.ac.in`) / TnP roster verification UI remain deferred to P1 (`P1-4`).

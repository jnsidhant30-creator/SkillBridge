# SkillBridge Security Verification Report

**Audit Date:** November 26, 2026  
**Workspace:** `C:\Users\jnsid\Downloads\skill`  
**Scope:** Automated Firestore/Auth rule tests, cross-tenant isolation verification, client-session & tamper resistance tests, production bundle secret scan, dependency vulnerability audit, and read-only rules review.  
**Production Constraints Honored:** Zero connections or writes to production Firebase (`skillbridge-ff3f4`), zero weakening of `firestore.rules` or `storage.rules`, and `AUTHORIZED_ADMIN_UID` (`'vSqv8j3sima1LUvFSsaphAiwdKe2'`) preserved intact.

---

## 1. Executive Security Summary

| Verification Track | Result | Scope & Evidence |
|---|---|---|
| **Vitest Full Emulator Suite (`npm run test:emulator`)** | **PASSED (`30/30` files, `370/370` tests, `0` skipped)** | Executed all unit, UI, service, security rules (`12/12`), and registration architecture (`7/7`) tests against Auth & Firestore emulators (`--no-file-parallelism`). |
| **Custom Cross-Tenant Security Runner (`SEC-01`..`SEC-07`)** | **PASSED (`7/7`)** | Independent Node script executing live reads/writes against local Auth (`127.0.0.1:9099`) and Firestore (`127.0.0.1:8080`) emulators with project `firestore.rules`. |
| **Playwright Client Session, RBAC & Privacy Checks** | **PASSED (`6/6`)** | Verified `localStorage` admin tamper denial, logout route invalidation, unauthenticated redirect, registration role guard, and `publicPassports` privacy flag. |
| **Clean Production `dist/` Secret & Emulator Scan** | **CLEAN (`0` matches)** | Audited built client artifacts after `npm run build` with emulator env vars cleared; zero private keys, service accounts, `firebase-admin`, or emulator URLs embedded. |
| **Dependency Audit (`npm audit --omit=dev`)** | **INFORMATIONAL (`10` advisories)** | `0` critical, `7` high, `3` moderate transitive advisories in `package.json` dependency tree (see Section 5). |
| **Read-Only `firestore.rules` & `storage.rules` Review** | **OWNER REVIEW ITEMS LOGGED** | Core RBAC and admin claim guards work cleanly; several overly broad institutional/authenticated read & storage scopes flagged for owner-approved tightening (Section 6). |

---

## 2. Automated Security & Registration Rule Execution

### 2.1 `npm run test:emulator` (Post-Final-Edit Run)
Command:
```powershell
npx firebase emulators:exec --only auth,firestore --project demo-skillbridge "npx vitest run --no-file-parallelism"
```
Result:
- **Test Files:** **`30 passed (30)`**
- **Tests:** **`370 passed | 0 skipped | 0 failed (370)`**
- **Security Suites Included (no longer skipped under emulator orchestration):**
  - [firestore_security.test.ts](file:///c:/Users/jnsid/Downloads/skill/src/__tests__/firestore_security.test.ts): **`12/12` passed**. Verified pending Industry/Institution self-approval blocks, privilege/role escalation prevention, admin claim blocks on non-authorized UIDs, and `TEST 12` fix asserting BOTH legacy `'admin_user'` with `{ admin: true }` is `PERMISSION_DENIED` AND `AUTHORIZED_ADMIN_UID` (`'vSqv8j3sima1LUvFSsaphAiwdKe2'`) with `{ admin: true }` succeeds.
  - [registration_architecture.test.ts](file:///c:/Users/jnsid/Downloads/skill/src/__tests__/registration_architecture.test.ts): **`7/7` passed**. Verified batch `users/{uid}` + profile creation for students, rejection of student -> `industries/{uid}` or industry/institution -> `students/{uid}`, and client-side role immutability after registration.

Note: Running bare `npx vitest run` without emulators passes **`28/30` files (`351/370` tests, `19` skipped)** cleanly with exit code `0`.

### 2.2 Independent Cross-Tenant & Privilege Isolation (`phase3-security-runner.cjs`)
Executed directly against active Auth + Firestore Emulators enforcing `firestore.rules`:

| Test ID | Security Assertion Verified | Outcome |
|---|---|---|
| `SEC-01` | Student cannot access admin collections (`auditLogs`, `dataImports`, other `users` profiles) | **PASS** |
| `SEC-02` | Industry A cannot read or mutate Industry B draft opportunities, applications, `recruiterNotes`, or company profile | **PASS** |
| `SEC-03` | Institution A cannot read or mutate Institution B `facultyCollaborations` or `institutionStaff` | **PASS** |
| `SEC-04` | Unauthenticated requests cannot read or write protected records | **PASS** |
| `SEC-05` | Public registration cannot create `ADMIN` role or pre-approved `INDUSTRY`/`INSTITUTION` (`approvalStatus: 'APPROVED'`) | **PASS** |
| `SEC-06` | Admin writes enforce `AUTHORIZED_ADMIN_UID` + trusted `{ admin: true }` custom claims | **PASS** |
| `SEC-07` | `publicPassports/{id}` enforces `isPublic` privacy flag (`isPublic: false` denied) and blocks direct client writes | **PASS** |

---

## 3. Live Browser Auth, Session & Privacy Verification

Verified via Playwright against compiled `vite preview` (`http://127.0.0.1:4173/`) connected to local Auth & Firestore Emulators (`master-audit-report.json`):

| Check | Behavior Observed | Status |
|---|---|---|
| `unauthDirectRedirect` | Direct navigation to `/student/dashboard` without session redirects out of protected view | **PASS** |
| `studentBlockedFromAdminAfterTamper` | Injecting fake `ADMIN` user/role objects into `localStorage` while authenticated as a Student does NOT grant `/admin/dashboard` access | **PASS** |
| `logoutInvalidated` | Clicking `Sign Out` invalidates session and blocks immediate re-entry into `/student/dashboard` | **PASS** |
| `registrationNoAdminOption` | `/register` UI offers Student, Institution, and Industry roles only (no `ADMIN` option) | **PASS** |
| `publicPassportPrivacy.privateDeniedOrHidden` | Navigating to `/passport/passport_private` (`isPublic: false`) hides/denies profile disclosure cleanly | **PASS** |
| `publicPassportPrivacy.publicVisible` | Navigating to `/passport/passport_public` (`isPublic: true`) renders verified public competencies (`TypeScript`) without exposing contact details or internal grade sheets ([PublicPassportView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/passport/PublicPassportView.tsx)) | **PASS** |

---

## 4. Production Build Secret & Configuration Hygiene

After stopping emulator processes and clearing `VITE_USE_FIREBASE_EMULATORS` and `VITE_FIREBASE_PROJECT_ID`, the clean production build (`npm run build`) was scanned recursively across `dist/`:
- Searched patterns: `PRIVATE KEY`, `service_account`, `admin-sdk`, `firebase-admin`, `FIREBASE_PRIVATE_KEY`, `127.0.0.1:9099`, `127.0.0.1:8080`, `demo-skillbridge`.
- **Result:** **`0` matches** (`SECRET_SCAN_CLEAN: 0 matches in dist/`).
- Public Firebase Web SDK client configuration keys only are emitted (matching [.env.example](file:///c:/Users/jnsid/Downloads/skill/.env.example)); `GEMINI_API_KEY` is excluded from `VITE_*` client exposure.

---

## 5. Production Dependency Audit (`npm audit --omit=dev`)

Command run on November 26, 2026 reported **`10` transitive/listed advisories** (`0` critical, `7` high, `3` moderate):
- **High (`7`):** `@grpc/grpc-js` (`@firebase/firestore` / `firebase` dependency chain), `re2js`, `body-parser` (via `express`), and `vite` (`launch-editor` Windows escaping advisory).
- **Moderate (`3`):** `glob`, `minimatch`, `qs`.
- **Risk Context:**
  - SkillBridge frontend compiles to static HTML/JS/CSS via `npm run build` for Vercel CDN hosting ([vercel.json](file:///c:/Users/jnsid/Downloads/skill/vercel.json)); `vite` and `express` are not executed as public production runtime servers on static Vercel hosting.
  - Recommendation: Move `vite`, `@vitejs/plugin-react`, and `@tailwindcss/vite` into `devDependencies` in [package.json](file:///c:/Users/jnsid/Downloads/skill/package.json), remove unused server packages from runtime dependencies if `server.ts` is unused, and schedule routine minor upgrades (`firebase`, `express`) in a controlled test branch.

---

## 6. Read-Only Security Rules Observations (Owner Approval Required Before Modification)

No rule edits were made during this audit. The following existing rule scopes in [firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules) and [storage.rules](file:///c:/Users/jnsid/Downloads/skill/storage.rules) warrant owner-approved hardening before high-scale multi-tenant onboarding:

1. **`firestore.rules` — Unlinked Student Scope (`students` L85 & L97):**
   `isInstitution()` permits reading (`L85`) and updating (`L97`) `students/{studentId}` documents when `!('institutionId' in resource.data)` or matching `institutionId`, allowing any approved Institution user to read/claim unlinked student profiles unless tightened to explicitly verified affiliation (`request.auth.uid == resource.data.institutionId`).
2. **`firestore.rules` — Approved Institution Read/Write on `certifications` (L177, L182):**
   Verify whether certifications should be scoped strictly to students affiliated with the requesting `institutionId` rather than any approved institution.
3. **`firestore.rules` — Authenticated Directory Reads (`industries` L106, `institutions` L117):**
   Both collections permit broad reads by any authenticated user (`isAuthenticated()`). Review whether sensitive internal fields (such as recruiter/contact emails or verification references) should be split into a restricted subcollection vs public directory fields.
4. **`storage.rules` — `verification_documents` (`L62-L63`) & `messageAttachments` (`L69-L71`):**
   Currently permit broad authenticated reads (and `verification_documents` writes scoped by size/auth rather than strict owner UID + admin-only read). Restrict `verification_documents` read access to the uploading user + `AUTHORIZED_ADMIN_UID`, and bind `messageAttachments` paths to conversation participant UIDs.

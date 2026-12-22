# SkillBridge — Security Audit (OWASP Web & API)

**Audit Date:** December 19, 2026  
**Methodology:** Static source review of frontend, `firestore.rules`, `storage.rules`, `functions/src/`, `server.ts`, `vercel.json`, `firebase.json`, `npm audit --omit=dev`, plus dynamic verification in local Firebase Auth, Firestore, Storage, and Functions emulators (`demo-skillbridge`).  
**Compliance Constraint:** Zero live/production testing, zero bypass attempts, zero secret disclosure.

---

## 1. Security Findings Register

### Critical Findings

#### [SEC-CRIT-01] Unauthenticated / Weakly Gated Legacy Gamification Cloud Functions (`seasons.ts`, `tournaments.ts`)
- **Severity:** **Critical**
- **Location:** [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L2354-L2355), [functions/src/seasons.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/seasons.ts#L12-L88), [functions/src/tournaments.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/tournaments.ts#L71-L85)
- **Evidence:** During local Functions emulator startup, 5 gamification callables (`adminCreateSeason`, `adminUpdateSeasonStatus`, `setActiveTitle`, `joinTournament`, `startTournament`) initialized as active HTTP endpoints. Unlike `functions/src/index.ts` (which enforces `requireAdmin(context)` pinned to `AUTHORIZED_ADMIN_UID`), `seasons.ts` checks `userData?.role?.toUpperCase() === 'ADMIN' || userData?.platformAdmin === true || userData?.admin === true`, and `tournaments.ts` (`startTournament`) checks `userData.admin !== true && userData.platformAdmin !== true` without checking `AUTHORIZED_ADMIN_UID` or token claims. Further, `seasons` and `tournaments` collections have no explicit rules in `firestore.rules`.
- **Impact:** Increases attack surface with unmaintained administrative/write endpoints that diverge from SkillBridge's single-admin security model and bypass `requireAdmin(context)` invariants.
- **Recommended Remediation:** Remove `export * from './seasons'` and `export * from './tournaments'` (and delete unused gamification artifacts from `functions/src/` and `functions/lib/`) if unused, or enforce `await requireAdmin(context)` and explicit `firestore.rules` coverage.

---

### High Findings

#### [SEC-HIGH-01] Admin Portal Bypasses Server-Authoritative Org Approval & Suspension Cloud Functions
- **Severity:** **High**
- **Location:** [src/services/adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L420-L563), [src/services/adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L1032-L1072), [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L225-L315)
- **Evidence:** `AdminApprovals.tsx` and `AdminUsers.tsx` call `AdminService.approveInstitution()`, `approveIndustry()`, `suspendInstitution()`, `suspendIndustry()`, and `updateUserAccountStatus()`. Those methods perform client-side Firestore `updateDoc()` directly on `institutions/{id}`, `industries/{id}`, and `users/{id}` instead of invoking `adminApproveOrganizationAccount` and `adminSetUserAccountStatus`.
- **Impact:**
  1. Approving an institution/industry via the UI **never sets Firebase Auth custom claims** (`role`, `institutionId`, `industryId`) and **never sets `users/{uid}.institutionId` / `organizationRecordId`**.
  2. Suspending a user via `AdminUsers` **never sets `disabled: true` on Firebase Auth** (`auth.updateUser`), leaving existing ID tokens valid for up to 1 hour and allowing Auth sign-ins until Firestore `hasApprovedRole` checks block reads/writes.
  3. `AdminService.recordAuditLog()` allows client-side writes to `auditLogs` by the admin, bypassing immutable server-only audit generation.
- **Recommended Remediation:** Route all organization approvals/rejections through `adminApproveOrganizationAccount` and all account status mutations through `adminSetUserAccountStatus` (plus force-revoking refresh tokens via `auth.revokeRefreshTokens(targetUid)` on suspension).

#### [SEC-HIGH-02] Self-Assignment of `STUDENT` Custom Claim via `setUserRoleClaim` & Legacy `syncUserRoleClaim` Fallback
- **Severity:** **High**
- **Location:** [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L165-L176), [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L483-L488)
- **Evidence:**
  - `setUserRoleClaim` permits `if (isSelfAssignment && role === 'STUDENT')` to call `auth.setCustomUserClaims(targetUid, { role: 'STUDENT' })` even when `!targetUserSnap.exists` (no `users/{uid}` document yet).
  - `syncUserRoleClaim` falls back to setting `{ role: 'STUDENT' }` if `students/{uid}` exists even when `users/{uid}` does not exist.
- **Impact:** While `firestore.rules` verifies `users/{uid}` via `hasApprovedRole('STUDENT')`, any external/future consumer or Cloud Function checking only `token.role === 'STUDENT'` without querying `users/{uid}` would trust a self-minted claim before registration completes or if `users/{uid}` was deleted.
- **Recommended Remediation:** Require `targetUserSnap.exists && targetUserData.role === 'STUDENT' && targetUserData.approvalStatus === 'APPROVED'` in both `setUserRoleClaim` and `syncUserRoleClaim`, and remove the `users/{uid}`-less legacy fallback.

#### [SEC-HIGH-03] Unauthenticated / Local-Storage-Backed Express API Routes in `server.ts`
- **Severity:** **High**
- **Location:** [server.ts](file:///c:/Users/jnsid/Downloads/skill/server.ts#L194-L321)
- **Evidence:** While `/api/metrics`, `/api/assessments/submit`, and `/api/passport/publish` now enforce `requireVerifiedAuth` / `requireVerifiedAdmin`, routes `/api/assessments`, `/api/assessments/:id`, `/api/passport/:studentId`, and `/api/projects/:studentId` are unauthenticated. Furthermore, `/api/assessments/submit` and `/api/passport/publish` import `SkillBridgeStorage` (memory/localStorage) rather than Firestore Admin SDK.
- **Impact:** If `server.ts` is ever deployed (`npm run build:full && npm start`) instead of static Vercel hosting, it will operate against ephemeral in-memory state instead of Firestore, and `/api/projects/:studentId` without `verifiedUid` relies solely on `p?.isPublic === true` over memory store.
- **Recommended Remediation:** Either decommission `server.ts` API routes in favor of Firebase Cloud Functions or replace `SkillBridgeStorage` calls in `server.ts` with authenticated Firebase Admin SDK Firestore queries.

#### [SEC-HIGH-04] Unvalidated Client-Provided `resumeUrl` / External URL Fallbacks & Unscoped `institutionRequests` Reads
- **Severity:** **High**
- **Location:** [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L951-L952), [src/lib/storageFileHelper.ts](file:///c:/Users/jnsid/Downloads/skill/src/lib/storageFileHelper.ts#L28-L32), [firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules#L599-L603)
- **Evidence:**
  1. `createApplicationAuthoritative` validates `projectUrl` and `resumeStoragePath`, but accepts `resumeUrl` with only `typeof resumeUrl === 'string' && resumeUrl.trim()` without validating protocol (`https://`) or domain ownership, allowing a student to store arbitrary `http(s)://` or non-Storage URLs in `applications.resumeUrl` (note UI checks `/^https?:\/\//i` before rendering links, mitigating `javascript:` XSS, though open-redirect/phishing URLs remain possible).
  2. `firestore.rules` line 600 allows `allow read: if isAuthenticated()` on `institutionRequests/{requestId}`, exposing requester UIDs/emails/details to any signed-in user.
- **Recommended Remediation:** Validate `resumeUrl` strictly against `https:` (or deprecate external `resumeUrl` in favor of `resumeStoragePath` only) and scope `institutionRequests` reads to `resource.data.requestedByUid == request.auth.uid || isPlatformAdmin()`.

---

### Medium Findings

#### [SEC-MED-01] `AdminService` Direct `institutions/{id}` / `industries/{id}` Create Uses Client-Generated IDs Without `users/{uid}` Linkage
- **Severity:** **Medium**
- **Location:** [src/services/adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L343-L398), [src/services/adminService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/adminService.ts#L761-L808)
- **Evidence:** `AdminService.createInstitution` and `createIndustry` generate synthetic IDs (`inst-...`, `ind-...`) directly in Firestore without provisioning a Firebase Auth user or `users/{uid}` record.
- **Impact:** Created organization records exist in `institutions`/`industries` and project into `institutionDirectory`/`industryDirectory`, but no user can log into those organizations until manually linked via `organizationRecordId`.

#### [SEC-MED-02] Overly Permissive Client Update on `students/{studentId}` for Affiliated Institutions & Public `students/{id}/avatar` Read
- **Severity:** **Medium**
- **Location:** [firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules#L172-L176), [storage.rules](file:///c:/Users/jnsid/Downloads/skill/storage.rules#L101-L107)
- **Evidence:**
  1. `firestore.rules:173-174` lets an affiliated `INSTITUTION` update any field on `students/{studentId}` except `['institutionId', 'uid', 'email']` — including overwriting `fullName`, `skills`, `bio`, `resumeUrl`, or `phone` directly instead of restricting institution writes to verification fields (`isVerified`, `verifiedSkills`, `verifiedByInstitutionId`, `verifiedSkillEvidence`).
  2. `storage.rules:102` allows `allow read: if true;` (unauthenticated public read) on `students/{userId}/avatar/{fileName}`.
- **Recommended Remediation:** Restrict institution client updates on `students/{studentId}` to explicit verification keys (or route exclusively through `verifyStudentCredential`), and require `isAuthenticated()` for avatar reads unless public passport sharing is enabled.

#### [SEC-MED-03] `PublicPassportView` Allows Unvalidated External `credentialUrl`, `githubUrl`, `liveUrl` Links
- **Severity:** **Medium**
- **Location:** [src/components/passport/PublicPassportView.tsx](file:///c:/Users/jnsid/Downloads/skill/src/components/passport/PublicPassportView.tsx#L397-L473), [functions/src/index.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/index.ts#L688-L694)
- **Evidence:** `publishPublicPassport` copies `credentialUrl`, `githubUrl`, and `liveUrl` into `publicPassports` without validating `http:`/`https:` scheme, and `PublicPassportView.tsx` renders `<a href={c.credentialUrl}>`, `<a href={proj.githubUrl}>`, `<a href={proj.liveUrl}>` without checking `/^https?:\/\//i` (unlike `CandidateDossierModal.tsx`, which does validate `/^https?:\/\//i`).
- **Impact:** A malicious student could store a `javascript:` URI in a project or certification URL that executes when clicked on `/passport/:studentId`.
- **Recommended Remediation:** Enforce strict `https:`/`http:` URL validation in `publishPublicPassport`, `StudentProfileView`, and `PublicPassportView` before rendering anchor `href` attributes.

#### [SEC-MED-04] Known Transitive Dependency Vulnerabilities (`npm audit --omit=dev`)
- **Severity:** **Medium** (High CVSS upstream, mitigated by static/managed runtime context)
- **Location:** [package.json](file:///c:/Users/jnsid/Downloads/skill/package.json), [functions/package.json](file:///c:/Users/jnsid/Downloads/skill/functions/package.json)
- **Evidence:**
  - Root production dependencies (`npm audit --omit=dev`): **6 advisories** (`4` High via `@grpc/grpc-js` `<1.13.6` / `@firebase/firestore` / `firebase`; `2` Moderate via `glob` / `minimatch`).
  - Functions production dependencies (`npm --prefix functions audit --omit=dev`): **9 Moderate advisories** (`semver` ReDoS, `uuid` `<11.1.1` via `firebase-admin` / `firebase-functions` / `google-gax`).
- **Recommended Remediation:** Upgrade `firebase` (`12.x` latest), `firebase-functions`, and `firebase-admin` in a tested branch; relocate server-only packages (`express`, `dotenv`, `@google/genai`, `glob`) out of frontend `dependencies` if `server.ts` is retired.

#### [SEC-MED-05] CSP Allows `'unsafe-inline'` for Styles & Missing `HSTS` Header in `vercel.json` / `firebase.json`
- **Severity:** **Medium**
- **Location:** [vercel.json](file:///c:/Users/jnsid/Downloads/skill/vercel.json#L17-L29), [firebase.json](file:///c:/Users/jnsid/Downloads/skill/firebase.json#L13-L25)
- **Evidence:** `Content-Security-Policy` includes `style-src 'self' 'unsafe-inline'` (common with Recharts/Tailwind runtime styles) and omits `Strict-Transport-Security` (HSTS) and `Permissions-Policy`. `vercel.json` also includes deprecated `X-XSS-Protection: 1; mode=block`.
- **Recommended Remediation:** Add `Strict-Transport-Security: max-age=31536000; includeSubDomains` and `Permissions-Policy: camera=(), microphone=(), geolocation=()` once domain TLS is finalized.

---

### Low & Informational Findings

| ID | Severity | Finding | Location |
|---|---|---|---|
| **SEC-LOW-01** | **Low** | `searchRateLimits` in `searchFunctions.ts` stores per-minute counters on a single document (`${scope}_${uid}`) without pruning old minute keys, risking eventual 1 MB document growth for heavy users. | [functions/src/searchFunctions.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/searchFunctions.ts#L76-L93) |
| **SEC-LOW-02** | **Low** | In-memory `rateLimitMaps` in `conversationFunctions.ts` is per-Cloud-Function instance rather than distributed (Redis/Firestore), so limits scale per warm container. | [functions/src/conversationFunctions.ts](file:///c:/Users/jnsid/Downloads/skill/functions/src/conversationFunctions.ts#L64-L103) |
| **SEC-LOW-03** | **Low** | `isPublic: true` default in `SkillBridgeStorage.getPassportSettings()` exposes student Skill Passports as public-by-default once published unless toggled off. | [src/services/storageService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/storageService.ts#L406-L413) |
| **SEC-INFO-01** | **Informational** | `firebase-service-account-key.json` and `accounts.json` exist in local workspace root. Verified via `git ls-files` that both are properly `.gitignore`d and NOT tracked in Git history (`0` matches in `git ls-files`). | [.gitignore](file:///c:/Users/jnsid/Downloads/skill/.gitignore#L13-L14) |
| **SEC-INFO-02** | **Informational** | `AUTHORIZED_ADMIN_UID` (`vSqv8j3sima1LUvFSsaphAiwdKe2`) is a single point of administrative authority; no break-glass MFA enforcement check (`auth.token.firebase.sign_in_second_factor`) in `firestore.rules` or `requireAdmin`. | [firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules#L30-L39) |
| **SEC-INFO-03** | **Informational** | `masterData`, `companies`, `careerTargets`, and `institutionRequests` allow `allow read: if isAuthenticated();` — verify no sensitive internal contacts are stored in `masterData/platformSettings` or `companies`. | [firestore.rules](file:///c:/Users/jnsid/Downloads/skill/firestore.rules#L446-L657) |

---

## 2. OWASP Top 10 / API Security Checklist Summary

| OWASP Category | Status | Verified Controls & Gaps |
|---|---|---|
| **A01 Broken Access Control** | **Partial Pass** | Strong Firestore/Storage rules (23 + 3 emulator tests passing); **Gap:** `seasons.ts`/`tournaments.ts` bypass `requireAdmin`; `AdminService` client updates bypass custom claims. |
| **A02 Cryptographic Failures** | **Pass** | TLS via Firebase/Vercel; no plaintext passwords or secrets in `dist/` or Git; `getBlob()` avoids persistent tokenized download URLs. |
| **A03 Injection / XSS** | **Partial Pass** | React JSX escaping; `0` `dangerouslySetInnerHTML`/`innerHTML`/`eval`; **Gap:** `PublicPassportView` lacks `https?://` check on `credentialUrl`/`githubUrl`/`liveUrl`. |
| **A04 Insecure Design** | **Partial Pass** | Server-authoritative application/assessment state machines; **Gap:** `localStorage` split-brain in secondary services; single hardcoded admin UID without MFA claim check. |
| **A05 Security Misconfiguration** | **Partial Pass** | CSP & security headers in `vercel.json`/`firebase.json`; **Gap:** stale `functions/lib/` artifacts, `seasons.ts`/`tournaments.ts` still exported, `server.ts` unauthenticated GET routes. |
| **A06 Vulnerable Components** | **Partial Pass** | 0 critical CVEs; 4 high transitive CVEs in root (`@grpc/grpc-js` / `firebase`), 9 moderate in `functions`. |
| **A07 Identification & Auth** | **Pass (with Gap)** | Firebase Auth + `users/{uid}` + custom claims; **Gap:** `setUserRoleClaim` allows self-minting `STUDENT` claim without `users/{uid}`; suspended users retain ID tokens up to 1h via client-only `AdminUsers`. |
| **A08 Software & Data Integrity** | **Partial Pass** | Server-authoritative `assessmentResults` & `publicPassports`; **Gap:** `publishPublicPassport` ledger hash (`SB-LEDGER-...`) is a non-cryptographic timestamped identifier, not a signed HMAC/PKI attestation. |
| **A09 Security Logging & Monitoring** | **Partial Pass** | `auditLogs` exists and is Admin-read-only in rules, but client `AdminService.recordAuditLog` allows client-written logs and schema fields vary (`targetId` vs `targetUid` vs `studentUid`). |
| **A10 SSRF** | **Pass** | No server-side URL fetching of user-supplied URLs in `functions/` or `server.ts`. |

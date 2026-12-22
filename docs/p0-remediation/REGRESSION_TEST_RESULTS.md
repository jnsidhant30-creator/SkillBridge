# SkillBridge — P0 Regression Test & Verification Results

**Date:** December 20, 2026  
**Environment:** Windows, Node `v24.22.3`, npm `11.19.1`, `firebase-tools` `15.30.1`, OpenJDK `21.0.13.1` LTS, Chrome + Playwright, Firebase Demo Project `demo-skillbridge`.  
**Important Caveat:** Passing local emulator tests confirms rule, function, and UI logic locally — it does **not** verify deployed production IAM, App Check enforcement, GCP alerting, or live data migration state.

---

## Before-and-After Summary

| Verification Check | Pre-P0 Baseline | Post-P0 Result | Duration | Exit Code |
|---|---|---|---|---|
| 1. Frontend TypeScript (`npx tsc --noEmit`) | Exit `0` | **Exit `0`** | `33.60s` | `0` |
| 2. Cloud Functions Build (`npm --prefix functions run build`) | Exit `0` (`tsc --noEmit`) | **Exit `0`** | `25.58s` | `0` |
| 3. Vite Production Build (`npm run build`) | Exit `0` (`2389` modules) | **Exit `0`** (`2390` modules; `index-pGMGMkGW.js` `959.17 kB` / `283.97 kB` gzip; CSS `86.52 kB`) | `6.39s` Vite (`15.64s` total) | `0` |
| 4. Default Vitest (`npx vitest run`, single-worker) | `30 passed \| 5 skipped (35)` files; `354 passed \| 47 skipped (401)` tests | **`31 passed \| 5 skipped (36)` files; `356 passed \| 51 skipped (407)` tests** | `202.60s` Vitest (`222.27s` total) | `0` |
| 5. Functions Workflow (`node --test functions/test/application-workflow.cjs`) | **Exit `1`** (`3` pass / `1` fail) | **Exit `0` (`4/4` pass)** | `13.03s` tests (`14.02s` total) | `0` |
| 6. All 7 Emulator Security Suites | `6/6` files (`48/48` tests) | **`7/7` files (`54/54` tests)** (across verified runs; see breakdown below) | See below | `0` |
| 7. Public Route Browser Smoke (9 routes, `1440x900`) | `9/9` (`0` errors, `0` overflow) | **`9/9` (`0` console errors, `0` page errors, `0` overflow)** | Part of `377.10s` run | `0` |
| 8. Authenticated 4-Role Browser Smoke (`1440x900`) | Institution `0/2` invalid button selector | **All 4 roles PASS (`0` errors, `0` overflow):** Student `3/3`, Industry `3/3`, Institution `2/2` card links, Admin `4/4` | Part of `377.10s` run | `0` |
| 9. Responsive Mobile Check (`390x844`) on P0-Affected Views | Not run | **`5/5` PASS (`scrollWidth === 390`, `overflow: false`)** | Part of `377.10s` run | `0` |
| 10. Production Dependency Audit (Root & Functions) | Root `6` (`4H, 2M`), Func `9` (`9M`) | Triaged (`0` changes; no `--force` run) | `49s` | `1` (expected with advisories) |

---

## Emulator Security Suite Breakdown (54/54 Passing)

| Suite File | Tests Passed | Duration | Run Context |
|---|---|---|---|
| `src/__tests__/firestore_security.test.ts` | **23 / 23** | `12.94s` | `firebase emulators:exec` (`task-389`) |
| `src/__tests__/storage_security.test.ts` | **3 / 3** | `6.92s` | `firebase emulators:exec` (`task-389`) |
| `src/__tests__/directory_projection.test.ts` | **3 / 3** | `6.09s` | `firebase emulators:exec` (`task-389`) |
| `src/__tests__/registration_architecture.test.ts` | **7 / 7** | `3.97s` | `firebase emulators:exec` (`task-389`) |
| `src/__tests__/p0_remediation_security.test.ts` | **6 / 6** | `76.24s` tests (`81.08s` Vitest) | Isolated `firebase emulators:exec` (`task-419`, exit `0`) |
| `src/__tests__/functions_security.test.ts` | **8 / 8** | `110.50s` tests (`111.47s` Vitest) | `firebase emulators:exec` with `FUNCTIONS_DISCOVERY_TIMEOUT=60` (`task-470`, exit `0`) |
| `src/__tests__/rollout_blockers.test.ts` | **4 / 4** | `33.05s` tests (`34.30s` Vitest) | `firebase emulators:exec` with `FUNCTIONS_DISCOVERY_TIMEOUT=60` (`task-470`, exit `0`) |

### Note on Intermediate Failed Emulator Runs (Environment Issues, Zero Code/Rule Failures)
1. **First combined 7-suite run (`task-389`):** `43/54` passed; `11` callable tests timed out after the Functions emulator emitted `ENOENT` on a missing cached ADC path (`loginemail9680_gmail_com_application_default_credentials.json`) during concurrent cold worker spawns. All 4 pure rules/projection suites passed 100%, as did the new P0 URL/export and `institutionId`/`institutionRequests` tests.
2. **Overnight run (`task-427`):** Host machine slept during `functions_security.test.ts` (`elapsed=36634.67s`); `rollout_blockers.test.ts` passed 3/4 and missed its `35000ms` timeout by ~100ms on cold start.
3. **Single-suite run (`task-448`):** Hit default `10000ms` Functions discovery timeout. Resolved cleanly by passing `FUNCTIONS_DISCOVERY_TIMEOUT=60`.
4. **Final warm run (`task-470`):** `functions_security.test.ts` (**8/8**), `rollout_blockers.test.ts` (**4/4**, with org-enforcement test finishing in `24.16s`), and `browser-smoke.mjs` (**all public, 4-role, and mobile checks**) all passed with `COMBINED_EXIT=0` (`377.10s`).

---

## New P0 Security Regression Assertions (`p0_remediation_security.test.ts` — 6/6 PASS)

1. Legacy gamification callables (`adminCreateSeason`, `adminUpdateSeasonStatus`, `setActiveTitle`, `joinTournament`, `startTournament`) are `undefined` in compiled `functions/lib/index.js`.
2. `sanitizeExternalUrl` accepts valid `http:`/`https:` (and optional implicit `https://`) while rejecting `javascript:`, `data:`, `vbscript:`, `file:`, credentialed URLs, malformed strings, and >2048-char inputs.
3. `setUserRoleClaim` and `syncUserRoleClaim` deny orphan `students/{uid}` records without `users/{uid}` and deny `SUSPENDED` students; `APPROVED` + `ACTIVE` student succeeds.
4. `adminApproveOrganizationAccount` / `adminSetUserAccountStatus` deny non-admins, deny admin self-suspension, deny role mismatch (`STUDENT` approved as `INSTITUTION`), synchronize custom claims + `users/{uid}` + org doc on approval, disable Firebase Auth + revoke refresh tokens + set `verified: false` on suspension, and deny stale pre-suspension token claims in Firestore rules.
5. Students cannot create `students/{uid}` with forged `institutionId`, cannot update `institutionId` or `institutionAffiliationStatus`, can update `declaredInstitutionName`, and approved institutions cannot read `UNVERIFIED` students; `institutionRequests` reads succeed for owner/admin and fail for unrelated users.
6. `createApplicationAuthoritative` rejects `javascript:` and tokenized Firebase Storage `resumeUrl` values; `publishPublicPassport` strips unsafe `githubUrl` and `credentialUrl` while keeping valid `https://` links.

---

## Browser Smoke Test Results (`browser-smoke.mjs`, `task-470`, exit `0`)

### Public Routes (`1440x900`) — 9/9 PASS (`0` console errors, `0` page errors, `0` overflow)
- `/` (`"Build your skills. Find the right opportunities."`)
- `/login` (`"One platform for verified skills, learning, and campus recruitment."`)
- `/register` (`"One platform for verified skills, learning, and campus recruitment."`)
- `/forgot-password` (`"Reset password"`)
- `/about` (`"Connecting education, verified skills, and real opportunities."`)
- `/privacy-policy` (`"Privacy Policy"`)
- `/terms-and-conditions` (`"Terms & Conditions"`)
- `/contact` (`"Support & Verification Inquiries"`)
- `/passport/nonexistent-check` (`"Passport is Private"`)

### Authenticated 4-Role Smoke (`1440x900`) — 4/4 PASS (`0` console errors, `0` page errors, `0` overflow)
- **STUDENT** (`/student/dashboard`): `Explore Opportunities`, `My Applications`, `Skill Passport` (`3/3` OK)
- **INDUSTRY** (`/industry/recruitment`): `Candidate Pipeline`, `Comparison Matrix`, `Talent Analytics` (`3/3` OK)
- **INSTITUTION** (`/institution/dashboard`): Card links `Skill Intelligence` (`/institution/skills`) and `Certifications` (`/institution/certifications`) with `Back to Dashboard` (`2/2` OK)
- **ADMIN** (`/admin`): `Approvals & Accreditation`, `Institutions`, `Industries`, `Audit Logs` (`4/4` OK)

### Mobile Responsive Checks (`390x844`) — 5/5 PASS (`overflow: false`)
- `PublicPassportView (/passport/nonexistent-check)` — `390/390`
- `StudentProfileView (/student/profile)` — `390/390`
- `Admin Approvals & Accreditation (/admin/approvals)` — `390/390`
- `Admin Institutions (/admin/institutions)` — `390/390`
- `Admin Industries (/admin/industries)` — `390/390`

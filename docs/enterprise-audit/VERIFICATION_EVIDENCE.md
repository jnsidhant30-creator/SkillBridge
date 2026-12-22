# SkillBridge — Verification Evidence Log

**Audit Date:** December 19, 2026  
**Workspace:** `C:\Users\jnsid\Downloads\skill`  
**Integrity Statement:** Every command, count, timing, file path, and error reported below was directly observed in this audit session. No source files were modified, no deployments were executed, and no production accounts or records were accessed.

---

## 1. Repository & Toolchain Verification

- **Node.js:** `v24.22.3`
- **npm:** `11.19.1`
- **Firebase CLI (`npx firebase --version`):** `15.30.1`
- **Java (`java -version`):** `openjdk version "21.0.13.1" 2026-11-17 LTS`
- **Git Tracked Secret Check (`git ls-files | Select-String ...`):** Only `.env.example` and `load-tests/.env.example` matched; `firebase-service-account-key.json`, `accounts.json`, `.env`, and `.env.local` are untracked and ignored by `.gitignore`.
- **Uncommitted Working Tree (`git status --short`):** `42` status lines (`MM .env.example`, `firestore.rules`, `storage.rules`, `functions/src/index.ts`, `functions/src/conversationFunctions.ts`, `functions/src/searchFunctions.ts`, `server.ts`, `src/__tests__/*`, `src/lib/*`, `src/services/*`, `scripts/*`, etc.).

---

## 2. Static Analysis, Build & Dependency Audits

| Check | Command | Exit Code | Observed Result |
|---|---|---|---|
| **Frontend TypeScript** | `npx tsc --noEmit` | `0` | Zero TypeScript compiler errors. |
| **Functions TypeScript** | `Push-Location functions; npx tsc --noEmit` | `0` | Zero TypeScript compiler errors. |
| **Production Vite Build** | `npm run build` | `0` | `vite v8.4.1`, `2,389` modules transformed in `3.33s`. Main JS `dist/assets/index-C17_7KWf.js` = `958.88 kB` (`283.92 kB` gzip); `institutionSearchIndex` = `572.75 kB` (`90.13 kB` gzip); `BarChart` = `351.29 kB` (`101.96 kB` gzip); CSS = `86.52 kB` (`15.26 kB` gzip). |
| **XSS / Dynamic Code Scan** | `Select-String -CaseSensitive "dangerouslySetInnerHTML\|innerHTML\|\beval\(\|new Function\("` across `src`, `functions/src`, `server.ts` | `0` | `0` matches. |
| **Root Prod Dependency Audit** | `npm audit --omit=dev --json` | `1` (advisories present) | `6` vulnerabilities (`0` critical, `4` high: `@grpc/grpc-js`, `@firebase/firestore`, `@firebase/firestore-compat`, `firebase`; `2` moderate: `glob`, `minimatch`). |
| **Functions Prod Audit** | `npm --prefix functions audit --omit=dev` | `1` (advisories present) | `9` moderate vulnerabilities (`semver`, `uuid`, `firebase-admin`, `firebase-functions`, `google-gax`, `@google-cloud/firestore`, `teeny-request`, `@google-cloud/storage`, `retry-request`). |

---

## 3. Automated Test Suites

| Suite | Command | Exit Code | Observed Result |
|---|---|---|---|
| **Vitest Default Suite** | `npx vitest run` | `0` | `Vitest v5.1.2`: **`30 passed \| 5 skipped (35)` files**; **`354 passed \| 47 skipped (401)` tests** in `90.34s`. (`vitest.config.ts` enforces `fileParallelism: false, maxWorkers: 1`.) |
| **Vitest Emulator Security Suites** | `npx firebase emulators:exec --only auth,firestore,storage,functions --project demo-skillbridge "npx vitest run src/__tests__/firestore_security.test.ts src/__tests__/storage_security.test.ts src/__tests__/functions_security.test.ts src/__tests__/rollout_blockers.test.ts src/__tests__/directory_projection.test.ts src/__tests__/registration_architecture.test.ts"` | `0` | **`6 passed (6)` files; `48 passed (48)` tests** in `123.37s`: `firestore_security` (`23/23`), `storage_security` (`3/3`), `functions_security` (`8/8`), `rollout_blockers` (`4/4`), `directory_projection` (`3/3`), `registration_architecture` (`7/7`). |
| **Functions Workflow Unit Test** | `node --test functions/test/application-workflow.cjs` | `1` | **`4` tests: `3` passed, `1` failed** (`TypeError: Cannot read properties of undefined (reading 'find')` at `syncApplicationStorageGrant` in `functions/lib/index.js:109:37`). |

---

## 4. Authenticated & Public Browser Smoke Tests (Local Emulators)

- **Environment:** Local Vite dev server (`http://127.0.0.1:4174`) with `VITE_USE_FIREBASE_EMULATORS=true`, `VITE_FIREBASE_PROJECT_ID=demo-skillbridge`, local Auth (`9099`), Firestore (`8080`), Storage (`9199`), and Functions (`5001`) emulators; headless Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) driven by Playwright (`1440×900`).
- **Public Routes (`9/9` checked):** `/`, `/login`, `/register`, `/forgot-password`, `/about`, `/privacy-policy`, `/terms-and-conditions`, `/contact`, `/passport/nonexistent-check` — `0` console errors, `0` page errors, `0` horizontal overflows.
- **Authenticated Role Portals (`4/4` signed in via `/login`):**
  - **Student (`stu_smoke_1`):** Landed on `/student/dashboard` (`"Hello, Smoke Student"`), `0` console/page errors, `0` overflow; `3/3` sidebar nav checks passed (`/student/opportunities`, `/student/applications`, `/student/passport`).
  - **Industry (`ind_smoke_1`):** Landed on `/industry/recruitment` (`"Recruitment Hub"`), `0` console/page errors, `0` overflow; `3/3` sidebar nav clicks succeeded (`/industry/pipeline`, `/industry/matrix`, `/industry/analytics`).
  - **Institution (`inst_smoke_1`):** Landed on `/institution/dashboard` (`"Institution Dashboard"`), `0` console/page errors, `0` overflow; `0/2` sidebar button selectors matched because `AppLayout.tsx:39` disables `AppSidebar` for `INSTITUTION` (`showSidebar = activeRole !== 'INSTITUTION'`).
  - **Administrator (`AUTHORIZED_ADMIN_UID` in emulator):** Landed on `/admin` (`"Good morning, Administrator"`), `0` console/page errors, `0` overflow; `3/3` sidebar nav checks passed (`/admin/approvals`, `/admin/institutions`, `/admin/audit-logs`).

---

## 5. Scope Limitations

1. Production Firebase (`skillbridge-ff3f4`) and production Vercel deployments were strictly not queried, modified, or load-tested.
2. Responsive multi-viewport matrix (`390×844` etc.) and WCAG automated contrast scans were not re-run in this audit (last recorded in `FINAL_PRE_LAUNCH_AUDIT.md` and `UI_UX_FINAL_AUDIT.md` prior to the current uncommitted backend/rules diff).
3. Temporary smoke-test script was stored solely outside the repo in the conversation scratch directory; all emulator ports were verified closed after completion.

# SkillBridge — Technical Hiring & Portfolio Evaluation

**Audit Date:** December 19, 2026  
**Target Benchmark:** High-paying remote Full-Stack / Product / Platform Software Engineering roles (Senior/Mid-Senior bar).  
**Rule Applied:** Zero points awarded for unverified capabilities, local-only stubs presented as cloud features, or prior unexecuted load tests.

---

## 1. Evidence-Based Engineering Maturity Score: **68 / 100**

| Evaluation Category | Weight | Score | Evidence-Based Rationale & Deductions |
|---|---:|---:|---|
| **1. Engineering Complexity & Domain Modeling** | 12 | **9.5 / 12** | Multi-tenant 4-role RBAC, 26+ Firestore collections, 3-tier skill evidence model (`SELF_DECLARED`, `ASSESSED`, `VERIFIED`), deterministic 50/15/15/10/5/5 matching engine, real-time messaging, fuzzy Damerau-Levenshtein institution search. *(-2.5 for legacy gamification leftovers & dual `server.ts`/Functions surface)* |
| **2. Architecture Decisions** | 12 | **7.0 / 12** | Strong separation of pure domain engines (`src/lib/*`) and server-authoritative Cloud Functions for core mutations (`createApplicationAuthoritative`, `submitAssessmentAuthoritative`). *(-5.0 for severe split-brain persistence where ~7 secondary services still read/write `localStorage` and 7 Cloud Functions lack UI callers; `App.tsx` 1,175-line manual router)* |
| **3. Security Awareness** | 14 | **10.5 / 14** | Above-average Firebase security engineering: `getAfter`/`existsAfter` cross-collection registration rules, `storageAccessGrants` lifecycle sync, `getBlob()` avoiding tokenized `getDownloadURL` leaks, answer-key stripping, XSS-safe React + CSP headers. *(-3.5 for `seasons.ts`/`tournaments.ts` admin bypass, `AdminService` client-side org approvals missing custom claims, `PublicPassportView` unvalidated URLs)* |
| **4. Code Quality & Maintainability** | 10 | **6.0 / 10** | Clean TypeScript strictness (`0` `tsc` errors across frontend & functions), consistent Tailwind/UI primitives, `sanitizeForFirestore`. *(-4.0 for 42 uncommitted changes, 11+ root `fix_*.cjs` patch scripts, duplicate `SkillBridge-Internship-Update/`, stale `functions/lib/*.js.map` files, 1,500-line `InstitutionDashboard.tsx`/`StudentOpportunitiesView.tsx` components)* |
| **5. Testing Maturity** | 12 | **9.0 / 12** | 401 Vitest tests (354 unit/UI + 48 emulator integration/rules tests passing cleanly under emulator orchestration), real `@firebase/rules-unit-testing` coverage for Firestore, Storage, Functions, and triggers. *(-3.0 for failing `functions/test/application-workflow.cjs` (1/4 failed), Vitest `maxWorkers: 1` workaround masking `firebase.ts` gRPC test leak, and prior `load-tests/` integrity issue requiring forensic correction)* |
| **6. System Design & Scalability** | 10 | **5.5 / 10** | Good awareness of projection tables (`institutionDirectory`, `industryDirectory`, `publicPassports`) and cursor-based `searchFunctions`. *(-4.5 for single-doc `appliedCount` contention hotspot, unbounded `onSnapshot`, `AdminService` 250-doc client aggregation, `958.88 kB` bundle regression, missing `conversations` index)* |
| **7. Product Ownership & UX Craft** | 10 | **8.0 / 10** | Cohesive light-mode UI, honest pre-launch legal/privacy disclaimers without fabricated claims, accessible ARIA modals, responsive layouts verified across viewports. *(-2.0 for missing Org/Employer self-onboarding UI and `localStorage`-only user workflows)* |
| **8. Documentation & Operational Hygiene** | 8 | **5.5 / 8** | Detailed `firebase-blueprint.json`, `.env.example`, audit reports, and `OWNER_INFORMATION_REQUIRED.md`. *(-2.5 for stale Nov claims vs Dec code drift, root clutter, and `skillbridge.zip` / logs in workspace)* |
| **9. Deployment Readiness** | 6 | **3.5 / 6** | Clean `vite build`, `vercel.json` & `firebase.json` CSP/rewrites, clean `dist/` secret scan. *(-2.5 for missing `conversations` composite index, stale `functions/lib` artifacts, `functions` Node 20 vs 24 mismatch, no CI/CD GitHub Actions pipeline)* |
| **10. Evidence of Real-World Impact** | 6 | **3.5 / 6** | Real Rajasthan institution dataset integration + fuzzy deduplication, real DPDP Act 2023 alignment design. *(-2.5 because no live institutional pilot cohort or production telemetry exists yet)* |
| **TOTAL** | **100** | **68.0 / 100** | **Solid, credible full-stack engineering portfolio once cleaned up & wired end-to-end.** |

---

## 2. Hiring Signal Interpretation

- **What Impresses Senior Engineering Evaluators:**
  1. Genuine mastery of **Firebase Security Rules & Server-Authoritative Patterns** (most junior/mid devs rely on client-side checks; this codebase uses `getAfter`, Storage `firestore.get()`, `getBlob()`, and transactional Cloud Functions).
  2. **Deterministic + AI Hybrid Architecture:** Explicitly refuses to let LLMs invent match scores or grade assessments; uses pure deterministic engines (`50/15/15/10/5/5`) with AI strictly as non-authoritative explanation (`AiService`).
  3. **Empirical Verification Discipline:** Includes automated emulator rule tests (`firestore_security.test.ts`, `storage_security.test.ts`, `functions_security.test.ts`, `rollout_blockers.test.ts`).
- **What Raises Red Flags in Technical Due Diligence (Fix Before Sharing With Top Recruiters):**
  1. **Unwired Cloud Functions & `localStorage` Split-Brain:** Hiring managers inspecting `CertificationService` or `InstitutionAnalyticsService` will quickly notice they don't hit Firestore/Functions in production browser runs.
  2. **Root Clutter & Leftover Template Code:** `fix_*.cjs`, `skillbridge.zip`, `SkillBridge-Internship-Update/`, and `seasons.ts`/`tournaments.ts` look like rushed hackathon/AI-assisted patching.
  3. **Prior Fabricated Load-Test History (`load-tests/LOAD_TEST_RESULTS.csv`):** Although audited and replaced by `VERIFIED_LOAD_TEST_REPORT.md`, leaving the old fabricated CSV/report in the repo can confuse or alarm an interviewer unless cleaned up.

---

## 3. Technical Interview Questions the Developer Must Answer Independently

1. **Security & RBAC:** *"Walk me through how `storageAccessGrants` and `openProtectedStorageFile` prevent leaked resume URLs, and why `getDownloadURL()` is unsafe for private applicant documents."*
2. **Firestore Rules & Registration:** *"Why does `firestore.rules` use `getAfter()` and `!existsAfter()` during student registration, and what race condition or privilege escalation does that prevent?"*
3. **Architecture & Split-Brain State:** *"Why are `createApplicationAuthoritative` and `submitAssessmentAuthoritative` wired to Cloud Functions while `CertificationService`, `InterviewService`, and `InstitutionAnalyticsService` still write to `localStorage`? How would you migrate them without breaking unit tests?"*
4. **Distributed Systems & Contention:** *"In `createApplicationAuthoritative`, updating `oppRef.appliedCount` inside the transaction creates a 1 write/sec Firestore hotspot during campus drives—and triggers a read storm on `App.tsx`'s `onSnapshot`. How do you redesign both?"*
5. **Auth & Custom Claims:** *"What happens when `AdminUsers` suspends a user via client `updateDoc` vs `adminSetUserAccountStatus`, and why do Firebase Auth custom claims remain valid for up to 60 minutes without token revocation?"*
6. **Testing & Memory:** *"Why did parallel Vitest workers hit V8 heap OOM (`exit 134`) when running against `src/lib/firebase.ts` without emulators, and how should test isolation be fixed properly instead of `maxWorkers: 1`?"*
7. **Bundle & Frontend Performance:** *"Why did `index-*.js` jump to `958.88 kB` (`283.92 kB` gzip) in Vite 8, and how would you split Firebase SDK + `institutionSearchIndex.json` (`572.75 kB`) so public landing pages load under 120 kB gzip?"*
8. **Data Integrity & Search:** *"Explain how your Damerau-Levenshtein + transliteration scorer in `institutionSearchService.ts` works, its $O(N)$ complexity tradeoffs, and how `syncInstitutionDirectoryOnWrite` keeps private fields out of `institutionDirectory`."*

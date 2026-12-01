# SkillBridge Frontend Performance Report

**Audit Date:** November 26, 2026  
**Build Tool:** Vite `8.3.0` (`npm run build`)  
**Runtime Profiler:** Headless Chromium via Chrome DevTools Protocol (CDP) against `vite preview` (`http://127.0.0.1:4173/`)

> [!NOTE]
> Performance figures in this report measure **single-client frontend asset delivery, JS parsing, route code-splitting, and Core Web Vitals**. They do **not** represent concurrent multi-user backend capacity on production Cloud Firestore, Cloud Auth, or Cloud Functions.

---

## 1. Production Build Bundle Summary (Clean Production Build)

Executed cleanly after final code changes (`PublicPassportView.tsx` fix, WCAG contrast tokens, accessibility attributes, `VITE_USE_FIREBASE_EMULATORS` unset):
- **Command:** `npm run build` (`vite build`)
- **Modules Transformed:** `2,384` modules in `8.76s`
- **Pre-Redesign Initial Entry Baseline** *(recorded in [FRONTEND_LAUNCH_READINESS_REPORT.md](file:///c:/Users/jnsid/Downloads/skill/FRONTEND_LAUNCH_READINESS_REPORT.md#L53))* **:** `2,175.51 kB` initial JS (`545.48 kB` gzip) and `121.83 kB` CSS.

### 1.1 Exact Clean Production Chunk Output (`dist/`)

| Output File | Uncompressed Size | Gzip Size | Role / Loading Strategy |
|---|---:|---:|---|
| `dist/index.html` | `1.67 kB` | `0.63 kB` | Entry HTML document |
| `dist/assets/index-C8A1zCx5.css` | `88.40 kB` | `15.47 kB` | Global light-mode Tailwind CSS stylesheet (`-27.4%` vs `121.83 kB` baseline) |
| `dist/assets/index-H5ffn-j7.js` | `325.54 kB` | `95.81 kB` | Main shell / React Router bundle (**`-85.04%`** vs `2,175.51 kB` baseline) |
| `dist/assets/LandingPage-D2l5O5CI.js` | `16.72 kB` | `3.31 kB` | Lazy route: `/` |
| `dist/assets/LoginPage-Bf20sZc_.js` | `31.38 kB` | `7.23 kB` | Lazy route: `/login` |
| `dist/assets/RegisterPage-CLocSAiN.js` | `0.21 kB` | `0.17 kB` | Lazy route wrapper: `/register` |
| `dist/assets/PrivacyPolicyPage-BGHkNIcb.js` | `8.43 kB` | `2.78 kB` | Lazy route: `/privacy` |
| `dist/assets/TermsPage-BkQs6Jhs.js` | `5.33 kB` | `1.91 kB` | Lazy route: `/terms` |
| `dist/assets/ContactSupportPage-Dbuy9qgm.js` | `4.80 kB` | `1.61 kB` | Lazy route: `/contact` |
| `dist/assets/AboutPage-rLqxeVdv.js` | `4.17 kB` | `1.39 kB` | Lazy route: `/about` |
| `dist/assets/ForgotPasswordPage-CxLccSLN.js` | `3.78 kB` | `1.60 kB` | Lazy route: `/forgot-password` |
| `dist/assets/PublicPassportView-CPXgJrNj.js` | `18.99 kB` | `4.37 kB` | Lazy route: `/passport/:id` |
| `dist/assets/StudentDashboard-DXvZd4Vh.js` | `12.62 kB` | `3.55 kB` | Role-gated lazy portal: Student (`Overview`) |
| `dist/assets/StudentOpportunitiesView-BCX31uVh.js` | `47.29 kB` | `10.01 kB` | Role-gated lazy route: Opportunities |
| `dist/assets/StudentProfileView-BRiGN_M_.js` | `35.71 kB` | `8.72 kB` | Role-gated lazy route: Student Profile |
| `dist/assets/LearningDashboard-C_hKn9CB.js` | `35.45 kB` | `7.59 kB` | Role-gated lazy route: Learning |
| `dist/assets/IndustryDashboard-BPnnnrxX.js` | `24.89 kB` | `6.46 kB` | Role-gated lazy portal: Industry |
| `dist/assets/CandidateDossierModal-DRGsB1Z9.js` | `33.58 kB` | `6.81 kB` | Lazy modal chunk inside Industry review |
| `dist/assets/InstitutionDashboard-BTBjK8FC.js` | `50.40 kB` | `9.67 kB` | Role-gated lazy portal: Institution (`12` views) |
| `dist/assets/AdminPortal-xWkYHnUr.js` + `AdminDashboard-BfMt6y9I.js` | `34.61 kB` + `12.40 kB` | `7.93` + `3.65 kB` | Role-gated Admin shell + lazy Admin Overview (+ separate lazy admin tabs) |
| `dist/assets/BarChart-BLorcoQw.js` | `351.62 kB` | `102.15 kB` | Recharts library; deferred until chart screens mount |
| `dist/assets/institutionSearchIndex-DNEjpXs1.js` | `572.75 kB` | `90.13 kB` | Institution search dataset *(triggers Vite `>500 kB` advisory)* |
| `dist/assets/firebase-O6D2-7Zb.js` | `581.34 kB` | `171.95 kB` | Firebase Web SDK (`Auth`, `Firestore`, `Storage`, `Functions`) *(triggers Vite `>500 kB` advisory)* |

---

## 2. Live Chrome CDP Performance Measurements (`vite preview`)

Measured on live `vite preview` serving compiled `dist/` (`master-audit-report.json`):

### 2.1 Desktop (`1440×900`, Unthrottled Localhost `vite preview`)

| Route | FCP | LCP | CLS | TBT | Long Tasks | DOMContentLoaded | Load Event | JS Files | JS Transfer (Decoded) | CSS Transfer |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | `604 ms` | `1,068 ms` | `0` | `49 ms` | `2` | `540 ms` | `541 ms` | `10` | `278.63 kB` (`943.04 kB`) | `15.31 kB` |
| `/login` | `352 ms` | `776 ms` | `0` | `35 ms` | `2` | `293 ms` | `298 ms` | `14` | `283.38 kB` (`953.25 kB`) | `15.31 kB` |
| `/privacy` | `324 ms` | `736 ms` | `0` | `7 ms` | `1` | `264 ms` | `265 ms` | `9` | `277.62 kB` (`934.75 kB`) | `15.31 kB` |

### 2.2 Simulated Throttled Mobile (`390×844`, Slow 4G `~1.6 Mbps / 150 ms RTT`, `4×` CPU Slowdown)

| Route | FCP | LCP | CLS | TBT | Long Tasks | DOMContentLoaded | Load Event | JS Transfer |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | `2,580 ms` | `3,736 ms` | `0` | `940 ms` | `4` | `2,286 ms` | `2,287 ms` | `278.63 kB` |
| `/login` | `2,844 ms` | `4,032 ms` | `0` | `1,064 ms` | `4` | `2,531 ms` | `2,532 ms` | `283.38 kB` |

---

## 3. Code-Splitting & Deferred Chunk Verification

Network inspection on initial cold load of `/` confirmed only 10 JS modules loaded (`index`, `jsx-runtime`, `createLucideIcon`, `firebase`, `firestoreService`, `storageService`, `LandingPage`, `arrow-right`, `user-check`, `PublicFooter`):

- **`adminChunkDeferred`:** `true` (Admin portal & 11 admin tabs absent from initial load)
- **`studentChunkDeferred`:** `true` (Student portal absent from initial load)
- **`institutionChunkDeferred`:** `true` (Institution portal absent from initial load)
- **`industryChunkDeferred`:** `true` (Industry portal absent from initial load)
- **`chartChunkDeferred`:** `true` (`BarChart-*.js` `351.62 kB` / Recharts absent from initial load)

---

## 4. Key Performance Findings & Post-Audit Recommendations

1. **Desktop Core Web Vitals Pass Comfortably:** Zero layout shift (`CLS = 0`), fast paint (`LCP <= 1,068 ms` across `/`, `/login`, `/privacy`), and low main-thread blocking (`TBT 7–49 ms`).
2. **Throttled Mobile Bottleneck (`TBT 940–1,064 ms`, `LCP 3.7–4.0 s` under `4×` CPU + Slow 4G):**
   Even though route views and Recharts are deferred, root `AuthContext` eagerly imports `firebase-*.js` (`581.34 kB` minified / `171.95 kB` gzip; ~`943 kB` total decoded JS parsed on `/`). Under `4×` throttled mobile CPUs, parsing and initializing the Firebase SDK on public static routes causes main-thread long tasks (`4` long tasks).
3. **Recommended Post-Launch Optimizations (Low Risk):**
   - **Lazy-initialize Firebase Auth/Firestore on truly public routes (`/`, `/about`, `/privacy`, `/terms`, `/contact`)** or split `firebase/firestore` and `firebase/storage` dynamic imports out of the critical Auth session bootstrap path so initial JS transfer drops under `150 kB` gzip.
   - **Serve `institutionSearchIndex` as an on-demand static JSON fetch (`public/data/institutions.json`)** instead of a `572.75 kB` JS bundle chunk.

# SkillBridge — System Architecture Audit

**Audit Date:** December 19, 2026  
**Scope:** Frontend SPA, State Management, Service Layer, Cloud Functions, Express Server (`server.ts`), Firebase Infrastructure, Separation of Concerns, Single Points of Failure, Vendor Lock-In, and Maintainability.

---

## 1. Technology Stack & Verified Dependency Versions

| Layer | Technology | Version (`package.json` / Lock / Verified) | Purpose |
|---|---|---|---|
| **UI Framework** | React & React DOM | `^19.0.1` | Client-side SPA rendering |
| **Language** | TypeScript | `^7.0.2` (root), `^5.3.0` (`functions`) | Static typing (`noEmit` on root; `tsc` emit in `functions/lib`) |
| **Build & Bundler** | Vite + Rolldown | `^8.3.0` (installed `v8.4.1`) | Production chunking & dev HMR |
| **Styling** | Tailwind CSS + `@tailwindcss/vite` | `^4.3.3` | Utility-first light-mode enterprise UI |
| **Routing** | Custom History API (`window.history`) + `react-router-dom` | `^7.18.4` (installed, though `App.tsx` uses manual `pushState`/`popstate`) | SPA navigation |
| **Icons & Charts** | `lucide-react`, `recharts`, `motion` | `^0.546.0`, `^3.10.1`, `^12.23.24` | UI iconography, charts, transitions |
| **Backend BaaS** | Firebase Web SDK (`firebase`) | `^12.19.0` | Auth, Firestore, Cloud Storage, Callables, App Check |
| **Serverless** | `firebase-functions`, `firebase-admin` | `^5.0.0`, `^12.0.0` (`functions`); `^14.5.0` (root dev) | Authoritative business logic & triggers (Node 20 target) |
| **Optional Node Server** | Express + `@google/genai` | `^4.21.2`, `^2.4.0` | Legacy/local fallback server (`server.ts`); Vercel hosts static `dist/` |
| **Testing** | Vitest, Testing Library, `@firebase/rules-unit-testing`, `jsdom` | `^5.0.1` (`v5.1.2`), `^16.3.3`, `^5.0.2`, `^30.1.1` | Unit, integration, and emulator rule testing |
| **Hosting** | Vercel ([vercel.json](file:///c:/Users/jnsid/Downloads/skill/vercel.json)) / Firebase Hosting ([firebase.json](file:///c:/Users/jnsid/Downloads/skill/firebase.json)) | Static SPA + Rewrites + CSP Headers | Production CDN delivery |

---

## 2. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Browser Client (React 19 SPA - Vercel CDN)"]
        UI["Portal Views (Student / Industry / Institution / Admin / Public)"]
        AuthCtx["AuthContext (Firebase Auth + users/{uid} + Claims)"]
        Engines["Pure Deterministic Engines (matchingEngine, assessmentEngine, skillGapEngine, careerEngine)"]
        SvcCloud["Cloud-Wired Services (Application, Assessment, Recruitment, Matching, Conversation, Search, Passport, Admin)"]
        SvcLocal["Local-Only Services (Certification, Learning, Interview, Notification, Career, InstitutionAnalytics)"]
        LS["localStorage (SkillBridgeStorage)"]
    end

    subgraph Firebase["Google Firebase (skillbridge-ff3f4)"]
        FBAuth["Firebase Auth + Custom Claims"]
        AppCheck["App Check (reCAPTCHA v3, optional)"]
        FS["Cloud Firestore (26+ collections + security rules)"]
        GCS["Cloud Storage (resumes, certs, portfolio, attachments)"]
        subgraph CF["Cloud Functions (Node.js)"]
            CFAuth["Role & Admin Callables (setUserRoleClaim, adminApproveOrganizationAccount, etc.)"]
            CFCore["Core Domain Callables (createApplicationAuthoritative, submitAssessmentAuthoritative, publishPublicPassport, etc.)"]
            CFMsg["Messaging & Search Callables (startConversation, sendMessage, searchOpportunities, searchMentors)"]
            CFTrig["Firestore Triggers (syncInstitutionDirectoryOnWrite, syncIndustryDirectoryOnWrite, syncStorageAccessGrantOnApplicationWrite)"]
            CFGam["Legacy Gamification Callables (seasons.ts, tournaments.ts)"]
        end
    end

    UI --> AuthCtx
    UI --> Engines
    UI --> SvcCloud
    UI --> SvcLocal
    SvcLocal --> LS
    SvcCloud -->|Direct SDK / Rules| FS
    SvcCloud -->|getBlob / uploadBytes| GCS
    SvcCloud -->|httpsCallable| CF
    AuthCtx --> FBAuth
    AuthCtx -->|getDoc users/uid| FS
    CF --> FBAuth
    CF --> FS
    CF --> GCS
```

---

## 3. Authentication & Authorization Flow

```mermaid
sequenceDiagram
    actor User
    participant Browser as React SPA (AuthContext)
    participant FBAuth as Firebase Auth
    participant FS as Firestore (users/{uid})
    participant CF as Cloud Functions

    User->>Browser: Sign in (Email/Password or Google OAuth)
    Browser->>FBAuth: signInWithEmailAndPassword / signInWithPopup
    FBAuth-->>Browser: User + ID Token (with custom claims if provisioned)
    Browser->>FS: getDoc(users/{uid}) [with 6s timeout, 2 retries]
    alt User doc missing (new Google Sign-In or Registration)
        Browser->>FS: writeBatch(users/{uid}: STUDENT/APPROVED, students/{uid})
    end
    Browser->>Browser: Check AUTHORIZED_ADMIN_UID + claims (admin/platformAdmin/role==='ADMIN')
    Browser->>Browser: Resolve customRole (STUDENT | INDUSTRY | INSTITUTION | ADMIN | PENDING_* | SUSPENDED)
    Browser-->>User: Render role-gated portal via App.tsx & AdminAccessGuard
    Note over Browser,CF: Authoritative mutations call Cloud Functions which re-verify context.auth + users/{uid}
```

---

## 4. Database Entity Relationships

```mermaid
erDiagram
    USERS ||--o| STUDENTS : "uid"
    USERS ||--o| INDUSTRIES : "uid"
    USERS ||--o| INSTITUTIONS : "uid"
    INSTITUTIONS ||--o{ STUDENTS : "institutionId"
    INSTITUTIONS ||--o{ ASSESSMENTS : "institutionId"
    INSTITUTIONS ||--o{ FACULTY_COLLABORATIONS : "institutionId"
    INSTITUTIONS ||--o{ INSTITUTION_STAFF : "institutionId"
    INDUSTRIES ||--o{ OPPORTUNITIES : "industryId"
    INDUSTRIES ||--o{ RECRUITER_NOTES : "industryId"
    INDUSTRIES ||--o{ MENTORSHIP_REQUESTS : "industryId"
    INDUSTRIES ||--o{ FACULTY_COLLABORATIONS : "industryId"
    STUDENTS ||--o{ APPLICATIONS : "studentId"
    OPPORTUNITIES ||--o{ APPLICATIONS : "opportunityId"
    APPLICATIONS ||--o| PLACEMENTS : "applicationId"
    APPLICATIONS ||--o{ INTERVIEWS : "applicationId"
    STUDENTS ||--o{ ASSESSMENT_RESULTS : "studentId"
    ASSESSMENTS ||--o{ ASSESSMENT_RESULTS : "assessmentId"
    STUDENTS ||--o{ CERTIFICATIONS : "studentId"
    STUDENTS ||--o{ PROJECTS : "studentId"
    STUDENTS ||--o| PUBLIC_PASSPORTS : "passportId == studentId"
    STUDENTS ||--o{ STORAGE_ACCESS_GRANTS : "studentId_industryId"
    INDUSTRIES ||--o{ STORAGE_ACCESS_GRANTS : "studentId_industryId"
    CONVERSATIONS ||--o{ MESSAGES : "subcollection"
```

---

## 5. User-Role Interaction Matrix

```mermaid
flowchart LR
    S["Student"] -->|Self-register, take assessments, apply, publish passport| Core["Core Platform"]
    I["Industry Partner (Admin-approved)"] -->|Post opportunities, review dossiers, update status, schedule interviews, extend offers| Core
    IN["Institution (Admin-approved)"] -->|Verify affiliated student skills/certs, view cohort analytics, faculty collaborations| Core
    A["Platform Admin (Single UID)"] -->|Approve/reject orgs, suspend users, moderate opportunities, export CSV, view audit logs| Core
```

---

## 6. Architectural Evaluation

### 6.1 Separation of Concerns & Service Architecture
- **Strength:** Domain logic for matching (`matchingEngine.ts`), grading (`assessmentEngine.ts`), skill gaps (`skillGapEngine.ts`), career fit (`careerFitEngine.ts`), and status state machines (`applicationStatus.ts`, `placementStatus.ts`, `mentorshipStatus.ts`) is cleanly isolated in pure, side-effect-free modules under `src/lib/`.
- **Weakness — Split-Brain Persistence:** The codebase sits mid-migration between a `localStorage` prototype (`SkillBridgeStorage`) and Firebase Cloud Functions/Firestore:
  - **Cloud-backed workflows:** Auth, Student profiles, Opportunities, Applications (via `createApplicationAuthoritative`, `updateApplicationStatusAuthoritative`, `withdrawApplicationAuthoritative`), Assessments (via `getPublishedAssessmentsAuthoritative`, `submitAssessmentAuthoritative`), Public Passports (`publishPublicPassport`), Messaging (`conversationFunctions.ts`), and Search (`searchFunctions.ts`).
  - **Local-only workflows in browser runtime:** `InstitutionAnalyticsService`, `CertificationService`, `LearningService`, `InterviewService`, `NotificationService`, `CareerService`, `DevelopmentPlanService`, and `IntegrationService` read/write `SkillBridgeStorage` (`localStorage`) in browser runtime. Server functions `getInstitutionAnalytics`, `verifyStudentCredential`, `scheduleInterviewAuthoritative`, `adminApproveOrganizationAccount`, `adminSetUserAccountStatus`, `setUserRoleClaim`, and `syncUserRoleClaim` have **zero frontend production callers**.
- **Weakness — Monolithic Routing & State Hub (`App.tsx`):** `src/App.tsx` (1,175 lines) combines manual `window.history.pushState`/`popstate` URL parsing (despite `react-router-dom` being listed in `package.json`), top-level `onSnapshot` subscriptions, role-gating, and switch-based rendering for all portals.
- **Weakness — Dual Backend Surface (`server.ts` vs `functions/`):** `server.ts` retains Express endpoints (`/api/assessments`, `/api/passport/:studentId`, `/api/projects/:studentId`) backed by `SkillBridgeStorage` alongside Firebase Cloud Functions, creating ambiguity over deployment topology.

### 6.2 Error Handling & State Management
- **State Management:** React Context (`AuthContext`) + component-local `useState`/`useEffect` + `SkillBridgeStorage` cache. No query caching library (e.g., TanStack Query) is used, leading to repeated fetches on tab switches.
- **Error Handling:** `ErrorBoundary.tsx` wraps portal modules; `adminService.ts` and analytics views were recently hardened to propagate errors rather than silently returning zeros. However, `FirestoreDataService.saveStudent/saveOpportunity/saveApplication/savePlacement` silently swallow write errors via `console.warn` ([firestoreService.ts](file:///c:/Users/jnsid/Downloads/skill/src/lib/firestoreService.ts#L92-L202)), and `StudentProfileView.tsx` silently falls back to `URL.createObjectURL(file)` if Storage upload fails ([studentService.ts](file:///c:/Users/jnsid/Downloads/skill/src/services/studentService.ts#L422-L426)).

### 6.3 Single Points of Failure, Vendor Lock-In & Maintainability
- **Single Points of Failure:**
  1. **Single Hardcoded Admin UID (`vSqv8j3sima1LUvFSsaphAiwdKe2`):** Hardcoded across `src/constants/auth.ts`, `firestore.rules`, `storage.rules`, `functions/src/index.ts`, `server.ts`, and scripts. Loss or compromise of that single account locks out all platform governance.
  2. **2.6 MB Static Institution Index:** `institutionSearchIndex.json` (572.75 kB) and `rajasthanComprehensiveDirectory.json` (2.6 MB) are embedded in `src/data/`, requiring frontend rebuilds for directory updates.
- **Vendor Lock-In:** High coupling to Firebase Auth custom claims, Firestore security rule primitives (`getAfter`, `existsAfter`), Cloud Storage rules cross-service `firestore.get()`, and `firebase-functions` v1/v2 callable SDKs.
- **Maintainability Debt:** 42 uncommitted git status entries, 11+ root-level patch scripts (`fix_*.cjs`, `update_app.cjs`, `scratch_approve.mjs`), duplicate `SkillBridge-Internship-Update/` directory, and stale compiled gamification files in `functions/lib/`.

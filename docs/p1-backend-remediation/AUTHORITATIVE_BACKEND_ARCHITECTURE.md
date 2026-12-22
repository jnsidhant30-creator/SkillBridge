# Authoritative Backend Architecture (Before & After P1)

**Phase:** Phase 2 (P1)  
**Primary Objective:** Replace fragmented browser `localStorage` (`SkillBridgeStorage`) business persistence with server-enforced Cloud Functions and Firestore Security Rules, while isolating unit-test fixtures strictly from browser runtime.

---

## 1. Architectural Shift Summary

| Dimension | Before P1 (Legacy Client-Heavy) | After P1 (Server-Authoritative & Persistent) |
|---|---|---|
| **Domain Business State** | Stored locally per browser via `SkillBridgeStorage` (`sb_certifications`, `sb_interviews`, `sb_notifications`, `sb_placements`, `sb_learning_*`, `sb_career_*`, `sb_dev_plans`) | Persisted in Firestore (`certifications`, `interviews`, `recruiterNotes`, `notifications`, `learningResources`, `learningProgress`, `learningPlans`, `careerTargets`, `studentCareerTargets`, `placements`, `affiliationRequests`) |
| **Failure Behavior** | Silent `catch` fallback returning cached or empty `localStorage` state | Explicit errors propagated to caller/UI with retry controls; **zero** `localStorage` fallback in browser/emulator runtime (`src/lib/runtimeMode.ts`) |
| **Credential & Affiliation Trust** | Self-declared student fields or client writes could blur verified vs unverified state | Cloud Functions (`verifyStudentCredential`, `submitAffiliationRequestAuthoritative`, `reviewAffiliationRequestAuthoritative`) enforce role + coordinator matching + fail-closed `firestore.rules` |
| **Interview & Offer Mutations** | Synchronous browser arrays allowed duplicate schedules or unvalidated transitions | Server transactions enforce idempotency keys, timezone/URL sanitization, state machines (`APPLIED -> UNDER_REVIEW -> SHORTLISTED -> INTERVIEW -> SELECTED -> OFFERED -> ACCEPTED|DECLINED -> JOINED -> COMPLETED`), and hidden `recruiterNotes` isolation |
| **Test/Runtime Isolation** | `firebase.ts` connected to emulators whenever `MODE === 'test'`, causing parallel Vitest heap exhaustion | `isPureUnitTestMode` disables SDK initialization during pure unit tests; explicit emulator env vars isolate integration tests cleanly onto `demo-skillbridge` |

---

## 2. System Component Architecture

```mermaid
flowchart TB
  subgraph Client["React SPA (Vite + TypeScript)"]
    UI["Student / Industry / Institution / Admin Views"]
    Services["Domain Services (Certification, Interview, Placement, Notification, Learning, Career, Plan, Affiliation, Admin, InstitutionAnalytics)"]
    Guard["src/lib/runtimeMode.ts<br/>isUnitTestFixtureMode()"]
    Pref["Local Preferences Only<br/>(Collapsed sidebar state, unit fixtures when NODE_ENV=test & no emulator)"]
  end

  subgraph Firebase["Firebase Authoritative Backend"]
    Auth["Firebase Auth + Custom Claims<br/>(role, institutionId, industryId, admin)"]
    Rules["Firestore & Storage Security Rules<br/>(Fail-Closed RBAC, Tenant Scope, Schema Validation)"]
    DB[("Cloud Firestore<br/>Authoritative Collections")]
    CF["Cloud Functions v1 Callables & Triggers<br/>(functions/src/index.ts)"]
  end

  UI --> Services
  Services --> Guard
  Guard -->|"NODE_ENV=test & no emulator & !currentUser"| Pref
  Guard -->|"Browser / Live Emulator Runtime"| Auth
  Services -->|"Direct Scoped Reads & Owner Writes"| Rules
  Services -->|"Privileged & Cross-Entity State Transitions"| CF
  Rules --> DB
  CF --> Auth
  CF --> DB
```

---

## 3. Runtime Mode & Zero-Fallback Contract

[`src/lib/runtimeMode.ts`](file:///C:/Users/jnsid/Downloads/skill/src/lib/runtimeMode.ts) defines `isUnitTestFixtureMode()`:
- Returns `true` **only** when running inside Vitest (`NODE_ENV === 'test'` / `MODE === 'test'`) **without** emulator host variables (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, `VITE_USE_FIREBASE_EMULATORS`) and **without** an authenticated Firebase user (`!auth?.currentUser`).
- In production/preview/emulator browser execution, `isUnitTestFixtureMode()` always evaluates to `false`.
- Any unauthenticated mutation call in browser/emulator runtime throws immediately (`Authentication required` / `Authentication mismatch`) rather than masking backend or rule rejections in `localStorage`.

---

## 4. End-to-End Privileged Mutation Flow (Affiliation -> Credential -> Placement)

```mermaid
sequenceDiagram
  autonumber
  participant S as Student Client
  participant CF as Cloud Functions (Admin SDK)
  participant FS as Firestore + Security Rules
  participant C as Institution Coordinator
  participant E as Employer Client

  S->>CF: submitAffiliationRequestAuthoritative(instId)
  CF->>FS: Validate institutions/{instId} + set affiliationRequests (PENDING)<br/>& students/{uid}.institutionAffiliationStatus = PENDING_VERIFICATION
  C->>CF: reviewAffiliationRequestAuthoritative(stuUid, VERIFIED)
  CF->>FS: Set students/{uid}.institutionId & VERIFIED + auditLogs + notification
  C->>CF: verifyStudentCredential(stuUid, certId, VERIFIED|REVOKED)
  CF->>FS: Update certifications/{id} + sync publicPassports/{stuUid}
  E->>CF: createPlacementOfferAuthoritative(appId)
  CF->>FS: Assert app.status == SELECTED -> create placements/{appId} (OFFERED)
  S->>CF: respondToPlacementOfferAuthoritative(plcId, ACCEPTED)
  CF->>FS: Transition OFFERED -> ACCEPTED + notify employer
```

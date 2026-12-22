# SkillBridge — Legacy Express API Containment (`SEC-HIGH-03`)

**Date:** December 20, 2026  
**Finding:** `SEC-HIGH-03` — Unauthenticated legacy `SkillBridgeStorage`-backed Express routes in `server.ts`.  
**Status:** **REMEDIATED (Locally Contained)**

---

## Consumer & Reachability Analysis

Before modifying `server.ts`, the repository (`src/`, `scripts/`, `load-tests/`) was searched for references to:
- `/api/assessments`
- `/api/passport`
- `/api/projects`
- `/api/ai/`

**Result:** **0 active frontend, script, or load-test consumers** depend on those Express routes. Authoritative workflows use Firebase Cloud Functions (`getPublishedAssessmentsAuthoritative`, `submitAssessmentAuthoritative`, `publishPublicPassport`) and authenticated Firestore security rules.

---

## Changes Implemented in `server.ts`

Replaced the 6 legacy `SkillBridgeStorage`-backed route handlers (`server.ts:213-230`) with a single `legacyApiGone` handler returning **HTTP `410 Gone`**:

```ts
const legacyApiGone = (_req: Request, res: Response) => {
  return res.status(410).json({
    success: false,
    error: 'Legacy Express endpoint disabled. Use Firebase Cloud Functions and authenticated Firestore access.',
  });
};
```

| Endpoint | Previous Behavior | New Behavior |
|---|---|---|
| `GET /api/assessments` | Unauthenticated legacy read | `410 Gone` JSON error |
| `GET /api/assessments/:id` | Unauthenticated legacy read | `410 Gone` JSON error |
| `POST /api/assessments/submit` | Unauthenticated legacy write | `410 Gone` JSON error |
| `GET /api/passport/:studentId` | Unauthenticated legacy read | `410 Gone` JSON error |
| `POST /api/passport/publish` | Unauthenticated legacy write | `410 Gone` JSON error |
| `GET /api/projects/:studentId` | Unauthenticated legacy read | `410 Gone` JSON error |

---

## Retained Endpoints (Unchanged in P0)

| Endpoint | Protection / Purpose |
|---|---|
| `GET /api/health` | Basic liveness/status probe (`status`, `timestamp`, `uptimeSeconds`, `aiConfigured`, `environment`) |
| `GET /api/metrics` | Protected by `requireVerifiedAdmin` middleware |
| `GET /api/integration/export-schema` | Static schema metadata contract (no user/student records) |
| `POST /api/ai/*` (4 routes) | Already return `501 Not Implemented` directing callers to Cloud Functions (`matchExplanation`, `skillGapGuidance`, `generateJobDescription`, `candidateSummary`) |

---

## Scope Boundary & Deferred Work

- Full architectural retirement or removal of `server.ts` and `SkillBridgeStorage` is **deferred to P2** (not authorized under P0).
- Confirm during deployment review that no hosting rewrite rules (e.g., `vercel.json`) or reverse proxies expose `server.ts` as an alternative backend in production.
- No second authoritative backend was introduced.

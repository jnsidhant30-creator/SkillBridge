# Scalability and Cost Analysis (Stage 10)

**Files Audited & Updated:** [`src/lib/firestoreService.ts`](file:///C:/Users/jnsid/Downloads/skill/src/lib/firestoreService.ts), [`src/services/adminService.ts`](file:///C:/Users/jnsid/Downloads/skill/src/services/adminService.ts), [`functions/src/index.ts`](file:///C:/Users/jnsid/Downloads/skill/functions/src/index.ts).

---

## 1. Query, Listener, and Transaction Investigation

### A. `AdminService.getOverviewStats()` Optimization
- **Before P1:** Executed 6 parallel `getDocs(query(..., limit(500)))` calls across `students`, `institutions`, `industries`, `opportunities`, `applications`, and `users`, downloading up to `3,000` full JSON documents per Admin Overview load while silently truncating platform totals at `500` records.
- **After P1:** Uses Firestore server-side aggregation (`getCountFromServer()`) across total collections and status filters (`approvalStatus == 'APPROVED'`, `approvalStatus == 'PENDING'`, `status in ['OPEN', 'PUBLISHED']`) when supported by the runtime SDK (retaining a clean mock-safe fallback only if unit test mocks omit `getCountFromServer`).
- **Impact:** Accurate unbounded platform counts without silent `500`-doc truncation, reducing Admin dashboard read units from up to `3,000` document reads per refresh to ~`10` aggregation index reads (~`1` billed read per 1,000 index entries).

### B. Client Real-Time Listeners (`src/lib/firestoreService.ts` & `src/App.tsx`)
- **Before P1:** `subscribeToApplications()`, `subscribeToOpportunities()`, and `subscribeToPublishedOpportunities()` opened unbounded `onSnapshot` collection queries across the signed-in session.
- **After P1:** Enforced explicit `limit(cap)` (`default = 100`, capped at `250`) on all three `onSnapshot` listeners alongside role-scoped filters (`studentId == uid`, `industryId == uid`, or `status == 'PUBLISHED'`), with cleanup handlers verified in `src/App.tsx`.
- **Institution Analytics (`getInstitutionAnalytics`):** Queries bounded by `limit(1000)` on cohort `students` (filtered strictly by `institutionId` + `institutionAffiliationStatus == 'VERIFIED'`), `limit(500)` on `opportunities`, `in` chunked (`30`-ID slices) lookups on `applications`, `certifications`, `placements`, `learningProgress`, `studentCareerTargets`, and explicit `dataAvailability.studentsTruncated` / `opportunitiesTruncated` flags so truncated cohorts are disclosed rather than presented as exact totals.

### C. `appliedCount` Transaction Contention Assessment
- Inside `createApplicationAuthoritative` (`functions/src/index.ts`), `transaction.update(oppRef, { appliedCount: FieldValue.increment(1), updatedAt: nowIso })` updates the parent opportunity document atomically alongside creating `applications/{studentId_opportunityId}` and `storageAccessGrants/{studentId_industryId}`.
- **Engineering Assessment (No Synthetic 1-Write/Sec Myth):** Firestore does not impose a rigid 1 write/sec limit across all workloads; optimistic transactions with small contention rates automatically retry up to 5 times cleanly, and `functions/test/application-workflow.cjs` plus single-student/small-burst E2E tests verify `appliedCount` atomicity cleanly.
- **Real Bottleneck & Future Threshold:** Only under simultaneous flash-burst submissions to a single flagship posting (e.g., >50 concurrent applicants in the exact same second at an IIT mega-drive) or `onSnapshot` listener amplification across hundreds of connected browsers watching `status == 'PUBLISHED'` opportunities will shared-doc increments cause retries and listener fan-out.
- **Deferred Decision (Evidence-Driven):** Because `createApplicationAuthoritative` preserves strong transaction atomicity and P1 prioritizes zero regressions on `application-workflow.cjs` and moderate institutional pilot load, distributed counters (`appliedCountShards`) are **not** prematurely introduced in P1. If load testing against >25 concurrent applicants/sec on one posting shows transaction contention in P2, decoupling `appliedCount` to a post-commit `FieldValue.increment(1)` or 10-shard subcollection is isolated to `createApplicationAuthoritative`.

---

## 2. Transparent Cost Assumptions (Campus Pilot Modeling)

*Note: Emulator response timings do not model production Firestore billing, cold starts, or multi-region network latency. The estimates below use clearly stated synthetic workload assumptions and standard Firebase Spark/Blaze pricing tiers as illustrative capacity models.*

### Assumed Controlled Pilot Workload (1 Institution, 30 Days)
- **Active Users:** `500` verified students, `5` institution coordinators, `25` approved employer recruiters, `1` admin.
- **Activity Assumptions (per 30 days):**
  - `2,000` opportunity browsing sessions (`~100` published docs via bounded listener cache -> ~`200K` cached/re-sync reads if reconnects occur; significantly lower when tab stays open).
  - `1,500` applications submitted (`1,500` Callable executions + `3` writes each = `4,500` writes).
  - `400` interviews & offers (`~1,600` writes + notifications).
  - `300` coordinator analytics & verification views (`getInstitutionAnalytics` reading <=`500` cohort docs per view -> ~`150K`–`250K` reads/month without server caching).
- **Plan Feasibility:**
  - **Firebase Spark (Free Tier):** Insufficient for production Cloud Functions (`functions/src/index.ts` requires **Blaze** plan for Cloud Build / Artifact Registry and outbound/triggers, even inside small pilots).
  - **Firebase Blaze (Pay-as-you-go):** A 500-student single-institution pilot stays well below the Blaze monthly free-tier allowances (`50K` reads/day = `1.5M`/mo, `20K` writes/day = `600K`/mo, `2M` Cloud Function invocations/mo), projecting near-zero to minimal single-digit USD monthly database/functions cost assuming caching/query bounds remain enforced. Multi-institution scale (`10,000+` students) should add server-side analytics memoization (P2) before unrestricted analytics refreshes.

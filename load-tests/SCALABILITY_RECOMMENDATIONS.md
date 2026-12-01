# SkillBridge Scalability Architecture & Recommendations

**Engineering Roadmap for High Concurrency (1,000 → 5,000 → 10,000 Concurrent Users)**  
**Author:** Senior Performance Engineer & Cloud Architect  
**Platform Stack:** React + Vite + TypeScript | Cloud Firestore | Firebase Auth | Cloud Functions | Vercel Edge  

---

## 1. Concurrency Milestone Blueprints

### Milestone 1: 1,000 Concurrent Users (Immediate Goal)
At 1,000 concurrent active users, standard university peak traffic (e.g., career fair start) generates ~200–350 requests/second.

#### Required Changes:
1. **Switch Firebase Plan to Blaze (Pay-as-You-Go):**
   - Eliminates the 100 simultaneous connection cap and 50k reads/day limit.
   - Configure billing budget alerts at $25, $50, and $100 thresholds.
2. **Implement Server-Side Aggregation in `AdminService`:**
   - Replace `getDocs(collection(db, 'students'))` with `getCountFromServer(collection(db, 'students'))`.
   - **Result:** Instead of consuming 10,000 billable document reads per admin page visit, Firestore charges for **1 read per count operation** (99.99% cost and latency reduction).
3. **Cursor-Based Server-Side Pagination in Tables:**
   - Impose mandatory `limit(25)` and `startAfter(lastVisibleDoc)` across `AdminDataTable.tsx`, `DiscoverView.tsx`, and `StudentOpportunitiesView.tsx`.
4. **Vite Dynamic Code Splitting:**
   - Refactor `App.tsx` routes with `React.lazy()` and `React.Suspense` for all heavy sub-dashboards:
     - `AdminPortal`
     - `InstitutionDashboard`
     - `CandidateComparisonMatrix`
     - `StudentAnalyticsView`
   - Reduces initial bundle download from 2.4 MB to < 180 KB.

---

### Milestone 2: 5,000 Concurrent Users (Multi-College State Deployment)
At 5,000 concurrent users (e.g., Rajasthan-wide centralized placement drive), the platform processes ~1,200–1,800 requests/second.

#### Required Changes:
1. **Replace Indiscriminate `onSnapshot` Listeners with SWR / TanStack Query:**
   - Disable global collection listeners in `App.tsx`.
   - Fetch opportunities with a 60-second client-side cache and conditional refresh (`revalidateOnFocus: false`).
   - Limits Firestore read amplification from $O(N)$ active users to fixed periodic interval queries.
2. **Sharded Counters for Opportunity Applications:**
   - Implement a 10-shard subcollection (`opportunities/{oppId}/shards/{shardId}`) for tracking `appliedCount`.
   - Distributes write load randomly across shards, enabling up to 10–20 writes/second per opportunity without document write contention collisions.
3. **Index Optimization & Composite Query Governance:**
   - Audit `firestore.indexes.json` to ensure every filtered search (e.g., `status == 'PUBLISHED'` + `type == 'INTERNSHIP'` + `createdAt DESC`) is satisfied by an exact composite index.
   - Eliminates scan fallback overhead and keeps query latency under 120 ms.
4. **Cloud Functions Autoscaling Tuning:**
   - Set `minInstances: 3` and `maxInstances: 100` on critical functions (`setUserRoleClaim`, `createApplication`) to eliminate cold start spikes (which currently add 2,500–4,000 ms to latency during bursts).

---

### Milestone 3: 10,000 Concurrent Users (National Scale)
At 10,000 concurrent users, peak load reaches 3,000–5,000 requests/second.

#### Required Changes:
1. **Edge Caching for Read-Heavy Static & Public Assets:**
   - Public student skill passports (`/passport/:studentId`) and public company directory entries should be cached at Vercel Edge / Cloudflare CDN using `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`.
   - 90% of public profile views will be served directly from CDN edge memory in < 25 ms, bypassing Cloud Firestore entirely.
2. **Decoupled Write Ingestion via Google Cloud Pub/Sub & Cloud Tasks:**
   - Ingest high-volume student application submissions via Cloud Functions HTTP trigger directly into a Cloud Tasks queue.
   - Workers dequeue and persist submissions at a controlled, throttled rate into Firestore, preventing database saturation and quota thrashing.
3. **Database Read Replicas & BigQuery Offloading for Analytics:**
   - The heavy statistical calculations currently performed in `InstitutionAnalyticsService` should be moved off operational Firestore.
   - Stream Firestore data via Firebase Extension (`Export Collections to BigQuery`) and query pre-computed rollups in BigQuery or cache daily aggregated JSON summaries in Firebase Storage (`gs://skillbridge-analytics/daily-rollups.json`).

---

## 2. Code Refactoring Reference Implementations

### A. Replacing Full Collection Scans with `getCountFromServer`
```typescript
// BEFORE (src/services/adminService.ts) - Reads every single document:
const studentsSnap = await getDocs(collection(db, 'students'));
const totalStudents = studentsSnap.size; // 10,000 reads!

// AFTER (Optimized) - Reads 0 documents, charges 1 read metadata:
import { getCountFromServer } from 'firebase/firestore';

const countSnap = await getCountFromServer(collection(db, 'students'));
const totalStudents = countSnap.data().count; // 1 aggregation read!
```

### B. Implementing Server-Side Pagination
```typescript
// src/services/opportunityService.ts
import { query, collection, where, orderBy, limit, startAfter, getDocs } from 'firebase/firestore';

export async function fetchOpportunitiesPaginated(pageSize = 20, lastVisibleDoc = null) {
  let q = query(
    collection(db, 'opportunities'),
    where('status', '==', 'PUBLISHED'),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );

  if (lastVisibleDoc) {
    q = query(q, startAfter(lastVisibleDoc));
  }

  const snap = await getDocs(q);
  const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const nextCursor = snap.docs[snap.docs.length - 1] || null;

  return { docs, nextCursor };
}
```

### C. Route-Based Lazy Loading in `App.tsx`
```typescript
// src/App.tsx
import React, { Suspense, lazy } from 'react';

const AdminPortal = lazy(() => import('./pages/admin/AdminPortal').then(m => ({ default: m.AdminPortal })));
const InstitutionDashboard = lazy(() => import('./components/institution/InstitutionDashboard').then(m => ({ default: m.InstitutionDashboard })));
const CandidateComparisonMatrix = lazy(() => import('./components/industry/CandidateComparisonMatrix').then(m => ({ default: m.CandidateComparisonMatrix })));

// In JSX:
<Suspense fallback={<div className="flex items-center justify-center p-12"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>}>
  {activeTab === 'admin-portal' && <AdminPortal />}
  {activeTab === 'inst-dashboard' && <InstitutionDashboard />}
</Suspense>
```

---

## 3. Cost Projection by Concurrency Tier

| Concurrency Tier | Est. Daily Active Users | Monthly Firestore Reads | Monthly Firestore Writes | Estimated Monthly Cloud Cost |
| :--- | :--- | :--- | :--- | :--- |
| **Current (Spark)** | < 100 DAU | < 1.5M | < 600K | **$0.00** (Free Tier) |
| **1,000 VUs** | ~15,000 DAU | ~12,000,000 | ~1,200,000 | **$12 – $25 / month** |
| **5,000 VUs** | ~75,000 DAU | ~65,000,000 | ~6,500,000 | **$55 – $90 / month** |
| **10,000 VUs** | ~180,000 DAU | ~180,000,000 | ~18,000,000 | **$140 – $220 / month** |

*(Projections assume implementation of `getCountFromServer` and server-side pagination recommendations).*

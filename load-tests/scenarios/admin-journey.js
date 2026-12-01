/**
 * Admin Journey Scenario
 * ======================
 * Simulates the admin dashboard experience:
 *   1. Sign in
 *   2. Load admin dashboard (multi-collection stats — 6 parallel reads in real app)
 *   3. Browse users
 *   4. Browse institutions
 *   5. Browse industries
 *   6. Browse opportunities (all statuses)
 *   7. Search and filter records
 *   8. Browse audit logs
 *
 * NOTE: Admin access is enforced by both Firestore rules (isPlatformAdmin())
 * AND the authorized UID check (vSqv8j3sima1LUvFSsaphAiwdKe2).
 * Without a real admin token, all Firestore reads will return 403 — this is EXPECTED
 * and correct behavior. This scenario measures auth overhead and permission error rates.
 */

import { sleep, check, group } from 'k6';
import {
  AUTH_SIGN_IN_URL, FIRESTORE_BASE, COLLECTIONS,
  ADMIN_EMAIL, ADMIN_PASSWORD, THRESHOLDS,
  THINK_TIME_SHORT, THINK_TIME_MEDIUM, THINK_TIME_LONG, BASE_URL,
} from '../config.js';
import {
  firebaseSignIn, listCollection, runQuery,
  fetchHomePage, thinkTime,
} from '../helpers.js';

export const options = {
  thresholds: {
    // Admin scenarios: slightly more lenient thresholds due to multi-collection reads
    http_req_duration: ['p(95)<3000', 'p(99)<6000'],
    http_req_failed:   ['rate<0.05'], // 5% — accounts for auth rejections on non-admin accounts
  },
  scenarios: {
    admin_journey: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 5 },   // admin dashboard — fewer concurrent admins
        { duration: '1m',  target: 5 },
        { duration: '15s', target: 0 },
      ],
    },
  },
};

export default function adminJourney() {
  let idToken = null;

  group('1_home_page', () => {
    fetchHomePage(BASE_URL);
    thinkTime(THINK_TIME_SHORT);
  });

  group('2_sign_in', () => {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      console.warn('[Admin] No admin credentials — skipping auth.');
      return;
    }
    idToken = firebaseSignIn(AUTH_SIGN_IN_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
    thinkTime(THINK_TIME_SHORT);
  });

  if (!idToken) return;

  // ── Step 3: Admin overview stats (mirrors Promise.allSettled in AdminService) ──
  // The real app fires 6 getDocs concurrently — simulate the same load pattern
  group('3_admin_overview_stats', () => {
    // These reads all require isPlatformAdmin() in Firestore rules
    listCollection(FIRESTORE_BASE, COLLECTIONS.students,      idToken, { tagName: 'admin_stats_students',      pageSize: 1 });
    listCollection(FIRESTORE_BASE, COLLECTIONS.institutions,  idToken, { tagName: 'admin_stats_institutions',  pageSize: 1 });
    listCollection(FIRESTORE_BASE, COLLECTIONS.industries,    idToken, { tagName: 'admin_stats_industries',    pageSize: 1 });
    listCollection(FIRESTORE_BASE, COLLECTIONS.opportunities, idToken, { tagName: 'admin_stats_opportunities', pageSize: 1 });
    listCollection(FIRESTORE_BASE, COLLECTIONS.applications,  idToken, { tagName: 'admin_stats_applications',  pageSize: 1 });
    listCollection(FIRESTORE_BASE, COLLECTIONS.users,         idToken, { tagName: 'admin_stats_users',         pageSize: 1 });
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 4: Browse users ──────────────────────────────────────────────────
  group('4_browse_users', () => {
    listCollection(FIRESTORE_BASE, COLLECTIONS.users, idToken, {
      tagName: 'admin_browse_users', pageSize: 25,
    });
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 5: Browse institutions ───────────────────────────────────────────
  group('5_browse_institutions', () => {
    listCollection(FIRESTORE_BASE, COLLECTIONS.institutions, idToken, {
      tagName: 'admin_browse_institutions', pageSize: 25,
    });
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 6: Browse industries ─────────────────────────────────────────────
  group('6_browse_industries', () => {
    listCollection(FIRESTORE_BASE, COLLECTIONS.industries, idToken, {
      tagName: 'admin_browse_industries', pageSize: 25,
    });
    thinkTime(THINK_TIME_SHORT);
  });

  // ── Step 7: Search for pending approvals ──────────────────────────────────
  group('7_pending_approvals', () => {
    const instQuery = {
      from: [{ collectionId: COLLECTIONS.institutions }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'approvalStatus' },
          op: 'EQUAL',
          value: { stringValue: 'PENDING' },
        },
      },
      limit: 10,
    };
    runQuery(FIRESTORE_BASE, '', instQuery, idToken, 'admin_pending_institutions');
    thinkTime(THINK_TIME_SHORT);
  });

  // ── Step 8: Audit logs ────────────────────────────────────────────────────
  group('8_audit_logs', () => {
    listCollection(FIRESTORE_BASE, 'auditLogs', idToken, {
      tagName: 'admin_audit_logs', pageSize: 25,
    });
    thinkTime(THINK_TIME_MEDIUM);
  });

  thinkTime(THINK_TIME_LONG);
}


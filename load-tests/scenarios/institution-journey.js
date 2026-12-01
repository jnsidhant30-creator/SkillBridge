/**
 * Institution Journey Scenario
 * ============================
 * Simulates a realistic institution admin session:
 *   1. Sign in
 *   2. Load institution dashboard
 *   3. View analytics (multi-collection aggregation via app logic — simulated here as collection reads)
 *   4. Browse affiliated students
 *   5. Search students by skill gap
 *   6. View skill gaps (read students + opportunities)
 *   7. View industry demand data (read opportunities)
 *   8. View supply vs demand (combined read)
 */

import { sleep, check, group } from 'k6';
import {
  AUTH_SIGN_IN_URL, FIRESTORE_BASE, COLLECTIONS,
  INST_EMAIL, INST_PASSWORD, THRESHOLDS,
  THINK_TIME_SHORT, THINK_TIME_MEDIUM, THINK_TIME_LONG, BASE_URL,
} from '../config.js';
import {
  firebaseSignIn, listCollection, runQuery,
  fetchHomePage, thinkTime,
} from '../helpers.js';

export const options = {
  thresholds: THRESHOLDS,
  scenarios: {
    institution_journey: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 10 },
        { duration: '1m',  target: 10 },
        { duration: '15s', target: 0 },
      ],
    },
  },
};

export default function institutionJourney() {
  let idToken = null;

  group('1_home_page', () => {
    fetchHomePage(BASE_URL);
    thinkTime(THINK_TIME_SHORT);
  });

  group('2_sign_in', () => {
    if (!INST_EMAIL || !INST_PASSWORD) {
      console.warn('[Institution] No credentials — skipping auth.');
      return;
    }
    idToken = firebaseSignIn(AUTH_SIGN_IN_URL, INST_EMAIL, INST_PASSWORD);
    thinkTime(THINK_TIME_SHORT);
  });

  if (!idToken) return;

  const myInstId = __ENV.INST_UID || 'test-institution-uid';

  // ── Step 3: Load analytics (read students + applications + placements) ────
  group('3_analytics', () => {
    // Institution analytics reads: students, applications, placements, opportunities
    // These are expensive multi-collection reads in the real app
    const studentQuery = {
      from: [{ collectionId: COLLECTIONS.students }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'institutionId' },
          op: 'EQUAL',
          value: { stringValue: myInstId },
        },
      },
      limit: 50,
    };
    runQuery(FIRESTORE_BASE, '', studentQuery, idToken, 'analytics_students');
    thinkTime(THINK_TIME_SHORT);

    listCollection(FIRESTORE_BASE, COLLECTIONS.placements, idToken, {
      tagName: 'analytics_placements', pageSize: 50,
    });
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 4: Browse affiliated students ───────────────────────────────────
  group('4_browse_students', () => {
    const query = {
      from: [{ collectionId: COLLECTIONS.students }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'institutionId' },
          op: 'EQUAL',
          value: { stringValue: myInstId },
        },
      },
      limit: 20,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'browse_students');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 5: Industry demand (published opportunities) ────────────────────
  group('5_industry_demand', () => {
    const query = {
      from: [{ collectionId: COLLECTIONS.opportunities }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'PUBLISHED' },
        },
      },
      limit: 50,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'industry_demand_opportunities');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 6: Supply vs Demand view ────────────────────────────────────────
  group('6_supply_demand', () => {
    // Combined read: students (supply) + opportunities (demand)
    const instStudentQuery = {
      from: [{ collectionId: COLLECTIONS.students }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'institutionId' },
          op: 'EQUAL',
          value: { stringValue: myInstId },
        },
      },
      limit: 50,
    };
    runQuery(FIRESTORE_BASE, '', instStudentQuery, idToken, 'supply_students');
    thinkTime(THINK_TIME_SHORT);

    const publishedOppQuery = {
      from: [{ collectionId: COLLECTIONS.opportunities }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'PUBLISHED' },
        },
      },
      limit: 50,
    };
    runQuery(FIRESTORE_BASE, '', publishedOppQuery, idToken, 'demand_opportunities');
    thinkTime(THINK_TIME_MEDIUM);
  });

  thinkTime(THINK_TIME_LONG);
}


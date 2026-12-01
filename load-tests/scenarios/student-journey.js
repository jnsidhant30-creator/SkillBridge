/**
 * Student Journey Scenario
 * ========================
 * Simulates a realistic student user session:
 *   1. Sign in
 *   2. Load dashboard (opportunities subscription)
 *   3. Browse skill profile
 *   4. List published opportunities
 *   5. Query and filter opportunities
 *   6. View a specific opportunity
 *   7. Submit a test application (READ-ONLY by default — set ALLOW_WRITES=true to enable)
 *   8. View application status
 *
 * IMPORTANT:
 *   - Set ALLOW_WRITES=false (default) for safe read-only testing.
 *   - Only enable writes on a dedicated Firebase TEST project, never production.
 *   - Credentials must be injected via k6 environment variables, never hardcoded.
 */

import { sleep, check, group } from 'k6';
import {
  AUTH_SIGN_IN_URL, FIRESTORE_BASE, COLLECTIONS,
  STUDENT_EMAIL, STUDENT_PASSWORD, THRESHOLDS,
  THINK_TIME_SHORT, THINK_TIME_MEDIUM, THINK_TIME_LONG, BASE_URL,
} from '../config.js';
import {
  firebaseSignIn, listCollection, getDocument, runQuery,
  fetchHomePage, thinkTime, firestoreWriteDuration, firestoreErrors,
} from '../helpers.js';
import http from 'k6/http';
import { Counter } from 'k6/metrics';

const applicationsSubmitted = new Counter('test_applications_submitted');
const ALLOW_WRITES = __ENV.ALLOW_WRITES === 'true';
const TEST_OPPORTUNITY_ID = __ENV.TEST_OPPORTUNITY_ID || '';

export const options = {
  thresholds: THRESHOLDS,
  scenarios: {
    student_journey: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 10 },   // ramp up
        { duration: '1m',  target: 10 },   // steady state
        { duration: '15s', target: 0 },    // ramp down
      ],
    },
  },
};

export default function studentJourney() {
  let idToken = null;

  // ── Step 1: Load landing page (unauthenticated) ──────────────────────────
  group('1_home_page', () => {
    fetchHomePage(BASE_URL);
    thinkTime(THINK_TIME_SHORT);
  });

  // ── Step 2: Sign In ──────────────────────────────────────────────────────
  group('2_sign_in', () => {
    if (!STUDENT_EMAIL || !STUDENT_PASSWORD) {
      console.warn('[Student] No credentials set — skipping auth. Set STUDENT_EMAIL and STUDENT_PASSWORD.');
      return;
    }
    idToken = firebaseSignIn(AUTH_SIGN_IN_URL, STUDENT_EMAIL, STUDENT_PASSWORD);
    thinkTime(THINK_TIME_SHORT);
  });

  if (!idToken) {
    // If auth failed (or no credentials), still test public endpoints
    group('public_opportunities_read', () => {
      // Public read: list published opportunities (Firestore rules allow authenticated reads)
      // Without a token this would return 401 — expected; just measure the error rate
      listCollection(FIRESTORE_BASE, COLLECTIONS.opportunities, '', {
        tagName: 'list_opportunities_public', pageSize: 20,
      });
    });
    return;
  }

  // ── Step 3: Fetch student's own profile ─────────────────────────────────
  group('3_my_profile', () => {
    // Students read their own profile (studentId == uid enforced by rules)
    // We use a placeholder — in real tests this is the test account's UID
    const myUid = __ENV.STUDENT_UID || 'test-student-uid';
    getDocument(FIRESTORE_BASE, COLLECTIONS.students, myUid, idToken, 'get_my_profile');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 4: Browse published opportunities ───────────────────────────────
  group('4_browse_opportunities', () => {
    const query = {
      from: [{ collectionId: COLLECTIONS.opportunities }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'PUBLISHED' },
        },
      },
      limit: 20,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'list_published_opportunities');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 5: Search/filter opportunities (structured query) ───────────────
  group('5_search_opportunities', () => {
    const query = {
      from: [{ collectionId: COLLECTIONS.opportunities }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'PUBLISHED' },
        },
      },
      limit: 10,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'search_opportunities');
    thinkTime(THINK_TIME_SHORT);
  });

  // ── Step 6: View a specific opportunity ──────────────────────────────────
  group('6_view_opportunity', () => {
    if (TEST_OPPORTUNITY_ID) {
      getDocument(FIRESTORE_BASE, COLLECTIONS.opportunities, TEST_OPPORTUNITY_ID, idToken, 'view_opportunity');
    }
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 7: Fetch my applications ───────────────────────────────────────
  group('7_view_applications', () => {
    const myUid = __ENV.STUDENT_UID || 'test-student-uid';
    const query = {
      from: [{ collectionId: COLLECTIONS.applications }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'studentId' },
          op: 'EQUAL',
          value: { stringValue: myUid },
        },
      },
      limit: 20,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'list_my_applications');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 8: Submit a test application (OPTIONAL — only on test project) ──
  if (ALLOW_WRITES && TEST_OPPORTUNITY_ID && STUDENT_EMAIL) {
    group('8_submit_application', () => {
      const myUid = __ENV.STUDENT_UID || 'test-student-uid';
      const appId = `test-app-${myUid}-${TEST_OPPORTUNITY_ID}-${Date.now()}`;
      const url = `${FIRESTORE_BASE}/${COLLECTIONS.applications}?documentId=${appId}`;
      const payload = JSON.stringify({
        fields: {
          id:            { stringValue: appId },
          studentId:     { stringValue: myUid },
          opportunityId: { stringValue: TEST_OPPORTUNITY_ID },
          status:        { stringValue: 'APPLIED' },
          appliedAt:     { stringValue: new Date().toISOString() },
          isTestRecord:  { booleanValue: true },
        },
      });
      const params = {
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        tags: { name: 'submit_application' },
      };
      const startTs = Date.now();
      const res = http.post(url, payload, params);
      firestoreWriteDuration.add(Date.now() - startTs);
      const ok = check(res, { 'submit_application: 200/201': (r) => r.status === 200 || r.status === 201 });
      if (ok) applicationsSubmitted.add(1);
      else firestoreErrors.add(1);
    });
  }

  thinkTime(THINK_TIME_LONG);
}


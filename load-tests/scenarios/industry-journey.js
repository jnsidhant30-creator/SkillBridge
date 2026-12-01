/**
 * Industry Journey Scenario
 * =========================
 * Simulates a realistic industry/recruiter session:
 *   1. Sign in
 *   2. Load industry dashboard
 *   3. Browse candidate pipeline (students with shareWithRecruiters=true)
 *   4. Search/filter candidates
 *   5. View a candidate profile
 *   6. List own opportunities
 *   7. Create a test opportunity (only if ALLOW_WRITES=true on TEST project)
 *   8. Review test applications for an opportunity
 */

import { sleep, check, group } from 'k6';
import {
  AUTH_SIGN_IN_URL, FIRESTORE_BASE, COLLECTIONS,
  INDUSTRY_EMAIL, INDUSTRY_PASSWORD, THRESHOLDS,
  THINK_TIME_SHORT, THINK_TIME_MEDIUM, THINK_TIME_LONG, BASE_URL,
} from '../config.js';
import {
  firebaseSignIn, listCollection, getDocument, runQuery,
  fetchHomePage, thinkTime, firestoreWriteDuration, firestoreErrors,
} from '../helpers.js';
import http from 'k6/http';
import { Counter } from 'k6/metrics';

const opportunitiesCreated = new Counter('test_opportunities_created');
const ALLOW_WRITES = __ENV.ALLOW_WRITES === 'true';

export const options = {
  thresholds: THRESHOLDS,
  scenarios: {
    industry_journey: {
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

export default function industryJourney() {
  let idToken = null;

  group('1_home_page', () => {
    fetchHomePage(BASE_URL);
    thinkTime(THINK_TIME_SHORT);
  });

  group('2_sign_in', () => {
    if (!INDUSTRY_EMAIL || !INDUSTRY_PASSWORD) {
      console.warn('[Industry] No credentials — skipping auth.');
      return;
    }
    idToken = firebaseSignIn(AUTH_SIGN_IN_URL, INDUSTRY_EMAIL, INDUSTRY_PASSWORD);
    thinkTime(THINK_TIME_SHORT);
  });

  if (!idToken) return;

  // ── Step 3: Browse candidates ────────────────────────────────────────────
  group('3_browse_candidates', () => {
    // Firestore: students where shareWithRecruiters == true
    const query = {
      from: [{ collectionId: COLLECTIONS.students }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'shareWithRecruiters' },
          op: 'EQUAL',
          value: { booleanValue: true },
        },
      },
      limit: 20,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'browse_candidates');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 4: Search candidates by skill (composite filter) ────────────────
  group('4_search_candidates', () => {
    const query = {
      from: [{ collectionId: COLLECTIONS.students }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'shareWithRecruiters' },
          op: 'EQUAL',
          value: { booleanValue: true },
        },
      },
      limit: 10,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'search_candidates');
    thinkTime(THINK_TIME_SHORT);
  });

  // ── Step 5: View a candidate profile ────────────────────────────────────
  group('5_view_candidate', () => {
    const candidateId = __ENV.TEST_STUDENT_ID || __ENV.STUDENT_UID || 'OMku6zmtNrxZBFTrD89onQOazfUl';
    getDocument(FIRESTORE_BASE, COLLECTIONS.students, candidateId, idToken, 'view_candidate_profile');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 6: List own opportunities ───────────────────────────────────────
  group('6_my_opportunities', () => {
    const myUid = __ENV.INDUSTRY_UID || 'test-industry-uid';
    const query = {
      from: [{ collectionId: COLLECTIONS.opportunities }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'industryId' },
          op: 'EQUAL',
          value: { stringValue: myUid },
        },
      },
      limit: 20,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'list_my_opportunities');
    thinkTime(THINK_TIME_MEDIUM);
  });

  // ── Step 7: Create a test opportunity (optional, test project only) ───────
  if (ALLOW_WRITES) {
    group('7_create_opportunity', () => {
      const myUid = __ENV.INDUSTRY_UID || 'test-industry-uid';
      const oppId = `test-opp-${myUid}-${Date.now()}`;
      const url = `${FIRESTORE_BASE}/${COLLECTIONS.opportunities}?documentId=${oppId}`;
      const payload = JSON.stringify({
        fields: {
          id:            { stringValue: oppId },
          industryId:    { stringValue: myUid },
          title:         { stringValue: 'k6 Load Test Opportunity' },
          status:        { stringValue: 'DRAFT' },
          isTestRecord:  { booleanValue: true },
          createdAt:     { stringValue: new Date().toISOString() },
        },
      });
      const params = {
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        tags: { name: 'create_opportunity' },
      };
      const startTs = Date.now();
      const res = http.post(url, payload, params);
      firestoreWriteDuration.add(Date.now() - startTs);
      const ok = check(res, { 'create_opportunity: 200/201': (r) => r.status === 200 || r.status === 201 });
      if (ok) opportunitiesCreated.add(1);
      else firestoreErrors.add(1);
    });
  }

  // ── Step 8: Review applications for an opportunity ────────────────────────
  group('8_review_applications', () => {
    const myUid = __ENV.INDUSTRY_UID || 'e6kgDMCf0AH42cZxQebdLShdo9Rz';
    const query = {
      from: [{ collectionId: COLLECTIONS.applications }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'industryId' },
          op: 'EQUAL',
          value: { stringValue: myUid },
        },
      },
      limit: 20,
    };
    runQuery(FIRESTORE_BASE, '', query, idToken, 'review_applications');
    thinkTime(THINK_TIME_MEDIUM);
  });

  thinkTime(THINK_TIME_LONG);
}


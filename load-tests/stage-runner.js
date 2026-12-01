/**
 * SkillBridge Stage Runner (Multi-Mode k6 Engine)
 * ====================================================
 * Configured dynamically by environment variables:
 *   - STAGE_VUS: Number of virtual users (e.g. 10, 25, 50, 100, 250, 500, 1000)
 *   - STAGE_DURATION: Test duration string (e.g. '30s', '1m', '2m')
 *   - BASE_URL: Target URL (e.g. 'http://127.0.0.1:5173' or preview server)
 *   - TEST_MODE: Execution mode ('combined', 'frontend_only', 'auth_only', 'firestore_only')
 *   - ALLOW_WRITES: 'true' only in isolated test projects; defaults to 'false'
 *
 * Supported Test Modes:
 *   1. 'frontend_only': Benchmarks static asset delivery without hitting Firebase.
 *   2. 'auth_only': Benchmarks Firebase Auth REST password sign-in and token generation.
 *   3. 'firestore_only': Benchmarks Cloud Firestore query and read throughput.
 *   4. 'combined' (default): Simulates full role-based end-to-end user journeys:
 *        - 60% Student
 *        - 20% Industry
 *        - 15% Institution
 *        - 5% Admin
 */

import { group, sleep } from 'k6';
import {
  BASE_URL, TEST_MODE, THRESHOLDS, THINK_TIME_SHORT, THINK_TIME_MEDIUM, THINK_TIME_LONG,
  AUTH_SIGN_IN_URL, FIRESTORE_BASE, COLLECTIONS,
  STUDENT_EMAIL, STUDENT_PASSWORD,
  INDUSTRY_EMAIL, INDUSTRY_PASSWORD,
  INST_EMAIL, INST_PASSWORD,
  ADMIN_EMAIL, ADMIN_PASSWORD,
} from './config.js';
import { fetchHomePage, firebaseSignIn, listCollection, runQuery, thinkTime } from './helpers.js';
import studentJourney from './scenarios/student-journey.js';
import industryJourney from './scenarios/industry-journey.js';
import institutionJourney from './scenarios/institution-journey.js';
import adminJourney from './scenarios/admin-journey.js';

const targetVUs = parseInt(__ENV.STAGE_VUS || '10', 10);
const durationStr = __ENV.STAGE_DURATION || '30s';

export const options = {
  vus: targetVUs,
  duration: durationStr,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  thresholds: {
    // Global SLA Thresholds
    http_req_duration: ['p(95)<2000', 'p(99)<4000'],
    http_req_failed: ['rate<0.01'], // Global failure rate must be below 1%
  },
};

export default function stageRunner() {
  // Mode 1: Frontend Static Assets Only
  if (TEST_MODE === 'frontend_only') {
    group('1_frontend_only', () => {
      fetchHomePage(BASE_URL);
      thinkTime(THINK_TIME_SHORT);
    });
    return;
  }

  // Mode 2: Firebase Auth Only
  if (TEST_MODE === 'auth_only') {
    group('2_auth_only', () => {
      const rand = Math.random();
      if (rand < 0.60) {
        firebaseSignIn(AUTH_SIGN_IN_URL, STUDENT_EMAIL, STUDENT_PASSWORD);
      } else if (rand < 0.80) {
        firebaseSignIn(AUTH_SIGN_IN_URL, INDUSTRY_EMAIL, INDUSTRY_PASSWORD);
      } else if (rand < 0.95) {
        firebaseSignIn(AUTH_SIGN_IN_URL, INST_EMAIL, INST_PASSWORD);
      } else {
        firebaseSignIn(AUTH_SIGN_IN_URL, ADMIN_EMAIL, ADMIN_PASSWORD);
      }
      thinkTime(THINK_TIME_SHORT);
    });
    return;
  }

  // Mode 3: Firestore Queries Only
  if (TEST_MODE === 'firestore_only') {
    group('3_firestore_only', () => {
      const token = firebaseSignIn(AUTH_SIGN_IN_URL, STUDENT_EMAIL, STUDENT_PASSWORD);
      if (token) {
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
        runQuery(FIRESTORE_BASE, '', query, token, 'firestore_isolated_query');
      }
      thinkTime(THINK_TIME_SHORT);
    });
    return;
  }

  // Mode 4: Combined Authenticated User Journeys (Default)
  const rand = Math.random();

  if (rand < 0.60) {
    // 60% Student User Journey
    studentJourney();
  } else if (rand < 0.80) {
    // 20% Industry Recruiter User Journey
    industryJourney();
  } else if (rand < 0.95) {
    // 15% Institution Intelligence Journey
    institutionJourney();
  } else {
    // 5% Platform Admin Journey
    adminJourney();
  }
}

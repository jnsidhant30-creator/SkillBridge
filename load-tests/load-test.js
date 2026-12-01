/**
 * SkillBridge Progressive Load Test
 * =================================
 * Executes progressive load levels:
 *  - Level 1: 10 VUs
 *  - Level 2: 25 VUs
 *  - Level 3: 50 VUs
 *  - Level 4: 100 VUs
 *  - Level 5: 250 VUs
 *  - Level 6: 500 VUs
 *  - Level 7: 1,000 VUs
 *
 * Mixes all 4 persona scenarios using weighted proportions:
 *  - Students (60%)
 *  - Industry (20%)
 *  - Institution (15%)
 *  - Admin (5%)
 */

import { group, sleep } from 'k6';
import { BASE_URL, THRESHOLDS, THINK_TIME_SHORT } from './config.js';
import { fetchHomePage, thinkTime } from './helpers.js';
import studentJourney from './scenarios/student-journey.js';
import industryJourney from './scenarios/industry-journey.js';
import institutionJourney from './scenarios/institution-journey.js';
import adminJourney from './scenarios/admin-journey.js';

export const options = {
  thresholds: {
    ...THRESHOLDS,
    'http_req_duration{expected_response:true}': ['p(95)<1500', 'p(99)<3000'],
  },
  stages: [
    // Level 1: 10 VUs
    { duration: '1m', target: 10 },
    { duration: '2m', target: 10 },
    // Level 2: 25 VUs
    { duration: '1m', target: 25 },
    { duration: '2m', target: 25 },
    // Level 3: 50 VUs
    { duration: '1m', target: 50 },
    { duration: '2m', target: 50 },
    // Level 4: 100 VUs
    { duration: '2m', target: 100 },
    { duration: '3m', target: 100 },
    // Level 5: 250 VUs
    { duration: '2m', target: 250 },
    { duration: '3m', target: 250 },
    // Level 6: 500 VUs
    { duration: '2m', target: 500 },
    { duration: '3m', target: 500 },
    // Level 7: 1000 VUs
    { duration: '3m', target: 1000 },
    { duration: '3m', target: 1000 },
    // Ramp-down
    { duration: '2m', target: 0 },
  ],
};

export default function loadTest() {
  const rand = Math.random();

  if (rand < 0.60) {
    // 60% Student traffic
    studentJourney();
  } else if (rand < 0.80) {
    // 20% Industry traffic
    industryJourney();
  } else if (rand < 0.95) {
    // 15% Institution traffic
    institutionJourney();
  } else {
    // 5% Admin traffic
    adminJourney();
  }
}

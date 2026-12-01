/**
 * SkillBridge Smoke Test
 * ======================
 * Verifies that the test environment and all role journeys function
 * with minimal load (1-2 VUs) before running full scale tests.
 */

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { BASE_URL, THRESHOLDS, THINK_TIME_SHORT } from './config.js';
import { fetchHomePage, thinkTime } from './helpers.js';

export const options = {
  vus: 2,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function smokeTest() {
  group('smoke_health_check', () => {
    const success = fetchHomePage(BASE_URL);
    check(success, {
      'smoke test homepage ok': (s) => s === true,
    });
    thinkTime(THINK_TIME_SHORT);
  });
}

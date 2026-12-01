/**
 * SkillBridge Stress Test
 * =======================
 * Pushes system beyond nominal capacity to observe breakdown behavior,
 * recovery characteristics, and resource exhaustion boundaries.
 */

import { group } from 'k6';
import { THRESHOLDS } from './config.js';
import loadTest from './load-test.js';

export const options = {
  thresholds: {
    ...THRESHOLDS,
    http_req_failed: ['rate<0.05'], // Allow up to 5% failures during stress testing
  },
  stages: [
    { duration: '2m', target: 200 },
    { duration: '5m', target: 500 },
    { duration: '3m', target: 1200 },
    { duration: '3m', target: 1500 }, // Breaking point test
    { duration: '5m', target: 0 },    // Recovery verification
  ],
};

export default function stressTest() {
  loadTest();
}

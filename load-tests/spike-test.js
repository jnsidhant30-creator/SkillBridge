/**
 * SkillBridge Spike Test
 * =====================
 * Simulates abrupt, violent traffic bursts (e.g., campus placement drive
 * or simultaneous exam results release) to test auto-scaling and resilience.
 */

import { group } from 'k6';
import { THRESHOLDS } from './config.js';
import loadTest from './load-test.js';

export const options = {
  thresholds: {
    ...THRESHOLDS,
    http_req_failed: ['rate<0.08'], // Spikes can cause temporary rate limit spikes
  },
  stages: [
    { duration: '30s', target: 20 },   // Normal baseline
    { duration: '10s', target: 800 },  // Sudden surge
    { duration: '1m',  target: 800 },  // Sustained burst
    { duration: '20s', target: 20 },   // Sudden drop
    { duration: '1m',  target: 20 },   // Recovery observation
  ],
};

export default function spikeTest() {
  loadTest();
}

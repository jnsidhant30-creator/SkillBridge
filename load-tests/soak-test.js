/**
 * SkillBridge Soak (Endurance) Test
 * =================================
 * Evaluates prolonged load (30-60 minutes) to detect memory leaks,
 * connection pooling exhaustion, Firestore listener build-up, and degradation.
 */

import { group } from 'k6';
import { THRESHOLDS } from './config.js';
import loadTest from './load-test.js';

export const options = {
  thresholds: THRESHOLDS,
  stages: [
    { duration: '3m',  target: 150 },  // Ramp-up
    { duration: '30m', target: 150 },  // Sustained soak
    { duration: '3m',  target: 0 },    // Ramp-down
  ],
};

export default function soakTest() {
  loadTest();
}

/**
 * SkillBridge Load Test Helpers
 * ==============================
 * Shared utility functions for Firebase REST API interaction in k6.
 *
 * NOTE: k6 runs a custom JS runtime — the Firebase *SDK* is NOT available.
 * All Firebase interactions use the documented REST APIs:
 *   - Auth:      https://firebase.google.com/docs/reference/rest/auth
 *   - Firestore: https://firebase.google.com/docs/firestore/reference/rest
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Counter, Rate } from 'k6/metrics';

// ─── Isolated Subsystem Metrics ───────────────────────────────────────────────
// Frontend Static Asset Delivery
export const frontendRequestDuration = new Trend('frontend_req_duration', true);
export const frontendErrors          = new Counter('frontend_errors');
export const frontendSuccessRate     = new Rate('frontend_success_rate');

// Firebase Authentication Tier
export const firebaseAuthDuration    = new Trend('firebase_auth_duration', true);
export const firebaseAuthErrors      = new Counter('firebase_auth_errors');
export const authFailures            = new Counter('auth_failures'); // Alias for backward compatibility

// Cloud Firestore Database Tier
export const firestoreReadDuration   = new Trend('firestore_read_duration', true);
export const firestoreWriteDuration  = new Trend('firestore_write_duration', true);
export const firestoreErrors         = new Counter('firestore_errors');
export const firestoreReadRate       = new Rate('firestore_read_success_rate');

// ─── Firebase Auth REST ───────────────────────────────────────────────────────
/**
 * Sign in with email/password via Firebase Auth REST API.
 * Returns the idToken string on success, or null on failure.
 *
 * @param {string} signInUrl - Full Firebase Auth sign-in endpoint with API key
 * @param {string} email
 * @param {string} password
 * @returns {string|null} idToken
 */
export function firebaseSignIn(signInUrl, email, password) {
  const payload = JSON.stringify({
    email,
    password,
    returnSecureToken: true,
  });

  const params = {
    headers: { 'Content-Type': 'application/json' },
    tags: { name: 'firebase_sign_in' },
  };

  const startTs = Date.now();
  const res = http.post(signInUrl, payload, params);
  firebaseAuthDuration.add(Date.now() - startTs);

  const success = check(res, {
    'firebase sign-in: status 200': (r) => r.status === 200,
    'firebase sign-in: has idToken': (r) => {
      try { return Boolean(JSON.parse(r.body).idToken); } catch { return false; }
    },
  });

  if (!success) {
    authFailures.add(1);
    firebaseAuthErrors.add(1);
    console.error(`[Auth] Sign-in failed for ${email}: ${res.status} ${res.body}`);
    return null;
  }

  try {
    return JSON.parse(res.body).idToken;
  } catch {
    authFailures.add(1);
    firebaseAuthErrors.add(1);
    return null;
  }
}

// ─── Firestore REST Helpers ───────────────────────────────────────────────────

/**
 * Read a Firestore collection (list documents).
 *
 * @param {string} firestoreBase  - Base Firestore REST URL
 * @param {string} collection     - Collection name
 * @param {string} idToken        - Firebase auth token
 * @param {object} options        - { pageSize, orderBy, tagName }
 * @returns {object|null}         Firestore response body
 */
export function listCollection(firestoreBase, collection, idToken, options = {}) {
  const { pageSize = 20, tagName = 'firestore_list' } = options;
  const url = `${firestoreBase}/${collection}?pageSize=${pageSize}`;

  const params = {
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    tags: { name: tagName },
  };

  const startTs = Date.now();
  const res = http.get(url, params);
  firestoreReadDuration.add(Date.now() - startTs);

  const success = check(res, {
    [`${tagName}: status 200`]: (r) => r.status === 200,
  });

  firestoreReadRate.add(success ? 1 : 0);
  if (!success) {
    firestoreErrors.add(1);
    console.warn(`[Firestore] listCollection(${collection}) failed: ${res.status}`);
  }

  try {
    return JSON.parse(res.body);
  } catch {
    return null;
  }
}

/**
 * Read a single Firestore document.
 *
 * @param {string} firestoreBase  - Base Firestore REST URL
 * @param {string} collection     - Collection name
 * @param {string} docId          - Document ID
 * @param {string} idToken        - Firebase auth token
 * @param {string} tagName        - k6 tag name for grouping
 * @returns {object|null}
 */
export function getDocument(firestoreBase, collection, docId, idToken, tagName = 'firestore_get') {
  const url = `${firestoreBase}/${collection}/${docId}`;
  const params = {
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    tags: { name: tagName },
  };

  const startTs = Date.now();
  const res = http.get(url, params);
  firestoreReadDuration.add(Date.now() - startTs);

  const success = check(res, {
    [`${tagName}: status 200 or 404`]: (r) => r.status === 200 || r.status === 404,
  });

  firestoreReadRate.add(success ? 1 : 0);
  if (!success) {
    firestoreErrors.add(1);
  }

  try { return JSON.parse(res.body); } catch { return null; }
}

/**
 * Run a Firestore structured query.
 *
 * @param {string} firestoreBase  - Base Firestore REST URL
 * @param {string} collection     - Collection to query
 * @param {object} structuredQuery - Firestore StructuredQuery object
 * @param {string} idToken        - Firebase auth token
 * @param {string} tagName        - k6 tag
 * @returns {Array|null}
 */
export function runQuery(firestoreBase, collection, structuredQuery, idToken, tagName = 'firestore_query') {
  const url = collection ? `${firestoreBase}/${collection}:runQuery` : `${firestoreBase}:runQuery`;
  const payload = JSON.stringify({ structuredQuery });

  const params = {
    headers: {
      'Authorization': `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    tags: { name: tagName },
  };

  const startTs = Date.now();
  const res = http.post(url, payload, params);
  firestoreReadDuration.add(Date.now() - startTs);

  const success = check(res, {
    [`${tagName}: status 200`]: (r) => r.status === 200,
  });

  firestoreReadRate.add(success ? 1 : 0);
  if (!success) {
    firestoreErrors.add(1);
    console.warn(`[Firestore] runQuery(${collection}) failed: ${res.status} ${res.body}`);
  }

  try { return JSON.parse(res.body); } catch { return null; }
}

// ─── Static Asset Helpers ─────────────────────────────────────────────────────

/**
 * Fetch the main SPA index.html from target server.
 * Verifies the page loads and contains the app shell.
 * Records frontend-specific duration and errors.
 *
 * @param {string} baseUrl
 * @returns {boolean} success
 */
export function fetchHomePage(baseUrl) {
  const startTs = Date.now();
  const res = http.get(baseUrl, { tags: { name: 'home_page' } });
  frontendRequestDuration.add(Date.now() - startTs);

  const success = check(res, {
    'home page: status 200': (r) => r.status === 200,
    'home page: has html': (r) => r.body && r.body.includes('<!doctype html'),
  });

  frontendSuccessRate.add(success ? 1 : 0);
  if (!success) {
    frontendErrors.add(1);
  }
  return success;
}

/**
 * Simulate a think-time pause with ±25% jitter to avoid thundering herd.
 *
 * @param {number} ms - Base think time in milliseconds
 */
export function thinkTime(ms) {
  const jitter = ms * 0.25;
  const actual = ms - jitter + Math.random() * jitter * 2;
  sleep(actual / 1000);
}

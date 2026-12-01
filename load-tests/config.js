/**
 * SkillBridge Load Test Configuration
 * ====================================
 * Shared configuration for all k6 load test scenarios.
 *
 * IMPORTANT CONSTRAINTS:
 *  - Never commit real credentials to source control.
 *  - Never run against production without explicit user approval.
 *  - Set all secrets via environment variables (k6 -e VAR=value or .env file).
 *  - Firebase REST API key is a *public* client identifier (not a secret),
 *    but test user credentials MUST remain in env vars only.
 */

// ─── Target URLs & Emulators ────────────────────────────────────────────────
export const BASE_URL        = __ENV.BASE_URL        || 'http://127.0.0.1:5173';
export const TEST_MODE       = __ENV.TEST_MODE       || 'combined'; // 'frontend_only' | 'auth_only' | 'firestore_only' | 'combined'
export const USE_EMULATORS   = __ENV.USE_EMULATORS === 'true' || true; // Default to emulator for local testing
export const FIREBASE_PROJECT = __ENV.FIREBASE_PROJECT || (USE_EMULATORS ? 'demo-skillbridge' : 'skillbridge-ff3f4');
export const FIREBASE_API_KEY = __ENV.FIREBASE_API_KEY || (USE_EMULATORS ? 'emulator' : '');

// Firebase REST endpoints (supports both Cloud and Local Emulator)
export const AUTH_SIGN_IN_URL = USE_EMULATORS
  ? `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator`
  : `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`;

export const FIRESTORE_BASE   = USE_EMULATORS
  ? `http://127.0.0.1:8080/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`
  : `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents`;

// ─── Test User Credentials (MUST be synthetic test accounts — never real users) ──
// Set these via environment variables: k6 run -e STUDENT_EMAIL=... -e STUDENT_PASSWORD=...
export const STUDENT_EMAIL    = __ENV.STUDENT_EMAIL    || '';
export const STUDENT_PASSWORD = __ENV.STUDENT_PASSWORD || '';
export const INDUSTRY_EMAIL   = __ENV.INDUSTRY_EMAIL   || '';
export const INDUSTRY_PASSWORD= __ENV.INDUSTRY_PASSWORD|| '';
export const INST_EMAIL       = __ENV.INST_EMAIL       || '';
export const INST_PASSWORD    = __ENV.INST_PASSWORD    || '';
export const ADMIN_EMAIL      = __ENV.ADMIN_EMAIL      || '';
export const ADMIN_PASSWORD   = __ENV.ADMIN_PASSWORD   || '';

// ─── SLA Thresholds ─────────────────────────────────────────────────────────
export const THRESHOLDS = {
  // Page load: P95 < 2s for static assets (Vercel CDN)
  http_req_duration: ['p(95)<2000', 'p(99)<4000'],
  // Error rate: < 1% for all scenarios
  http_req_failed: ['rate<0.01'],
};

// ─── Load Levels ─────────────────────────────────────────────────────────────
// Progressive levels as specified. Each level is a VU count.
export const LOAD_LEVELS = [10, 25, 50, 100, 250, 500, 1000];

// ─── Think-time helpers ───────────────────────────────────────────────────────
// Realistic user think times in milliseconds
export const THINK_TIME_SHORT  = 1000;  // 1s — fast navigation
export const THINK_TIME_MEDIUM = 2500;  // 2.5s — reading a page
export const THINK_TIME_LONG   = 5000;  // 5s — filling a form

// ─── Firestore Collection Names ───────────────────────────────────────────────
export const COLLECTIONS = {
  students:      'students',
  opportunities: 'opportunities',
  applications:  'applications',
  institutions:  'institutions',
  industries:    'industries',
  users:         'users',
  assessments:   'assessments',
  placements:    'placements',
};


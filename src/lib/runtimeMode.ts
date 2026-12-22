import { auth } from './firebase';

/**
 * Identifies offline Vitest unit-test fixture mode (without emulators or signed-in Auth).
 * In browser, production, and Firebase emulator integration tests, returns false so
 * services enforce authoritative Firestore/Cloud Function persistence without localStorage fallback.
 */
export function isUnitTestFixtureMode(): boolean {
  const isTestEnv =
    (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test') ||
    (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test');
  if (!isTestEnv) return false;

  const hasEmulatorEnv =
    typeof process !== 'undefined' &&
    Boolean(process.env?.FIRESTORE_EMULATOR_HOST || process.env?.FIREBASE_AUTH_EMULATOR_HOST);
  if (hasEmulatorEnv) return false;

  if (auth?.currentUser) return false;
  return true;
}

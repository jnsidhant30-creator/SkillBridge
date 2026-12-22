import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, Firestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, FirebaseStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions, Functions, connectFunctionsEmulator } from 'firebase/functions';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const hasExplicitEmulatorEnv =
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' ||
  (typeof process !== 'undefined' &&
    Boolean(
      process.env?.FIRESTORE_EMULATOR_HOST ||
        process.env?.FIREBASE_AUTH_EMULATOR_HOST ||
        process.env?.FIREBASE_STORAGE_EMULATOR_HOST
    ));

const isTestEnv =
  import.meta.env.MODE === 'test' ||
  (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test');

const isPureUnitTestMode = isTestEnv && !hasExplicitEmulatorEnv;

export const firebaseConfig = {
  apiKey: isPureUnitTestMode
    ? ''
    : hasExplicitEmulatorEnv
    ? 'demo-api-key'
    : import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'skillbridge-ff3f4.firebaseapp.com',
  projectId: isPureUnitTestMode
    ? 'demo-skillbridge-unit'
    : (hasExplicitEmulatorEnv && typeof process !== 'undefined' && process.env?.GCLOUD_PROJECT) ||
      (hasExplicitEmulatorEnv ? 'demo-skillbridge' : '') ||
      import.meta.env.VITE_FIREBASE_PROJECT_ID ||
      'skillbridge-ff3f4',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'skillbridge-ff3f4.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
};

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let functions: Functions | null = null;
let emulatorsConnected = false;

export const isFirebaseConfigured = Boolean(
  !isPureUnitTestMode &&
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'undefined'
);

if (!isFirebaseConfigured && !isPureUnitTestMode) {
  console.error(
    'Firebase client configuration is incomplete. Check .env.local.\n' +
    'Required variables: VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, etc.'
  );
}

try {
  // Never initialize production or emulator SDK networking during pure unit tests
  if (!isPureUnitTestMode) {
    if (getApps().length === 0) {
      if (firebaseConfig.apiKey) {
        app = initializeApp(firebaseConfig);
      } else {
        app = initializeApp({
          projectId: firebaseConfig.projectId,
          authDomain: firebaseConfig.authDomain,
          storageBucket: firebaseConfig.storageBucket,
        });
      }
    } else {
      app = getApps()[0];
    }

    if (app) {
      auth = getAuth(app);
      db = getFirestore(app);
      storage = getStorage(app);
      functions = getFunctions(app);

      const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
      if (
        typeof window !== 'undefined' &&
        appCheckSiteKey &&
        !isTestEnv &&
        !hasExplicitEmulatorEnv
      ) {
        try {
          initializeAppCheck(app, {
            provider: new ReCaptchaV3Provider(appCheckSiteKey),
            isTokenAutoRefreshEnabled: true,
          });
        } catch (appCheckErr) {
          console.warn('[Firebase] App Check initialization notice:', appCheckErr);
        }
      }

      if (hasExplicitEmulatorEnv && !emulatorsConnected) {
        try {
          connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
          connectFirestoreEmulator(db, '127.0.0.1', 8080);
          connectStorageEmulator(storage, '127.0.0.1', 9199);
          connectFunctionsEmulator(functions, '127.0.0.1', 5001);
          emulatorsConnected = true;
          console.log('[Firebase] Connected to local emulators');
        } catch (e) {
          console.error('[Firebase] Emulator connection failed (maybe already connected)', e);
        }
      }
    }
  }
} catch (error) {
  console.error('[Firebase] Initialization failed:', error);
}

export { app, auth, db, storage, functions };

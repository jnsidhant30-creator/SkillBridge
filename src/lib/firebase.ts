import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, Firestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, FirebaseStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

const isVitestEmulatorRun =
  import.meta.env.MODE === 'test' &&
  typeof process !== 'undefined' &&
  Boolean(process.env?.FIRESTORE_EMULATOR_HOST);

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || (isVitestEmulatorRun ? 'demo-api-key' : ''),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'skillbridge-ff3f4.firebaseapp.com',
  projectId:
    (isVitestEmulatorRun && process.env?.GCLOUD_PROJECT) ||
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
let emulatorsConnected = false;

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.projectId !== 'undefined'
);

if (!isFirebaseConfigured) {
  console.error(
    'Firebase client configuration is incomplete. Check .env.local.\n' +
    'Required variables: VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, etc.'
  );
}

try {
  if (getApps().length === 0) {
    // If apiKey is provided, initialize Firebase SDK
    if (firebaseConfig.apiKey) {
      app = initializeApp(firebaseConfig);
    } else {
      // Fallback initialization using known project ID
      app = initializeApp({
        projectId: firebaseConfig.projectId,
        authDomain: firebaseConfig.authDomain,
        storageBucket: firebaseConfig.storageBucket,
      });
    }
  } else {
    app = getApps()[0];
  }

  // Only attempt auth/db initialization if app initialized successfully
  if (app) {
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);

    // Connect to emulators only when explicitly configured or running automated tests
    const shouldUseEmulators =
      import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' ||
      import.meta.env.MODE === 'test';

    if (shouldUseEmulators && !emulatorsConnected) {
      try {
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        connectFirestoreEmulator(db, '127.0.0.1', 8080);
        connectStorageEmulator(storage, '127.0.0.1', 9199);
        connectFunctionsEmulator(getFunctions(app), '127.0.0.1', 5001);
        emulatorsConnected = true;
        console.log('[Firebase] Connected to local emulators');
      } catch (e) {
        console.error('[Firebase] Emulator connection failed (maybe already connected)', e);
      }
    }
  }
} catch (error) {
  console.error('[Firebase] Initialization failed:', error);
}

export { app, auth, db, storage };

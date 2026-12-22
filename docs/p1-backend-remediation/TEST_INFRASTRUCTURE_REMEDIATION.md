# Test Infrastructure Remediation (Stage 11)

**Files Updated:** [`src/lib/firebase.ts`](file:///C:/Users/jnsid/Downloads/skill/src/lib/firebase.ts), [`vitest.config.ts`](file:///C:/Users/jnsid/Downloads/skill/vitest.config.ts), [`src/lib/runtimeMode.ts`](file:///C:/Users/jnsid/Downloads/skill/src/lib/runtimeMode.ts), [`package.json`](file:///C:/Users/jnsid/Downloads/skill/package.json).

---

## 1. Root Cause of Parallel Vitest Heap Exhaustion

Before P1, [`src/lib/firebase.ts`](file:///C:/Users/jnsid/Downloads/skill/src/lib/firebase.ts) evaluated:
```ts
const shouldUseEmulators =
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true' ||
  import.meta.env.MODE === 'test';
```
Because Vitest runs with `MODE === 'test'` by default, **every single parallel Vitest worker**—including pure unit/UI tests that had no Firebase emulator running—initialized a live Firebase app (`initializeApp` falling back to `skillbridge-ff3f4`), instantiated Auth/Firestore/Storage clients, and called `connectAuthEmulator`, `connectFirestoreEmulator`, `connectStorageEmulator`, and `connectFunctionsEmulator`. Multiple workers holding retrying gRPC/WebChannel transport buffers against closed localhost ports (`8080`, `9099`, `9199`, `5001`) exhausted V8 worker heaps under default Vitest parallelism, forcing `vitest.config.ts` into a slow serial workaround (`fileParallelism: false, maxWorkers: 1`).

---

## 2. Implemented Isolation Architecture

1. **Strict Pure Unit Test vs. Emulator Separation (`src/lib/firebase.ts`):**
   - Defined `hasExplicitEmulatorEnv` requiring `VITE_USE_FIREBASE_EMULATORS === 'true'` OR `FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST` / `FIREBASE_STORAGE_EMULATOR_HOST`.
   - When `isTestEnv && !hasExplicitEmulatorEnv` (`isPureUnitTestMode`):
     - `firebaseConfig.projectId` is forced to `'demo-skillbridge-unit'` and `apiKey` to `''`.
     - `initializeApp`, `getAuth`, `getFirestore`, `getStorage`, `getFunctions`, and all `connect*Emulator` calls are **completely skipped** (`app = auth = db = storage = functions = null`).
     - Pure unit tests can never accidentally touch production `skillbridge-ff3f4` nor leak retrying emulator channels.
   - When `hasExplicitEmulatorEnv` is true:
     - Forces `projectId` to `GCLOUD_PROJECT || 'demo-skillbridge'` and `'demo-api-key'`, initializing SDKs and attaching cleanly to local emulators.
2. **Parallel Vitest Restored (`vitest.config.ts`):**
   - Removed `fileParallelism: false` and `maxWorkers: 1`.
   - Default parallel `npx vitest run` now spawns full parallel workers cleanly: `33 passed | 5 skipped (38)` files, `358 passed | 56 skipped (414)` tests in `27.83s` (`EXIT=0`) with zero V8 heap OOM.
3. **Reproducible Test Scripts (`package.json`):**
   - `npm run test:unit`: Fast parallel unit & component verification (`npx vitest run`).
   - `npm run test:emulators`: Runs all 9 Firebase Emulator security, residual P0 closure, and P1 E2E workflow suites serially (`--no-file-parallelism`) against isolated `auth,firestore,storage,functions` emulators (`--project demo-skillbridge`) so suites do not race each other while clearing shared Firestore emulator collections in `beforeEach()`.
   - `node --test functions/test/application-workflow.cjs`: Isolated Cloud Functions handler contract tests (`4/4` pass).

---

## 3. Emulator Skip Reconciliation

When `npm run test:unit` executes without Firebase emulators running, `56` tests across `9` integration/security files skip intentionally via `describeIfEmulators`:
- `firestore_security.test.ts` (`23`), `storage_security.test.ts` (`3`), `functions_security.test.ts` (`8`), `registration_architecture.test.ts` (`7`), `directory_projection.test.ts` (`3`), `rollout_blockers.test.ts` (`3` of `4`), `p0_remediation_security.test.ts` (`4` of `6`), `p1_residual_p0_closure.test.ts` (`3` of `4`), `p1_end_to_end_workflows.test.ts` (`2` of `3`).
- Every single one of those `56` skipped cases executes actively under `npm run test:emulators` (`--no-file-parallelism` against live Firebase Emulators).

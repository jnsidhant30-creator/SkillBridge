import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { app, auth } from '../lib/firebase';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';

const require = createRequire(import.meta.url);
const admin = require('../../functions/node_modules/firebase-admin');
const { migrateLegacyAffiliations } = require('../../scripts/migrate_legacy_affiliations.cjs');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-skillbridge';
const BUCKET_NAME = `${PROJECT_ID}.appspot.com`;
const hasEmulators = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST
);
const describeIfEmulators = hasEmulators ? describe : describe.skip;

describe('Stage 1C Unit Regression: AdminService Warning Propagation', () => {
  it('AdminService.approveInstitution surfaces partialSuccess warning when claimsSynced is false', async () => {
    vi.resetModules();
    vi.doMock('../lib/firebase', () => ({
      app: {},
      db: {},
      auth: { currentUser: { uid: AUTHORIZED_ADMIN_UID } },
      storage: null,
      isFirebaseConfigured: true,
    }));
    vi.doMock('firebase/functions', () => ({
      getFunctions: vi.fn(() => ({})),
      httpsCallable: vi.fn(() =>
        vi.fn().mockResolvedValue({
          data: {
            success: true,
            decision: 'APPROVED',
            organizationRecordId: 'inst_custom_doc',
            claimsSynced: false,
            warning: 'CLAIMS_SYNC_FAILED',
          },
        })
      ),
      connectFunctionsEmulator: vi.fn(),
    }));
    const { AdminService } = await import('../services/adminService');
    const result = await AdminService.approveInstitution(
      'inst_custom_doc',
      AUTHORIZED_ADMIN_UID,
      'Verified',
      'uid_inst_coord'
    );
    expect(result.success).toBe(true);
    expect(result.partialSuccess).toBe(true);
    expect(result.claimsSynced).toBe(false);
    expect(result.warning).toBe('CLAIMS_SYNC_FAILED');
    vi.doUnmock('firebase/functions');
    vi.doUnmock('../lib/firebase');
  });
});

let adminApp: any;
let adminDb: any;
let adminAuth: any;
let adminStorageBucket: any;
let rulesEnv: RulesTestEnvironment;

async function clearCollection(name: string) {
  const snap = await adminDb.collection(name).get();
  if (snap.empty) return;
  const batch = adminDb.batch();
  snap.docs.forEach((d: any) => batch.delete(d.ref));
  await batch.commit();
}

async function clearAuthUsers() {
  const list = await adminAuth.listUsers(1000);
  if (list.users.length > 0) {
    await adminAuth.deleteUsers(list.users.map((u: any) => u.uid));
  }
}

async function resetAll() {
  await Promise.all([
    clearCollection('users'),
    clearCollection('students'),
    clearCollection('institutions'),
    clearCollection('industries'),
    clearCollection('certifications'),
    clearCollection('opportunities'),
    clearCollection('applications'),
    clearCollection('auditLogs'),
  ]);
  await clearAuthUsers();
}

async function signInAs(uid: string, claims: Record<string, unknown> = {}) {
  try {
    await adminAuth.createUser({ uid });
  } catch {
    // exists
  }
  await adminAuth.setCustomUserClaims(uid, claims);
  const customToken = await adminAuth.createCustomToken(uid, claims);
  if (!auth) throw new Error('Auth not initialized');
  await signInWithCustomToken(auth, customToken);
}

describeIfEmulators('Stage 1A & 1B Residual P0 Closure (Emulators)', () => {
  beforeAll(async () => {
    const existing = admin.apps.find((a: any) => a.name === 'p1-stage1-admin');
    adminApp =
      existing ||
      admin.initializeApp({ projectId: PROJECT_ID, storageBucket: BUCKET_NAME }, 'p1-stage1-admin');
    adminDb = admin.firestore(adminApp);
    adminAuth = admin.auth(adminApp);
    adminStorageBucket = admin.storage(adminApp).bucket(BUCKET_NAME);
    rulesEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
      storage: { rules: readFileSync(resolve(__dirname, '../../storage.rules'), 'utf8') },
    });
  }, 20000);

  beforeEach(async () => {
    if (auth?.currentUser) await signOut(auth);
    await resetAll();
  }, 20000);

  afterAll(async () => {
    if (auth?.currentUser) await signOut(auth);
    await resetAll();
    if (rulesEnv) await rulesEnv.cleanup();
    if (adminApp) await adminApp.delete();
  }, 20000);

  it('Stage 1A: missing or non-VERIFIED institutionAffiliationStatus fails closed in Firestore, Storage, verifyStudentCredential, and getInstitutionAnalytics', async () => {
    const instA = 'inst_fail_closed_a';
    const instB = 'inst_fail_closed_b';
    const stuMissing = 'stu_missing_aff';
    const stuPending = 'stu_pending_aff';
    const stuRevoked = 'stu_revoked_aff';
    const stuVerified = 'stu_verified_aff';

    await adminDb.collection('users').doc(instA).set({
      role: 'INSTITUTION',
      approvalStatus: 'APPROVED',
      status: 'ACTIVE',
      institutionId: instA,
    });
    await adminDb.collection('users').doc(instB).set({
      role: 'INSTITUTION',
      approvalStatus: 'APPROVED',
      status: 'ACTIVE',
      institutionId: instB,
    });

    await Promise.all([
      adminDb.collection('students').doc(stuMissing).set({
        uid: stuMissing,
        institutionId: instA,
        fullName: 'Missing Affiliation Status',
      }),
      adminDb.collection('students').doc(stuPending).set({
        uid: stuPending,
        institutionId: instA,
        institutionAffiliationStatus: 'PENDING_VERIFICATION',
        fullName: 'Pending Affiliation',
      }),
      adminDb.collection('students').doc(stuRevoked).set({
        uid: stuRevoked,
        institutionId: instA,
        institutionAffiliationStatus: 'REVOKED',
        fullName: 'Revoked Affiliation',
      }),
      adminDb.collection('students').doc(stuVerified).set({
        uid: stuVerified,
        institutionId: instA,
        institutionAffiliationStatus: 'VERIFIED',
        fullName: 'Verified Affiliation',
      }),
      adminDb.collection('certifications').doc('cert_missing').set({
        studentId: stuMissing,
        name: 'Cert Missing',
        status: 'PENDING_VERIFICATION',
      }),
      adminDb.collection('certifications').doc('cert_revoked').set({
        studentId: stuRevoked,
        name: 'Cert Revoked',
        status: 'PENDING_VERIFICATION',
      }),
      adminDb.collection('certifications').doc('cert_verified').set({
        studentId: stuVerified,
        name: 'Cert Verified',
        status: 'PENDING_VERIFICATION',
      }),
    ]);

    await Promise.all([
      adminStorageBucket.file(`resumes/${stuMissing}/cv.pdf`).save(Buffer.from('%PDF-missing'), { contentType: 'application/pdf' }),
      adminStorageBucket.file(`resumes/${stuPending}/cv.pdf`).save(Buffer.from('%PDF-pending'), { contentType: 'application/pdf' }),
      adminStorageBucket.file(`resumes/${stuRevoked}/cv.pdf`).save(Buffer.from('%PDF-revoked'), { contentType: 'application/pdf' }),
      adminStorageBucket.file(`resumes/${stuVerified}/cv.pdf`).save(Buffer.from('%PDF-verified'), { contentType: 'application/pdf' }),
    ]);

    const instAFs = rulesEnv.authenticatedContext(instA, { role: 'INSTITUTION', institutionId: instA }).firestore();
    const instBFs = rulesEnv.authenticatedContext(instB, { role: 'INSTITUTION', institutionId: instB }).firestore();
    const instASt = rulesEnv.authenticatedContext(instA, { role: 'INSTITUTION', institutionId: instA }).storage(`gs://${BUCKET_NAME}`);

    // Firestore fail-closed checks
    await assertFails(getDoc(doc(instAFs, 'students', stuMissing)));
    await assertFails(getDoc(doc(instAFs, 'students', stuPending)));
    await assertFails(getDoc(doc(instAFs, 'students', stuRevoked)));
    await assertFails(getDocs(query(collection(instAFs, 'students'), where('institutionId', '==', instA))));
    await assertSucceeds(
      getDocs(
        query(
          collection(instAFs, 'students'),
          where('institutionId', '==', instA),
          where('institutionAffiliationStatus', '==', 'VERIFIED')
        )
      )
    );
    await assertFails(updateDoc(doc(instAFs, 'certifications', 'cert_missing'), { status: 'VERIFIED' }));
    await assertSucceeds(getDoc(doc(instAFs, 'students', stuVerified)));
    await assertFails(getDoc(doc(instBFs, 'students', stuVerified))); // cross-institution denied

    // Storage fail-closed checks
    await assertFails(instASt.ref(`resumes/${stuMissing}/cv.pdf`).getDownloadURL());
    await assertFails(instASt.ref(`resumes/${stuPending}/cv.pdf`).getDownloadURL());
    await assertFails(instASt.ref(`resumes/${stuRevoked}/cv.pdf`).getDownloadURL());
    await assertSucceeds(instASt.ref(`resumes/${stuVerified}/cv.pdf`).getDownloadURL());

    // Cloud Functions fail-closed checks
    await signInAs(instA, { role: 'INSTITUTION', institutionId: instA });
    const fns = getFunctions(app as any);
    const verifyCred = httpsCallable(fns, 'verifyStudentCredential');
    const getAnalytics = httpsCallable(fns, 'getInstitutionAnalytics');

    await expect(verifyCred({ studentUid: stuMissing, certificationId: 'cert_missing' })).rejects.toThrow();
    await expect(verifyCred({ studentUid: stuRevoked, certificationId: 'cert_revoked' })).rejects.toThrow();
    await expect(verifyCred({ studentUid: stuVerified, certificationId: 'cert_verified' })).resolves.toMatchObject({
      data: { success: true },
    });

    const analyticsRes: any = await getAnalytics({});
    expect(analyticsRes.data.success).toBe(true);
    // Only the 1 VERIFIED student should be counted (missing, pending, revoked excluded)
    expect(analyticsRes.data.data.overview.totalStudents).toBe(1);
  }, 45000);

  it('Stage 1A Migration: migrateLegacyAffiliations dry-run + idempotent apply never auto-verifies self-declared links', async () => {
    await Promise.all([
      adminDb.collection('students').doc('stu_leg_missing').set({
        uid: 'stu_leg_missing',
        institutionId: 'inst_iit_d',
        institutionName: 'IIT Demo',
      }),
      adminDb.collection('students').doc('stu_leg_verified').set({
        uid: 'stu_leg_verified',
        institutionId: 'inst_iit_d',
        institutionAffiliationStatus: 'VERIFIED',
      }),
      adminDb.collection('students').doc('stu_leg_revoked').set({
        uid: 'stu_leg_revoked',
        institutionId: 'inst_iit_d',
        institutionAffiliationStatus: 'REVOKED',
      }),
    ]);

    const dryReport = await migrateLegacyAffiliations(adminDb, { apply: false });
    expect(dryReport.dryRun).toBe(true);
    expect(dryReport.totals.reclassifiedToUnverified).toBe(1);
    expect(dryReport.totals.alreadyVerified).toBe(1);

    const applyReport = await migrateLegacyAffiliations(adminDb, { apply: true });
    expect(applyReport.dryRun).toBe(false);
    expect(applyReport.totals.appliedUpdates).toBe(2);

    const migratedMissing = (await adminDb.collection('students').doc('stu_leg_missing').get()).data();
    expect(migratedMissing.institutionId).toBe('');
    expect(migratedMissing.declaredInstitutionId).toBe('inst_iit_d');
    expect(migratedMissing.institutionAffiliationStatus).toBe('UNVERIFIED');

    const verifiedUntouched = (await adminDb.collection('students').doc('stu_leg_verified').get()).data();
    expect(verifiedUntouched.institutionId).toBe('inst_iit_d');
    expect(verifiedUntouched.institutionAffiliationStatus).toBe('VERIFIED');

    const revokedCleared = (await adminDb.collection('students').doc('stu_leg_revoked').get()).data();
    expect(revokedCleared.institutionId).toBe('');
    expect(revokedCleared.institutionAffiliationStatus).toBe('REVOKED');

    // Idempotent second run
    const secondRun = await migrateLegacyAffiliations(adminDb, { apply: true });
    expect(secondRun.totals.appliedUpdates).toBe(0);
  }, 20000);

  it('Stage 1B: adminApproveOrganizationAccount & adminSetUserAccountStatus sync differing organizationRecordId and reject foreign ownership', async () => {
    const coordUid = 'uid_coord_diff';
    const otherUid = 'uid_coord_other';
    const orgDocId = 'inst_iit_canonical_doc';
    const foreignOrgDocId = 'inst_foreign_doc';

    await adminAuth.createUser({ uid: coordUid });
    await adminAuth.createUser({ uid: otherUid });
    await adminDb.collection('users').doc(coordUid).set({
      role: 'INSTITUTION',
      approvalStatus: 'PENDING',
      status: 'PENDING',
    });
    await adminDb.collection('institutions').doc(orgDocId).set({
      userId: coordUid,
      name: 'Canonical Tech Institute',
      status: 'PENDING_APPROVAL',
    });
    await adminDb.collection('institutions').doc(foreignOrgDocId).set({
      userId: otherUid,
      name: 'Foreign Owned Institute',
      status: 'PENDING_APPROVAL',
    });

    await signInAs(AUTHORIZED_ADMIN_UID, { role: 'ADMIN', admin: true, platformAdmin: true });
    const fns = getFunctions(app as any);
    const approveOrg = httpsCallable(fns, 'adminApproveOrganizationAccount');
    const setStatus = httpsCallable(fns, 'adminSetUserAccountStatus');

    // Foreign ownership mismatch must fail
    await expect(
      approveOrg({
        targetUid: coordUid,
        role: 'INSTITUTION',
        organizationRecordId: foreignOrgDocId,
        decision: 'APPROVED',
      })
    ).rejects.toThrow();

    // Valid differing organizationRecordId approval succeeds and updates exact doc + user + claims
    const res: any = await approveOrg({
      targetUid: coordUid,
      role: 'INSTITUTION',
      organizationRecordId: orgDocId,
      decision: 'APPROVED',
      reason: 'Accreditation checked',
    });
    expect(res.data.success).toBe(true);
    expect(res.data.organizationRecordId).toBe(orgDocId);
    expect(res.data.profileDocId).toBe(orgDocId);
    expect(res.data.claimsSynced).toBe(true);

    const orgDocAfter = (await adminDb.collection('institutions').doc(orgDocId).get()).data();
    expect(orgDocAfter.status).toBe('APPROVED');
    expect(orgDocAfter.verified).toBe(true);

    const userAfter = (await adminDb.collection('users').doc(coordUid).get()).data();
    expect(userAfter.institutionId).toBe(orgDocId);
    expect(userAfter.organizationRecordId).toBe(orgDocId);

    const authUser = await adminAuth.getUser(coordUid);
    expect(authUser.customClaims).toEqual({ role: 'INSTITUTION', institutionId: orgDocId });

    // Suspend via targetUid + organizationRecordId must update the exact canonical org doc too
    const suspRes: any = await setStatus({
      targetUid: coordUid,
      status: 'SUSPENDED',
      reason: 'Audit hold',
      organizationType: 'INSTITUTION',
      organizationRecordId: orgDocId,
    });
    expect(suspRes.data.success).toBe(true);
    expect(suspRes.data.organizationRecordId).toBe(orgDocId);

    const orgSuspended = (await adminDb.collection('institutions').doc(orgDocId).get()).data();
    expect(orgSuspended.status).toBe('SUSPENDED');
    expect(orgSuspended.verified).toBe(false);
  }, 45000);
});

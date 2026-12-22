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
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { app, auth } from '../lib/firebase';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';

const require = createRequire(import.meta.url);
const admin = require('../../functions/node_modules/firebase-admin');
const {
  runResumePathMigration,
  revokeLegacyResumeTokens,
} = require('../../scripts/migrate_legacy_resume_paths.cjs');
const { runStorageGrantsBackfill } = require('../../scripts/backfill_storage_access_grants.cjs');
const { generateStaleOrgClaimsReport } = require('../../scripts/audit_stale_org_claims.cjs');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-skillbridge';
const BUCKET_NAME = `${PROJECT_ID}.appspot.com`;
const hasAllEmulators = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST &&
    process.env.FIREBASE_AUTH_EMULATOR_HOST &&
    process.env.FIREBASE_STORAGE_EMULATOR_HOST
);

const describeIfEmulators = hasAllEmulators ? describe : describe.skip;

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

async function clearStoragePrefix(prefix: string) {
  const [files] = await adminStorageBucket.getFiles({ prefix });
  await Promise.all(files.map((f: any) => f.delete({ ignoreNotFound: true })));
}

async function clearAuthUsers() {
  const list = await adminAuth.listUsers(1000);
  if (list.users.length > 0) {
    await adminAuth.deleteUsers(list.users.map((u: any) => u.uid));
  }
}

async function resetEnvironment() {
  await Promise.all([
    clearCollection('users'),
    clearCollection('students'),
    clearCollection('industries'),
    clearCollection('institutions'),
    clearCollection('opportunities'),
    clearCollection('applications'),
    clearCollection('certifications'),
    clearCollection('storageAccessGrants'),
    clearCollection('auditLogs'),
    clearCollection('notifications'),
    clearStoragePrefix('resumes/'),
    clearStoragePrefix('portfolio/'),
    clearStoragePrefix('messageAttachments/'),
  ]);
  await clearAuthUsers();
}

async function signInAs(uid: string, claims: Record<string, unknown> = {}) {
  try {
    await adminAuth.createUser({ uid });
  } catch {
    // user already exists
  }
  await adminAuth.setCustomUserClaims(uid, claims);
  const customToken = await adminAuth.createCustomToken(uid, claims);
  if (!auth) throw new Error('Client Firebase Auth not initialized');
  await signInWithCustomToken(auth, customToken);
}

describe('Authenticated Private File Downloads (No getDownloadURL Fallback)', () => {
  it('openProtectedStorageFile uses authenticated getBlob and never falls back to getDownloadURL', async () => {
    vi.resetModules();
    const getBlobMock = vi.fn().mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    const getDownloadUrlMock = vi.fn().mockResolvedValue('https://example.com/leaked-token');
    const refMock = vi.fn((_st: unknown, path: string) => ({ fullPath: path }));

    vi.doMock('firebase/storage', async () => {
      const actual = await vi.importActual<typeof import('firebase/storage')>('firebase/storage');
      return {
        ...actual,
        getBlob: getBlobMock,
        getDownloadURL: getDownloadUrlMock,
        ref: refMock,
      };
    });
    vi.doMock('../lib/firebase', () => ({ storage: { mock: true } }));

    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    const windowOpenMock = vi.fn();
    vi.stubGlobal('window', {
      open: windowOpenMock,
      setTimeout: globalThis.setTimeout.bind(globalThis),
    });
    URL.createObjectURL = vi.fn(() => 'blob:synthetic-auth-url');
    URL.revokeObjectURL = vi.fn();

    try {
      const { openProtectedStorageFile } = await import('../lib/storageFileHelper');
      await openProtectedStorageFile({
        storagePath: 'resumes/stu_1/cv.pdf',
        fallbackUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/resumes%2Fstu_1%2Fcv.pdf?token=bad',
      });

      expect(getBlobMock).toHaveBeenCalledTimes(1);
      expect(getDownloadUrlMock).not.toHaveBeenCalled();
      expect(windowOpenMock).toHaveBeenCalledWith('blob:synthetic-auth-url', '_blank', 'noopener,noreferrer');

      // When getBlob rejects (e.g. permission denied), it MUST reject without falling back to getDownloadURL or fallbackUrl
      getBlobMock.mockRejectedValueOnce(new Error('storage/unauthorized'));
      await expect(
        openProtectedStorageFile({
          storagePath: 'resumes/stu_1/cv.pdf',
          fallbackUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/resumes%2Fstu_1%2Fcv.pdf?token=bad',
        })
      ).rejects.toThrow(/unauthorized/);
      expect(getDownloadUrlMock).not.toHaveBeenCalled();
    } finally {
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
      vi.unstubAllGlobals();
      vi.doUnmock('firebase/storage');
      vi.doUnmock('../lib/firebase');
      vi.resetModules();
    }
  });
});

describeIfEmulators('Security Rollout Blockers Migration, Backfill & Org Enforcement (Emulators)', () => {
  beforeAll(async () => {
    const existing = admin.apps.find((a: any) => a.name === 'rollout-blockers-admin');
    adminApp =
      existing ||
      admin.initializeApp(
        {
          projectId: PROJECT_ID,
          storageBucket: BUCKET_NAME,
        },
        'rollout-blockers-admin'
      );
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
    await resetEnvironment();
  }, 20000);

  afterAll(async () => {
    if (auth?.currentUser) await signOut(auth);
    await resetEnvironment();
    if (rulesEnv) await rulesEnv.cleanup();
    if (adminApp) await adminApp.delete();
  }, 20000);

  it('migrates valid legacy Firebase resume URLs (dry-run then apply), flags unsafe URLs, and revokes tokens ONLY in explicit step', async () => {
    const stu1 = 'stu_mig_1';
    const stu2 = 'stu_mig_2';
    const obj1 = `resumes/${stu1}/legacy_cv.pdf`;
    const obj2 = `resumes/${stu2}/other_cv.pdf`;
    const objPortfolio = `portfolio/${stu1}/demo.pdf`;

    await adminStorageBucket.file(obj1).save(Buffer.from('%PDF-1.4-cv1'), {
      contentType: 'application/pdf',
      metadata: { metadata: { firebaseStorageDownloadTokens: 'tok-synthetic-1' } },
    });
    await adminStorageBucket.file(obj2).save(Buffer.from('%PDF-1.4-cv2'), {
      contentType: 'application/pdf',
      metadata: { metadata: { firebaseStorageDownloadTokens: 'tok-synthetic-2' } },
    });
    await adminStorageBucket.file(objPortfolio).save(Buffer.from('%PDF-1.4-port'), {
      contentType: 'application/pdf',
      metadata: { metadata: { firebaseStorageDownloadTokens: 'tok-synthetic-3' } },
    });

    const host = process.env.FIREBASE_STORAGE_EMULATOR_HOST || '127.0.0.1:9199';
    const validUrl1 = `http://${host}/v0/b/${BUCKET_NAME}/o/${encodeURIComponent(obj1)}?alt=media&token=tok-synthetic-1`;
    const crossStudentUrl = `http://${host}/v0/b/${BUCKET_NAME}/o/${encodeURIComponent(obj2)}?alt=media&token=tok-synthetic-2`;
    const wrongPrefixUrl = `http://${host}/v0/b/${BUCKET_NAME}/o/${encodeURIComponent(objPortfolio)}?alt=media&token=tok-synthetic-3`;
    const missingObjUrl = `http://${host}/v0/b/${BUCKET_NAME}/o/${encodeURIComponent(`resumes/${stu1}/missing.pdf`)}?alt=media&token=tok-missing`;

    await Promise.all([
      adminDb.collection('students').doc(stu1).set({ uid: stu1, resumeUrl: validUrl1 }),
      adminDb.collection('applications').doc('app_valid').set({ studentId: stu1, industryId: 'ind_1', resumeUrl: validUrl1, status: 'APPLIED' }),
      adminDb.collection('applications').doc('app_external').set({ studentId: stu1, industryId: 'ind_1', resumeUrl: 'https://untrusted.example/cv.pdf', status: 'APPLIED' }),
      adminDb.collection('applications').doc('app_cross').set({ studentId: stu1, industryId: 'ind_1', resumeUrl: crossStudentUrl, status: 'APPLIED' }),
      adminDb.collection('applications').doc('app_prefix').set({ studentId: stu1, industryId: 'ind_1', resumeUrl: wrongPrefixUrl, status: 'APPLIED' }),
      adminDb.collection('applications').doc('app_missing').set({ studentId: stu1, industryId: 'ind_1', resumeUrl: missingObjUrl, status: 'APPLIED' }),
    ]);

    // 1. Dry-run migration: previews mappings & flags unsafe URLs without mutating docs or leaking raw tokens
    const dryReport = await runResumePathMigration(adminDb, adminStorageBucket, {
      apply: false,
      expectedBucket: BUCKET_NAME,
    });
    expect(dryReport.dryRun).toBe(true);
    expect(dryReport.collections.students.mappableVerified).toBe(1);
    expect(dryReport.collections.applications.mappableVerified).toBe(1);
    expect(dryReport.collections.applications.updated).toBe(0);
    expect(dryReport.flaggedCount).toBe(4);
    expect(JSON.stringify(dryReport)).not.toContain('tok-synthetic-1');
    expect(JSON.stringify(dryReport)).not.toContain('tok-synthetic-2');
    expect((await adminDb.collection('applications').doc('app_valid').get()).data()?.resumeStoragePath).toBeUndefined();

    // 2. Apply migration: populates resumeStoragePath & strips tokenized resumeUrl on safe docs only
    const applyReport = await runResumePathMigration(adminDb, adminStorageBucket, {
      apply: true,
      expectedBucket: BUCKET_NAME,
    });
    expect(applyReport.dryRun).toBe(false);
    expect(applyReport.collections.students.updated).toBe(1);
    expect(applyReport.collections.applications.updated).toBe(1);
    expect(applyReport.flaggedCount).toBe(4);

    const migratedApp = (await adminDb.collection('applications').doc('app_valid').get()).data();
    expect(migratedApp?.resumeStoragePath).toBe(obj1);
    expect(migratedApp?.resumeUrl).toBeUndefined();

    // Flagged records remain untouched
    const crossApp = (await adminDb.collection('applications').doc('app_cross').get()).data();
    expect(crossApp?.resumeStoragePath).toBeUndefined();

    // Rerunnable idempotency check
    const rerunReport = await runResumePathMigration(adminDb, adminStorageBucket, {
      apply: true,
      expectedBucket: BUCKET_NAME,
    });
    expect(rerunReport.collections.applications.updated).toBe(0);
    expect(rerunReport.collections.applications.alreadyMigrated).toBe(1);

    // 3. Token revocation requires explicit confirmRevokeTokens=true; without it, stays dry-run
    const blockedRevoke = await revokeLegacyResumeTokens(adminDb, adminStorageBucket, {
      apply: true,
      confirmRevokeTokens: false,
    });
    expect(blockedRevoke.dryRun).toBe(true);
    expect(blockedRevoke.tokensFound).toBe(1);
    expect(blockedRevoke.tokensRevoked).toBe(0);

    // 4. Explicit revocation removes token metadata from obj1 only (never touches unmigrated obj2)
    const explicitRevoke = await revokeLegacyResumeTokens(adminDb, adminStorageBucket, {
      apply: true,
      confirmRevokeTokens: true,
    });
    expect(explicitRevoke.dryRun).toBe(false);
    expect(explicitRevoke.tokensRevoked).toBe(1);

    const [meta1] = await adminStorageBucket.file(obj1).getMetadata();
    const [meta2] = await adminStorageBucket.file(obj2).getMetadata();
    expect(meta1.metadata?.firebaseStorageDownloadTokens).toBeFalsy();
    expect(meta2.metadata?.firebaseStorageDownloadTokens).toBe('tok-synthetic-2');

    // Legacy tokenized URL for obj1 is now rejected with 403
    const legacyFetchAfterRevoke = await fetch(validUrl1);
    expect(legacyFetchAfterRevoke.status).toBe(403);
  }, 25000);

  it('backfills storageAccessGrants idempotently and preserves access when at least one student-recruiter app qualifies', async () => {
    await Promise.all([
      adminDb.collection('applications').doc('stuA_opp1').set({ studentId: 'stuA', industryId: 'ind1', status: 'WITHDRAWN' }),
      adminDb.collection('applications').doc('stuA_opp2').set({ studentId: 'stuA', industryId: 'ind1', status: 'SHORTLISTED' }),
      adminDb.collection('applications').doc('stuB_opp3').set({ studentId: 'stuB', industryId: 'ind2', status: 'REJECTED' }),
      adminDb.collection('applications').doc('stuC_opp4').set({ studentId: 'stuC', industryId: 'ind3', status: 'APPLIED' }),
      adminDb.collection('applications').doc('malformed_app').set({ status: 'APPLIED' }),
      // Stale grants that should be removed
      adminDb.collection('storageAccessGrants').doc('stuB_ind2').set({ studentId: 'stuB', industryId: 'ind2', active: true }),
      adminDb.collection('storageAccessGrants').doc('stuOrphan_indOrphan').set({ studentId: 'stuOrphan', industryId: 'indOrphan', active: true }),
    ]);

    const drySummary = await runStorageGrantsBackfill(adminDb, { apply: false });
    expect(drySummary.dryRun).toBe(true);
    expect(drySummary.multiAppPairsWithMixedStatusPreserved).toBe(1);
    expect(drySummary.eligiblePairs).toBe(2);
    expect(drySummary.upserted).toBe(2);
    expect(drySummary.deleted).toBe(2);
    expect(drySummary.flaggedInvalidApplicationsCount).toBe(1);

    // Apply backfill
    const applySummary = await runStorageGrantsBackfill(adminDb, { apply: true });
    expect(applySummary.dryRun).toBe(false);
    expect(applySummary.upserted).toBe(2);
    expect(applySummary.deleted).toBe(2);

    const preservedGrant = await adminDb.collection('storageAccessGrants').doc('stuA_ind1').get();
    expect(preservedGrant.exists).toBe(true);
    expect(preservedGrant.data()?.active).toBe(true);
    expect(preservedGrant.data()?.eligibleApplicationIds).toEqual(['stuA_opp2']);

    expect((await adminDb.collection('storageAccessGrants').doc('stuC_ind3').get()).exists).toBe(true);
    expect((await adminDb.collection('storageAccessGrants').doc('stuB_ind2').get()).exists).toBe(false);
    expect((await adminDb.collection('storageAccessGrants').doc('stuOrphan_indOrphan').get()).exists).toBe(false);

    // Rerun check: completely idempotent
    const rerunSummary = await runStorageGrantsBackfill(adminDb, { apply: true });
    expect(rerunSummary.upserted).toBe(0);
    expect(rerunSummary.deleted).toBe(0);
    expect(rerunSummary.unchanged).toBe(2);

    // Also verify Cloud Function withdrawal preserves grant while another active application remains
    const fns = getFunctions(app as any);
    const createApp = httpsCallable(fns, 'createApplicationAuthoritative');
    const withdrawApp = httpsCallable(fns, 'withdrawApplicationAuthoritative');

    await Promise.all([
      adminDb.collection('users').doc('stu_live').set({ role: 'STUDENT', approvalStatus: 'APPROVED' }),
      adminDb.collection('students').doc('stu_live').set({ uid: 'stu_live', fullName: 'Live Student', skills: [] }),
      adminDb.collection('opportunities').doc('opp_l1').set({ id: 'opp_l1', industryId: 'ind_live', status: 'PUBLISHED', title: 'Role 1', type: 'INTERNSHIP', requiredSkills: [] }),
      adminDb.collection('opportunities').doc('opp_l2').set({ id: 'opp_l2', industryId: 'ind_live', status: 'PUBLISHED', title: 'Role 2', type: 'INTERNSHIP', requiredSkills: [] }),
    ]);

    await signInAs('stu_live', { role: 'STUDENT' });
    const app1: any = await createApp({ opportunityId: 'opp_l1' });
    const app2: any = await createApp({ opportunityId: 'opp_l2' });
    expect((await adminDb.collection('storageAccessGrants').doc('stu_live_ind_live').get()).exists).toBe(true);

    // Withdraw app1 while app2 remains APPLIED -> grant stays active
    await withdrawApp({ applicationId: app1.data.applicationId });
    const grantMid = await adminDb.collection('storageAccessGrants').doc('stu_live_ind_live').get();
    expect(grantMid.exists).toBe(true);
    expect(grantMid.data()?.active).toBe(true);

    // Withdraw final qualifying app2 -> grant is removed
    await withdrawApp({ applicationId: app2.data.applicationId });
    const grantEnd = await adminDb.collection('storageAccessGrants').doc('stu_live_ind_live').get();
    expect(grantEnd.exists).toBe(false);
  }, 45000);

  it('audits stale org claims cleanly, lets admins approve pending orgs, and blocks pending/suspended org access', async () => {
    const instPendingClean = 'inst_pending_clean';
    const indPendingStale = 'ind_pending_stale';
    const instSuspendedStale = 'inst_suspended_stale';
    const indMissingScope = 'ind_missing_scope';
    const fakeAdminUid = 'not_an_admin_uid';
    const stuAff = 'stu_org_check';

    await adminAuth.createUser({ uid: AUTHORIZED_ADMIN_UID, email: 'admin.synth@example.com' });
    await adminAuth.setCustomUserClaims(AUTHORIZED_ADMIN_UID, { role: 'ADMIN', admin: true, platformAdmin: true });

    await adminAuth.createUser({ uid: instPendingClean, email: 'inst.pending@example.com' });
    await adminAuth.createUser({ uid: indPendingStale, email: 'ind.stale@example.com' });
    await adminAuth.setCustomUserClaims(indPendingStale, { role: 'INDUSTRY', industryId: indPendingStale });

    await adminAuth.createUser({ uid: instSuspendedStale, email: 'inst.suspended@example.com' });
    await adminAuth.setCustomUserClaims(instSuspendedStale, { role: 'INSTITUTION', institutionId: instSuspendedStale });

    await adminAuth.createUser({ uid: indMissingScope, email: 'ind.noscope@example.com' });
    await adminAuth.setCustomUserClaims(indMissingScope, { role: 'INDUSTRY' });

    await adminAuth.createUser({ uid: fakeAdminUid, email: 'fake.admin@example.com' });
    await adminAuth.setCustomUserClaims(fakeAdminUid, { role: 'ADMIN', admin: true });

    await Promise.all([
      adminDb.collection('users').doc(instPendingClean).set({ role: 'INSTITUTION', approvalStatus: 'PENDING' }),
      adminDb.collection('institutions').doc(instPendingClean).set({ userId: instPendingClean, name: 'Pending College', status: 'PENDING_APPROVAL' }),

      adminDb.collection('users').doc(indPendingStale).set({ role: 'INDUSTRY', approvalStatus: 'PENDING' }),
      adminDb.collection('industries').doc(indPendingStale).set({ userId: indPendingStale, companyName: 'Pending Corp', status: 'PENDING_APPROVAL' }),

      adminDb.collection('users').doc(instSuspendedStale).set({ role: 'INSTITUTION', approvalStatus: 'SUSPENDED', status: 'SUSPENDED', institutionId: instSuspendedStale }),
      adminDb.collection('institutions').doc(instSuspendedStale).set({ userId: instSuspendedStale, name: 'Suspended College', status: 'SUSPENDED' }),

      adminDb.collection('users').doc(indMissingScope).set({ role: 'INDUSTRY', approvalStatus: 'APPROVED', industryId: indMissingScope }),
      adminDb.collection('industries').doc(indMissingScope).set({ userId: indMissingScope, companyName: 'Approved Corp', status: 'APPROVED' }),

      adminDb.collection('students').doc(stuAff).set({ uid: stuAff, institutionId: instPendingClean, institutionAffiliationStatus: 'VERIFIED', fullName: 'Pending College Student' }),
      adminDb.collection('students').doc('stu_susp').set({ uid: 'stu_susp', institutionId: instSuspendedStale, institutionAffiliationStatus: 'VERIFIED', fullName: 'Suspended College Student' }),
    ]);

    await adminStorageBucket.file(`resumes/${stuAff}/cv.pdf`).save(Buffer.from('%PDF-1.4-aff'), { contentType: 'application/pdf' });
    await adminStorageBucket.file('resumes/stu_susp/cv.pdf').save(Buffer.from('%PDF-1.4-susp'), { contentType: 'application/pdf' });

    // 1. Dry-run stale org claims audit
    const report = await generateStaleOrgClaimsReport(adminDb, adminAuth);
    expect(report.dryRun).toBe(true);
    expect(report.totals.pendingAdminApprovalCount).toBe(1);
    expect(report.totals.staleOrMismatchedFindings).toBe(4);
    expect(report.findings.map((f: any) => `${f.uid}:${f.findingCode}`).sort()).toEqual([
      `${indMissingScope}:MISSING_OR_MISMATCHED_ORG_SCOPE_CLAIM`,
      `${indPendingStale}:UNAPPROVED_ORG_WITH_ACTIVE_CLAIM`,
      `${instSuspendedStale}:UNAPPROVED_ORG_WITH_ACTIVE_CLAIM`,
      `${fakeAdminUid}:UNAUTHORIZED_ADMIN_CLAIM`,
    ].sort());
    // PII / email redaction check
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('example.com');

    const fns = getFunctions(app as any);
    const syncRole = httpsCallable(fns, 'syncUserRoleClaim');
    const getAnalytics = httpsCallable(fns, 'getInstitutionAnalytics');
    const searchOpps = httpsCallable(fns, 'searchOpportunities');
    const approveOrg = httpsCallable(fns, 'adminApproveOrganizationAccount');

    // 2. Pending org CANNOT obtain claims via syncUserRoleClaim or access protected functions/rules (even with stale claims)
    await signInAs(instPendingClean, {});
    await expect(syncRole({})).rejects.toThrow();

    await signInAs(indPendingStale, { role: 'INDUSTRY', industryId: indPendingStale });
    await expect(searchOpps({})).rejects.toThrow();

    const dbPendingInd = rulesEnv.authenticatedContext(indPendingStale, { role: 'INDUSTRY' }).firestore();
    await assertFails(setDoc(doc(dbPendingInd, 'opportunities', 'opp_blocked'), { industryId: indPendingStale, title: 'Blocked', status: 'PUBLISHED' }));

    // 3. Suspended org CANNOT obtain or use approved-role access in Functions, Firestore, or Storage rules
    await signInAs(instSuspendedStale, { role: 'INSTITUTION', institutionId: instSuspendedStale });
    await expect(syncRole({})).rejects.toThrow();
    await expect(getAnalytics({})).rejects.toThrow();

    const dbSuspendedInst = rulesEnv.authenticatedContext(instSuspendedStale, { role: 'INSTITUTION', institutionId: instSuspendedStale }).firestore();
    const stSuspendedInst = rulesEnv.authenticatedContext(instSuspendedStale, { role: 'INSTITUTION', institutionId: instSuspendedStale }).storage(`gs://${BUCKET_NAME}`);
    await assertFails(getDoc(doc(dbSuspendedInst, 'students', 'stu_susp')));
    await assertFails(stSuspendedInst.ref('resumes/stu_susp/cv.pdf').getDownloadURL());

    // 4. Platform Admin approves instPendingClean -> succeeds and unlocks approved-role access
    await signInAs(AUTHORIZED_ADMIN_UID, { role: 'ADMIN', admin: true, platformAdmin: true });
    const approvalRes: any = await approveOrg({
      targetUid: instPendingClean,
      role: 'INSTITUTION',
      decision: 'APPROVED',
      organizationRecordId: instPendingClean,
    });
    expect(approvalRes.data.success).toBe(true);
    expect(approvalRes.data.decision).toBe('APPROVED');

    const approvedAuthUser = await adminAuth.getUser(instPendingClean);
    expect(approvedAuthUser.customClaims).toEqual({
      role: 'INSTITUTION',
      institutionId: instPendingClean,
    });

    await signInAs(instPendingClean, { role: 'INSTITUTION', institutionId: instPendingClean });
    const analyticsAfterApprove: any = await getAnalytics({});
    expect(analyticsAfterApprove.data.data.institutionId).toBe(instPendingClean);
    expect(analyticsAfterApprove.data.data.overview.totalStudents).toBe(1);

    const dbApprovedInst = rulesEnv.authenticatedContext(instPendingClean, { role: 'INSTITUTION', institutionId: instPendingClean }).firestore();
    const stApprovedInst = rulesEnv.authenticatedContext(instPendingClean, { role: 'INSTITUTION', institutionId: instPendingClean }).storage(`gs://${BUCKET_NAME}`);
    await assertSucceeds(getDoc(doc(dbApprovedInst, 'students', stuAff)));
    await assertSucceeds(stApprovedInst.ref(`resumes/${stuAff}/cv.pdf`).getDownloadURL());
  }, 120000);
});

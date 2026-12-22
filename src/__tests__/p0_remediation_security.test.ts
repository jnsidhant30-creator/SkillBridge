import { createRequire } from 'module';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { app, auth } from '../lib/firebase';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';
import { sanitizeExternalUrl } from '../lib/urlSafety';

const require = createRequire(import.meta.url);
const admin = require('../../functions/node_modules/firebase-admin');
const fnExports = require('../../functions/lib/index.js');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-skillbridge';
const hasEmulators = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST
);
const describeIfEmulators = hasEmulators ? describe : describe.skip;

describe('P0 URL Safety & Legacy Gamification Export Removal', () => {
  it('removes legacy gamification callables from active functions exports', () => {
    for (const removed of [
      'adminCreateSeason',
      'adminUpdateSeasonStatus',
      'setActiveTitle',
      'joinTournament',
      'startTournament',
    ]) {
      expect(fnExports[removed]).toBeUndefined();
    }
  });

  it('sanitizeExternalUrl accepts safe http/https URLs and rejects unsafe/malformed schemes', () => {
    expect(sanitizeExternalUrl('https://example.org/cert/123')).toBe('https://example.org/cert/123');
    expect(sanitizeExternalUrl('http://example.org/demo')).toBe('http://example.org/demo');
    expect(sanitizeExternalUrl('example.edu', true)).toBe('https://example.edu/');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('javascript:alert(1)', true)).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeExternalUrl('file:///etc/passwd')).toBeNull();
    expect(sanitizeExternalUrl('https://user:pass@example.com/path')).toBeNull();
    expect(sanitizeExternalUrl('not a url')).toBeNull();
    expect(sanitizeExternalUrl('https://example.com/' + 'a'.repeat(2100))).toBeNull();
    expect(sanitizeExternalUrl('')).toBeNull();
    expect(sanitizeExternalUrl(null)).toBeNull();
  });
});

let adminApp: any;
let adminDb: any;
let adminAuth: any;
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

async function resetEnv() {
  await Promise.all([
    clearCollection('users'),
    clearCollection('students'),
    clearCollection('industries'),
    clearCollection('institutions'),
    clearCollection('opportunities'),
    clearCollection('applications'),
    clearCollection('certifications'),
    clearCollection('projects'),
    clearCollection('publicPassports'),
    clearCollection('institutionRequests'),
    clearCollection('storageAccessGrants'),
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
  if (!auth) throw new Error('Client Firebase Auth not initialized');
  await signInWithCustomToken(auth, customToken);
}

describeIfEmulators('P0 Security Remediation Regression Suite (Emulators)', () => {
  beforeAll(async () => {
    const existing = admin.apps.find((a: any) => a.name === 'p0-rem-admin');
    adminApp = existing || admin.initializeApp({ projectId: PROJECT_ID }, 'p0-rem-admin');
    adminDb = admin.firestore(adminApp);
    adminAuth = admin.auth(adminApp);
    rulesEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
    });
  }, 20000);

  beforeEach(async () => {
    if (auth?.currentUser) await signOut(auth);
    await resetEnv();
  }, 20000);

  afterAll(async () => {
    if (auth?.currentUser) await signOut(auth);
    await resetEnv();
    if (rulesEnv) await rulesEnv.cleanup();
    if (adminApp) await adminApp.delete();
  }, 20000);

  it('blocks self-minting STUDENT claims without users/{uid} and removes legacy syncUserRoleClaim fallback', async () => {
    const fns = getFunctions(app as any);
    const setRole = httpsCallable(fns, 'setUserRoleClaim');
    const syncRole = httpsCallable(fns, 'syncUserRoleClaim');

    const orphanUid = 'stu_orphan_claim';
    await adminDb.collection('students').doc(orphanUid).set({ uid: orphanUid, fullName: 'No User Doc' });

    await signInAs(orphanUid, {});
    await expect(setRole({ targetUid: orphanUid, role: 'STUDENT' })).rejects.toThrow();
    await expect(syncRole({})).rejects.toThrow();

    // Suspended student cannot self-mint or sync
    const suspendedUid = 'stu_susp_claim';
    await adminDb.collection('users').doc(suspendedUid).set({
      role: 'STUDENT',
      approvalStatus: 'APPROVED',
      status: 'SUSPENDED',
    });
    await adminDb.collection('students').doc(suspendedUid).set({ uid: suspendedUid, fullName: 'Suspended' });
    await signInAs(suspendedUid, {});
    await expect(setRole({ targetUid: suspendedUid, role: 'STUDENT' })).rejects.toThrow();
    await expect(syncRole({})).rejects.toThrow();

    // Legitimate approved active student succeeds
    const validUid = 'stu_valid_claim';
    await adminDb.collection('users').doc(validUid).set({
      role: 'STUDENT',
      approvalStatus: 'APPROVED',
      status: 'ACTIVE',
    });
    await adminDb.collection('students').doc(validUid).set({ uid: validUid, fullName: 'Valid' });
    await signInAs(validUid, {});
    const res: any = await syncRole({});
    expect(res.data.success).toBe(true);
    expect(res.data.role).toBe('STUDENT');
  }, 45000);

  it('enforces authoritative org approval, role mismatch denial, suspension auth disable + token revocation, and blocks stale tokens', async () => {
    const fns = getFunctions(app as any);
    const approveOrg = httpsCallable(fns, 'adminApproveOrganizationAccount');
    const setStatus = httpsCallable(fns, 'adminSetUserAccountStatus');

    const instUid = 'inst_p0_1';
    const stuUid = 'stu_p0_role_mismatch';
    await adminAuth.createUser({ uid: instUid });
    await adminAuth.createUser({ uid: stuUid });
    await adminDb.collection('users').doc(instUid).set({ role: 'INSTITUTION', approvalStatus: 'PENDING', status: 'PENDING' });
    await adminDb.collection('institutions').doc(instUid).set({ userId: instUid, name: 'P0 College', status: 'PENDING_APPROVAL' });
    await adminDb.collection('users').doc(stuUid).set({ role: 'STUDENT', approvalStatus: 'APPROVED', status: 'ACTIVE' });
    await adminDb.collection('opportunities').doc('opp_p0_pub').set({ id: 'opp_p0_pub', status: 'PUBLISHED', title: 'Pub Role' });

    // Non-admin cannot invoke adminApproveOrganizationAccount or adminSetUserAccountStatus
    await signInAs(stuUid, { role: 'STUDENT' });
    await expect(approveOrg({ targetUid: instUid, role: 'INSTITUTION', decision: 'APPROVED' })).rejects.toThrow();
    await expect(setStatus({ targetUid: instUid, status: 'SUSPENDED', reason: 'Spoof attempt' })).rejects.toThrow();

    // Admin signs in
    await signInAs(AUTHORIZED_ADMIN_UID, { role: 'ADMIN', admin: true, platformAdmin: true });

    // Self-suspension denied
    await expect(setStatus({ targetUid: AUTHORIZED_ADMIN_UID, status: 'SUSPENDED', reason: 'Self' })).rejects.toThrow();

    // Role mismatch denied (STUDENT account cannot be approved as INSTITUTION)
    await expect(approveOrg({ targetUid: stuUid, role: 'INSTITUTION', decision: 'APPROVED' })).rejects.toThrow();

    // Legitimate org approval sets users doc, profile doc, custom claims, and audit log
    const apprRes: any = await approveOrg({
      targetUid: instUid,
      role: 'INSTITUTION',
      organizationRecordId: instUid,
      decision: 'APPROVED',
      reason: 'Verified accreditation',
    });
    expect(apprRes.data.success).toBe(true);
    expect(apprRes.data.claimsSynced).toBe(true);

    const instUser = await adminAuth.getUser(instUid);
    expect(instUser.customClaims).toMatchObject({ role: 'INSTITUTION', institutionId: instUid });
    const instUserDoc = (await adminDb.collection('users').doc(instUid).get()).data();
    expect(instUserDoc?.institutionId).toBe(instUid);
    expect(instUserDoc?.approvalStatus).toBe('APPROVED');

    // Suspend institution: disables Auth user, revokes tokens, updates users & institutions docs
    const suspRes: any = await setStatus({
      targetUid: instUid,
      status: 'SUSPENDED',
      reason: 'Compliance review',
      organizationType: 'INSTITUTION',
    });
    expect(suspRes.data.success).toBe(true);
    expect(suspRes.data.authSynced).toBe(true);
    const disabledInst = await adminAuth.getUser(instUid);
    expect(disabledInst.disabled).toBe(true);
    const suspendedOrgDoc = (await adminDb.collection('institutions').doc(instUid).get()).data();
    expect(suspendedOrgDoc?.status).toBe('SUSPENDED');
    expect(suspendedOrgDoc?.verified).toBe(false);

    // Even with a previously issued valid INSTITUTION token claim, Firestore denies protected writes/reads
    const staleInstCtx = rulesEnv.authenticatedContext(instUid, {
      role: 'INSTITUTION',
      institutionId: instUid,
    }).firestore();
    await assertFails(setDoc(doc(staleInstCtx, 'learningResources', 'lr_susp'), { title: 'Blocked', institutionId: instUid }));
  }, 60000);

  it('prevents students from self-assigning institutionId and restricts institutionRequests reads to owner/admin', async () => {
    const stuUid = 'stu_aff_spoof';
    const otherStuUid = 'stu_aff_other';
    const instUid = 'inst_aff_target';

    await adminDb.collection('users').doc(instUid).set({ role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instUid });
    await adminDb.collection('students').doc('stu_unverified_aff').set({
      uid: 'stu_unverified_aff',
      institutionId: instUid,
      institutionAffiliationStatus: 'UNVERIFIED',
    });
    await adminDb.collection('institutionRequests').doc('req_1').set({
      requestedByUid: stuUid,
      institutionName: 'Secret Request',
    });

    // Student cannot create student doc with forged institutionId
    const stuDb = rulesEnv.authenticatedContext(stuUid).firestore();
    await assertFails(
      (async () => {
        await setDoc(doc(stuDb, 'users', stuUid), { role: 'STUDENT', approvalStatus: 'APPROVED' });
        await setDoc(doc(stuDb, 'students', stuUid), { uid: stuUid, institutionId: instUid });
      })()
    );

    // Legitimate student creation with empty institutionId succeeds; later self-assigning institutionId fails
    await adminDb.collection('users').doc(stuUid).set({ role: 'STUDENT', approvalStatus: 'APPROVED' });
    await assertSucceeds(
      setDoc(doc(stuDb, 'students', stuUid), {
        uid: stuUid,
        fullName: 'Honest Student',
        institutionId: '',
        institutionName: 'IIT Demo',
        declaredInstitutionName: 'IIT Demo',
        declaredInstitutionId: instUid,
      })
    );
    await assertFails(updateDoc(doc(stuDb, 'students', stuUid), { institutionId: instUid }));
    await assertFails(updateDoc(doc(stuDb, 'students', stuUid), { institutionAffiliationStatus: 'VERIFIED' }));

    // Updating self-declared educational fields succeeds
    await assertSucceeds(
      updateDoc(doc(stuDb, 'students', stuUid), { declaredInstitutionName: 'IIT Updated' })
    );

    // Institution cannot read a student whose affiliation status is UNVERIFIED
    const instDb = rulesEnv.authenticatedContext(instUid, { role: 'INSTITUTION', institutionId: instUid }).firestore();
    await assertFails(getDoc(doc(instDb, 'students', 'stu_unverified_aff')));

    // institutionRequests privacy: owner & admin succeed; other user denied
    const otherDb = rulesEnv.authenticatedContext(otherStuUid).firestore();
    const adminDbClient = rulesEnv.authenticatedContext(AUTHORIZED_ADMIN_UID, { admin: true }).firestore();
    await assertSucceeds(getDoc(doc(stuDb, 'institutionRequests', 'req_1')));
    await assertFails(getDoc(doc(otherDb, 'institutionRequests', 'req_1')));
    await assertSucceeds(getDoc(doc(adminDbClient, 'institutionRequests', 'req_1')));
  }, 25000);

  it('rejects unsafe external and tokenized Storage resumeUrl on apply and strips unsafe URLs in publishPublicPassport', async () => {
    const fns = getFunctions(app as any);
    const createApp = httpsCallable(fns, 'createApplicationAuthoritative');
    const publishPassport = httpsCallable(fns, 'publishPublicPassport');

    const stuUid = 'stu_url_sec';
    await adminDb.collection('users').doc(stuUid).set({ role: 'STUDENT', approvalStatus: 'APPROVED', status: 'ACTIVE' });
    await adminDb.collection('students').doc(stuUid).set({
      uid: stuUid,
      fullName: 'URL Test Student',
      skills: [],
      projects: [{ title: 'Evil', description: 'Test', githubUrl: 'javascript:alert(1)', liveUrl: 'https://safe.example/demo' }],
    });
    await adminDb.collection('certifications').doc('cert_url_1').set({
      id: 'cert_url_1',
      studentId: stuUid,
      name: 'Verified Cert',
      issuingOrganization: 'Org',
      status: 'VERIFIED',
      credentialUrl: 'javascript:alert(2)',
    });
    await adminDb.collection('opportunities').doc('opp_url_1').set({
      id: 'opp_url_1',
      industryId: 'ind_url_1',
      status: 'PUBLISHED',
      title: 'Role',
      requiredSkills: [],
    });

    await signInAs(stuUid, { role: 'STUDENT' });

    await expect(
      createApp({ opportunityId: 'opp_url_1', resumeUrl: 'javascript:alert(1)' })
    ).rejects.toThrow();
    await expect(
      createApp({
        opportunityId: 'opp_url_1',
        resumeUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/resumes%2Fother%2Fcv.pdf?alt=media&token=leaked',
      })
    ).rejects.toThrow();

    const pubRes: any = await publishPassport({ isPublic: true });
    expect(pubRes.data.success).toBe(true);
    expect(pubRes.data.passport.projects[0].githubUrl).toBeNull();
    expect(pubRes.data.passport.projects[0].liveUrl).toBe('https://safe.example/demo');
    expect(pubRes.data.passport.verifiedCertifications[0].credentialUrl).toBeNull();
  }, 45000);
});

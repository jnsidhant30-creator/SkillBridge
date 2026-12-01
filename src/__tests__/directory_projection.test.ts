import { createRequire } from 'module';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { searchInstitutions } from '../services/institutionSearchService';
import { searchIndustryDirectory } from '../services/industryDirectoryService';
import { MentorshipService } from '../services/mentorshipService';

const require = createRequire(import.meta.url);
const { runDirectoryBackfill } = require('../../scripts/backfill_directory_projections.cjs');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-skillbridge';
const hasEmulators = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
const describeIfEmulator = hasEmulators ? describe : describe.skip;

let adminApp: ReturnType<typeof initializeApp>;
let adminDb: ReturnType<typeof getFirestore>;
let adminAuth: ReturnType<typeof getAuth>;

async function clearCollection(collectionName: string) {
  const snap = await adminDb.collection(collectionName).get();
  if (snap.empty) return;
  const batch = adminDb.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

async function resetDirectoryCollections() {
  await Promise.all([
    clearCollection('users'),
    clearCollection('institutions'),
    clearCollection('industries'),
    clearCollection('institutionDirectory'),
    clearCollection('industryDirectory'),
  ]);
}

async function waitForCondition<T>(
  fn: () => Promise<T | null | undefined>,
  predicate: (val: T | null | undefined) => boolean,
  timeoutMs: number = 10000
): Promise<T | null | undefined> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = await fn();
    if (predicate(val)) return val;
    await new Promise((r) => setTimeout(r, 150));
  }
  return fn();
}

async function signInAs(uid: string, role: string, claims: Record<string, unknown> = {}) {
  try {
    await adminAuth.createUser({ uid });
  } catch {
    // User already exists in emulator
  }
  await adminAuth.setCustomUserClaims(uid, { role, ...claims });
  const customToken = await adminAuth.createCustomToken(uid, { role, ...claims });
  if (!auth) throw new Error('Client Firebase Auth not initialized');
  await signInWithCustomToken(auth, customToken);
}

describeIfEmulator('Directory Projections, Security & Backfill (Emulators)', () => {
  beforeAll(async () => {
    const existing = getApps().find((a) => a.name === 'directory-test-admin');
    adminApp = existing || initializeApp({ projectId: PROJECT_ID }, 'directory-test-admin');
    adminDb = getFirestore(adminApp);
    adminAuth = getAuth(adminApp);
  });

  beforeEach(async () => {
    if (auth?.currentUser) {
      await signOut(auth);
    }
    await resetDirectoryCollections();
  });

  afterAll(async () => {
    if (auth?.currentUser) {
      await signOut(auth);
    }
    await resetDirectoryCollections();
    if (adminApp) {
      await deleteApp(adminApp);
    }
  });

  it(
    'syncs approved institutions to institutionDirectory via trigger without private fields, supports search, denies private reads to unrelated users, and removes on suspend/delete',
    async () => {
      const instUid = 'inst_proj_1';
      const studentUid = 'stu_searcher_1';

      await adminDb.collection('users').doc(instUid).set({ role: 'INSTITUTION', approvalStatus: 'APPROVED' });
      await adminDb.collection('users').doc(studentUid).set({ role: 'STUDENT', approvalStatus: 'APPROVED' });

      // 1. Trigger creates allowlisted projection on approval
      await adminDb.collection('institutions').doc(instUid).set({
        uid: instUid,
        name: 'Xanadu Polytechnic Institute',
        institutionType: 'COLLEGE',
        location: 'Jaipur, Rajasthan',
        district: 'Jaipur',
        state: 'Rajasthan',
        website: 'https://xanadu.example.edu',
        aliases: ['XPI', 'Xanadu Poly'],
        status: 'APPROVED',
        approvalStatus: 'APPROVED',
        verificationStatus: 'VERIFIED',
        verified: true,
        contactEmail: 'principal@xanadu.example.edu',
        contactPhone: '+91-9999900001',
        aictePermanentId: 'AICTE-XAN-1',
        aisheCode: 'C-55555',
        reviewedBy: 'admin_reviewer',
        adminNotes: 'Sensitive internal audit note',
        rejectionReason: null,
      });

      const dirSnap = await waitForCondition(
        () => adminDb.collection('institutionDirectory').doc(instUid).get(),
        (s) => Boolean(s?.exists && s.data()?.normalizedName === 'xanadu polytechnic institute')
      );

      expect(dirSnap?.exists).toBe(true);
      const dirData = dirSnap!.data()!;
      expect(dirData.name).toBe('Xanadu Polytechnic Institute');
      expect(dirData.district).toBe('Jaipur');
      expect(dirData.website).toBe('https://xanadu.example.edu');
      expect(dirData.isActive).toBe(true);
      expect(dirData.verified).toBe(true);
      expect(dirData.source).toBe('INSTITUTION_PROFILE');

      // Private fields MUST NOT exist in the projection
      for (const privateKey of [
        'contactEmail',
        'contactPhone',
        'aictePermanentId',
        'aisheCode',
        'reviewedBy',
        'adminNotes',
        'rejectionReason',
      ]) {
        expect(dirData[privateKey]).toBeUndefined();
      }

      // 2. Client search finds directory projection, while private institutions doc is denied to student
      await signInAs(studentUid, 'STUDENT');
      const results = await searchInstitutions('xanadu', 10);
      expect(results.some((item) => item.id === instUid && item.name === 'Xanadu Polytechnic Institute')).toBe(true);

      await expect(getDoc(doc(db!, 'institutions', instUid))).rejects.toMatchObject({
        code: 'permission-denied',
      });

      // Owner CAN read private institutions doc
      await signInAs(instUid, 'INSTITUTION');
      const privateOwnerSnap = await getDoc(doc(db!, 'institutions', instUid));
      expect(privateOwnerSnap.exists()).toBe(true);
      expect(privateOwnerSnap.data()?.contactEmail).toBe('principal@xanadu.example.edu');

      // 3. Updates propagate to institutionDirectory
      await adminDb.collection('institutions').doc(instUid).update({
        name: 'Xanadu University of Technology',
        website: 'https://xut.example.edu',
      });

      const updatedDir = await waitForCondition(
        () => adminDb.collection('institutionDirectory').doc(instUid).get(),
        (s) => Boolean(s?.exists && s.data()?.name === 'Xanadu University of Technology')
      );
      expect(updatedDir?.data()?.normalizedName).toBe('xanadu university of technology');
      expect(updatedDir?.data()?.website).toBe('https://xut.example.edu');

      // 4. Suspending removes the organization from institutionDirectory
      await adminDb.collection('institutions').doc(instUid).update({
        isSuspended: true,
        status: 'SUSPENDED',
        approvalStatus: 'SUSPENDED',
      });

      const removedOnSuspend = await waitForCondition(
        () => adminDb.collection('institutionDirectory').doc(instUid).get(),
        (s) => Boolean(s && !s.exists)
      );
      expect(removedOnSuspend?.exists).toBe(false);

      // 5. Re-approving restores, deleting removes again
      await adminDb.collection('institutions').doc(instUid).update({
        isSuspended: false,
        status: 'APPROVED',
        approvalStatus: 'APPROVED',
        verified: true,
      });
      const restored = await waitForCondition(
        () => adminDb.collection('institutionDirectory').doc(instUid).get(),
        (s) => Boolean(s?.exists)
      );
      expect(restored?.exists).toBe(true);

      await adminDb.collection('institutions').doc(instUid).delete();
      const deletedAfterSourceDelete = await waitForCondition(
        () => adminDb.collection('institutionDirectory').doc(instUid).get(),
        (s) => Boolean(s && !s.exists)
      );
      expect(deletedAfterSourceDelete?.exists).toBe(false);
    },
    30000
  );

  it(
    'syncs approved industries to industryDirectory, powers search & mentor discovery, restricts private records, and removes rejected/deleted entries',
    async () => {
      const pendingIndUid = 'ind_pend_proj';
      const approvedIndUid = 'ind_appr_proj';
      const studentUid = 'stu_mentor_searcher';

      await adminDb.collection('users').doc(pendingIndUid).set({ role: 'INDUSTRY', approvalStatus: 'PENDING' });
      await adminDb.collection('users').doc(approvedIndUid).set({ role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await adminDb.collection('users').doc(studentUid).set({ role: 'STUDENT', approvalStatus: 'APPROVED' });

      // Pending industry should NOT appear in directory
      await adminDb.collection('industries').doc(pendingIndUid).set({
        uid: pendingIndUid,
        companyName: 'Stealth Pending Corp',
        status: 'PENDING_APPROVAL',
        verified: false,
        isMentor: true,
      });

      // Approved mentor industry SHOULD appear without private fields
      await adminDb.collection('industries').doc(approvedIndUid).set({
        uid: approvedIndUid,
        companyName: 'Zircon Cloud Systems',
        industry: 'Cloud Infrastructure',
        location: 'Bengaluru',
        website: 'https://zircon.example.com',
        description: 'Distributed systems engineering partner',
        status: 'APPROVED',
        approvalStatus: 'APPROVED',
        verificationStatus: 'VERIFIED',
        verified: true,
        isMentor: true,
        mentorSkills: ['Kubernetes', 'Go'],
        mentorBio: 'Backend architecture mentorship',
        contactEmail: 'founders@zircon.example.com',
        contactPhone: '+91-8888800002',
        reviewedBy: 'admin_1',
        adminNotes: 'Verified KYC',
        verificationDocuments: ['incorporation.pdf'],
      });

      const dirSnap = await waitForCondition(
        () => adminDb.collection('industryDirectory').doc(approvedIndUid).get(),
        (s) => Boolean(s?.exists && s.data()?.normalizedName === 'zircon cloud systems')
      );
      expect(dirSnap?.exists).toBe(true);

      const dirData = dirSnap!.data()!;
      expect(dirData.companyName).toBe('Zircon Cloud Systems');
      expect(dirData.isMentor).toBe(true);
      expect(dirData.mentorSkills).toEqual(['Kubernetes', 'Go']);
      expect(dirData.contactEmail).toBeUndefined();
      expect(dirData.contactPhone).toBeUndefined();
      expect(dirData.reviewedBy).toBeUndefined();
      expect(dirData.adminNotes).toBeUndefined();
      expect(dirData.verificationDocuments).toBeUndefined();

      const pendingDirSnap = await adminDb.collection('industryDirectory').doc(pendingIndUid).get();
      expect(pendingDirSnap.exists).toBe(false);

      // Student queries industryDirectory and mentor discovery cleanly, but cannot read private industries doc
      await signInAs(studentUid, 'STUDENT');
      const searchHits = await searchIndustryDirectory('zircon', { mentorsOnly: true });
      expect(searchHits.some((h) => h.id === approvedIndUid && h.companyName === 'Zircon Cloud Systems')).toBe(true);

      const mentors = await MentorshipService.fetchEligibleMentors();
      const matchedMentor = mentors.find((m) => m.userId === approvedIndUid);
      expect(matchedMentor).toBeDefined();
      expect(matchedMentor?.contactEmail).toBe('');

      await expect(getDoc(doc(db!, 'industries', approvedIndUid))).rejects.toMatchObject({
        code: 'permission-denied',
      });

      // Approved owner CAN read their private industries record
      await signInAs(approvedIndUid, 'INDUSTRY');
      const ownerSnap = await getDoc(doc(db!, 'industries', approvedIndUid));
      expect(ownerSnap.exists()).toBe(true);
      expect(ownerSnap.data()?.contactEmail).toBe('founders@zircon.example.com');

      // Updating mentor eligibility & company name syncs to directory
      await adminDb.collection('industries').doc(approvedIndUid).update({
        companyName: 'Zircon AI Robotics',
        isMentor: false,
      });

      const updatedDir = await waitForCondition(
        () => adminDb.collection('industryDirectory').doc(approvedIndUid).get(),
        (s) => Boolean(s?.exists && s.data()?.companyName === 'Zircon AI Robotics' && s.data()?.isMentor === false)
      );
      expect(updatedDir?.exists).toBe(true);

      await signInAs(studentUid, 'STUDENT');
      const mentorOnlyHits = await searchIndustryDirectory('zircon', { mentorsOnly: true });
      expect(mentorOnlyHits.some((h) => h.id === approvedIndUid)).toBe(false);
      const generalHits = await searchIndustryDirectory('zircon');
      expect(generalHits.some((h) => h.id === approvedIndUid)).toBe(true);

      // Rejection removes entry from industryDirectory
      await adminDb.collection('industries').doc(approvedIndUid).update({
        approvalStatus: 'REJECTED',
        status: 'REJECTED',
        verified: false,
        rejectionReason: 'Compliance hold',
      });

      const removedOnReject = await waitForCondition(
        () => adminDb.collection('industryDirectory').doc(approvedIndUid).get(),
        (s) => Boolean(s && !s.exists)
      );
      expect(removedOnReject?.exists).toBe(false);
    },
    30000
  );

  it(
    'supports rerunnable backfill with --dry-run, cleans stale projections, preserves static institution catalog, and is idempotent',
    async () => {
      await adminDb.collection('institutions').doc('inst_bf_valid').set({
        name: 'Backfill Institute of Science',
        status: 'APPROVED',
        verified: true,
        location: 'Pune',
        contactEmail: 'secret@bis.example.edu',
        adminNotes: 'Private note',
      });
      await adminDb.collection('institutions').doc('inst_bf_pend').set({
        name: 'Unverified Campus',
        status: 'PENDING_APPROVAL',
        verified: false,
      });
      await adminDb.collection('industries').doc('ind_bf_valid').set({
        companyName: 'Backfill Semicon',
        industry: 'Semiconductors',
        status: 'APPROVED',
        verified: true,
        isMentor: true,
        contactEmail: 'secret@semicon.example.com',
      });

      // Wait briefly if triggers ran, then delete target projections to simulate pre-backfill legacy state
      await waitForCondition(
        () => adminDb.collection('institutionDirectory').doc('inst_bf_valid').get(),
        (s) => Boolean(s?.exists),
        5000
      );
      await waitForCondition(
        () => adminDb.collection('industryDirectory').doc('ind_bf_valid').get(),
        (s) => Boolean(s?.exists),
        5000
      );

      await adminDb.collection('institutionDirectory').doc('inst_bf_valid').delete();
      await adminDb.collection('industryDirectory').doc('ind_bf_valid').delete();

      // Seed a stale managed projection, an orphaned industry projection, and a static catalog doc
      await adminDb.collection('institutionDirectory').doc('inst_bf_stale').set({
        id: 'inst_bf_stale',
        name: 'Deleted College',
        normalizedName: 'deleted college',
        isActive: true,
        source: 'INSTITUTION_PROFILE',
      });
      await adminDb.collection('institutionDirectory').doc('static_catalog_inst').set({
        id: 'static_catalog_inst',
        name: 'University of Rajasthan',
        normalizedName: 'university of rajasthan',
        isActive: true,
        verificationStatus: 'VERIFIED',
        source: 'AICTE_IMPORT',
      });
      await adminDb.collection('industryDirectory').doc('ind_bf_stale').set({
        id: 'ind_bf_stale',
        companyName: 'Removed Industry',
        normalizedName: 'removed industry',
        isActive: true,
        source: 'INDUSTRY_PROFILE',
      });

      // 1. Dry-run makes zero writes
      const dryReport = await runDirectoryBackfill(adminDb, { dryRun: true });
      expect(dryReport.dryRun).toBe(true);
      expect(dryReport.institutions.upserted).toBe(1);
      expect(dryReport.institutions.deleted).toBe(1);
      expect(dryReport.institutions.preservedStatic).toBe(1);
      expect(dryReport.industries.upserted).toBe(1);
      expect(dryReport.industries.deleted).toBe(1);

      expect((await adminDb.collection('institutionDirectory').doc('inst_bf_valid').get()).exists).toBe(false);
      expect((await adminDb.collection('industryDirectory').doc('ind_bf_valid').get()).exists).toBe(false);
      expect((await adminDb.collection('institutionDirectory').doc('inst_bf_stale').get()).exists).toBe(true);

      // 2. Live apply writes missing projections, deletes stale managed docs, and keeps static catalog doc
      const applyReport = await runDirectoryBackfill(adminDb, { dryRun: false });
      expect(applyReport.dryRun).toBe(false);
      expect(applyReport.institutions.upserted).toBe(1);
      expect(applyReport.institutions.deleted).toBe(1);
      expect(applyReport.industries.upserted).toBe(1);
      expect(applyReport.industries.deleted).toBe(1);

      const validInstProj = await adminDb.collection('institutionDirectory').doc('inst_bf_valid').get();
      const validIndProj = await adminDb.collection('industryDirectory').doc('ind_bf_valid').get();
      expect(validInstProj.exists).toBe(true);
      expect(validInstProj.data()?.contactEmail).toBeUndefined();
      expect(validInstProj.data()?.adminNotes).toBeUndefined();
      expect(validIndProj.exists).toBe(true);
      expect(validIndProj.data()?.contactEmail).toBeUndefined();
      expect((await adminDb.collection('institutionDirectory').doc('inst_bf_pend').get()).exists).toBe(false);
      expect((await adminDb.collection('institutionDirectory').doc('inst_bf_stale').get()).exists).toBe(false);
      expect((await adminDb.collection('industryDirectory').doc('ind_bf_stale').get()).exists).toBe(false);
      expect((await adminDb.collection('institutionDirectory').doc('static_catalog_inst').get()).exists).toBe(true);

      // 3. Rerun is idempotent (0 writes, 0 deletes)
      const secondReport = await runDirectoryBackfill(adminDb, { dryRun: false });
      expect(secondReport.institutions.upserted).toBe(0);
      expect(secondReport.institutions.deleted).toBe(0);
      expect(secondReport.institutions.unchanged).toBe(1);
      expect(secondReport.industries.upserted).toBe(0);
      expect(secondReport.industries.deleted).toBe(0);
      expect(secondReport.industries.unchanged).toBe(1);
    },
    30000
  );
});

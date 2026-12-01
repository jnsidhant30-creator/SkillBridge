import { readFileSync } from 'fs';
import { resolve } from 'path';
import { assertFails, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { describe, beforeAll, afterAll, beforeEach, it, expect } from 'vitest';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
 const rules = readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8');
 testEnv = await initializeTestEnvironment({
 projectId: 'skillbridge-test-sec',
 firestore: { rules },
 });
});

beforeEach(async () => {
 await testEnv.clearFirestore();
});

afterAll(async () => {
 await testEnv.cleanup();
});

const describeIfEmulator = process.env.FIRESTORE_EMULATOR_HOST ? describe : describe.skip;

describeIfEmulator('Firestore Security Rules', () => {
 it('TEST 1: Pending Industry cannot approve itself (owner cannot alter approvalStatus)', async () => {
 const uid = 'ind_pend';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'INDUSTRY', approvalStatus: 'PENDING' });
 });
 const p = updateDoc(doc(db, 'users', uid), { approvalStatus: 'APPROVED' });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 2: Pending Institution cannot approve itself', async () => {
 const uid = 'inst_pend';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'INSTITUTION', approvalStatus: 'PENDING' });
 });
 const p = updateDoc(doc(db, 'users', uid), { approvalStatus: 'APPROVED' });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 3: Pending Industry cannot access industry-only resources', async () => {
 const uid = 'ind_pend2';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'INDUSTRY', approvalStatus: 'PENDING' });
 });
 const p = setDoc(doc(db, 'opportunities', 'opp1'), { industryId: uid, title: 'Job' });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 4: Pending Institution cannot access institution-only resources', async () => {
 const uid = 'inst_pend2';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'INSTITUTION', approvalStatus: 'PENDING' });
 });
 const p = setDoc(doc(db, 'learningResources', 'lr1'), { title: 'Resource' });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 5: Approved Industry can access industry-only resources', async () => {
 const uid = 'ind_appr';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
 await setDoc(doc(ctx.firestore(), 'industries', uid), { uid, status: 'APPROVED' });
 });
 const p = setDoc(doc(db, 'opportunities', 'opp2'), { industryId: uid, title: 'Job' });
 await expect(p).resolves.toBeUndefined();
 });

 it('TEST 6: Approved Institution can access institution-only resources', async () => {
 const uid = 'inst_appr';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'INSTITUTION', approvalStatus: 'APPROVED' });
 await setDoc(doc(ctx.firestore(), 'institutions', uid), { uid, status: 'APPROVED' });
 });
 const p = setDoc(doc(db, 'learningResources', 'lr2'), { title: 'Resource' });
 await expect(p).resolves.toBeUndefined();
 });

 it('TEST 7: Owner cannot alter role', async () => {
 const uid = 'owner_role';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'STUDENT', approvalStatus: 'APPROVED' });
 });
 const p = updateDoc(doc(db, 'users', uid), { role: 'INDUSTRY' });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 8: Owner cannot alter approvalStatus', async () => {
 const uid = 'owner_appr';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'STUDENT', approvalStatus: 'APPROVED' });
 });
 const p = updateDoc(doc(db, 'users', uid), { approvalStatus: 'SUSPENDED' });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 9: Normal user cannot grant admin/platformAdmin', async () => {
 const uid = 'normal_user';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'STUDENT', approvalStatus: 'APPROVED' });
 });
 const p = updateDoc(doc(db, 'users', uid), { platformAdmin: true });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 const p2 = updateDoc(doc(db, 'users', uid), { admin: true });
 await expect(p2).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 10: Industry user attempting to create students/{uid} is DENIED', async () => {
 const uid = 'industry_user';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
 });
 const p = setDoc(doc(db, 'students', uid), { uid, isVerified: false });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

 it('TEST 11: Student cannot invoke Industry-only operations (e.g. creating opportunity)', async () => {
 const uid = 'student_user';
 const db = testEnv.authenticatedContext(uid).firestore();
 await testEnv.withSecurityRulesDisabled(async (ctx) => {
 await setDoc(doc(ctx.firestore(), 'users', uid), { role: 'STUDENT', approvalStatus: 'APPROVED' });
 });
 const p = setDoc(doc(db, 'opportunities', 'opp2'), { industryId: uid, title: 'Job' });
 await expect(p).rejects.toThrow(/PERMISSION_DENIED/);
 });

  it('TEST 12: Admin still works - can update arbitrary users', async () => {
    const unauthorizedAdminUid = 'admin_user';
    const targetUid = 'target_user';
    const unauthorizedDb = testEnv.authenticatedContext(unauthorizedAdminUid, { admin: true }).firestore();
    const authorizedDb = testEnv.authenticatedContext(AUTHORIZED_ADMIN_UID, { admin: true }).firestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', targetUid), { role: 'STUDENT', approvalStatus: 'PENDING' });
    });
    await expect(updateDoc(doc(unauthorizedDb, 'users', targetUid), { approvalStatus: 'APPROVED' })).rejects.toThrow(/PERMISSION_DENIED/);
    const p = updateDoc(doc(authorizedDb, 'users', targetUid), { approvalStatus: 'APPROVED' });
    await expect(p).resolves.toBeUndefined();
  });

  it('TEST 13: Institution cannot self-assign or modify users/{uid}.institutionId to escalate affiliation', async () => {
    const instA = 'inst_a';
    const db = testEnv.authenticatedContext(instA).firestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', instA), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        institutionId: 'inst_a',
      });
    });

    await expect(
      updateDoc(doc(db, 'users', instA), { institutionId: 'inst_b' })
    ).rejects.toThrow(/PERMISSION_DENIED/);

    const dbNew = testEnv.authenticatedContext('stu_forged_inst').firestore();
    await expect(
      setDoc(doc(dbNew, 'users', 'stu_forged_inst'), {
        role: 'STUDENT',
        approvalStatus: 'APPROVED',
        institutionId: 'inst_b',
      })
    ).rejects.toThrow(/PERMISSION_DENIED/);
  });

  it('TEST 14: Institution reads ONLY affiliated students; denies unlinked and cross-institution students', async () => {
    const instA = 'inst_a';
    const instB = 'inst_b';
    const dbA = testEnv.authenticatedContext(instA).firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', instA), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        institutionId: instA,
      });
      await setDoc(doc(ctx.firestore(), 'users', instB), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        institutionId: instB,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_a'), {
        uid: 'stu_a',
        fullName: 'Affiliated Student',
        institutionId: instA,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_b'), {
        uid: 'stu_b',
        fullName: 'Cross Institution Student',
        institutionId: instB,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_unlinked'), {
        uid: 'stu_unlinked',
        fullName: 'Unlinked Student',
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_empty_inst'), {
        uid: 'stu_empty_inst',
        fullName: 'Blank Institution Student',
        institutionId: '',
      });
    });

    const snapA = await getDoc(doc(dbA, 'students', 'stu_a'));
    expect(snapA.exists()).toBe(true);

    await assertFails(getDoc(doc(dbA, 'students', 'stu_b')));
    await assertFails(getDoc(doc(dbA, 'students', 'stu_unlinked')));
    await assertFails(getDoc(doc(dbA, 'students', 'stu_empty_inst')));
  });

  it('TEST 15: Institution updates ONLY affiliated students without mutating institutionId; denies unlinked and cross-institution', async () => {
    const instA = 'inst_a';
    const dbA = testEnv.authenticatedContext(instA).firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', instA), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        institutionId: instA,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_a'), {
        uid: 'stu_a',
        fullName: 'Affiliated Student',
        institutionId: instA,
        isVerified: false,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_b'), {
        uid: 'stu_b',
        fullName: 'Other Institution Student',
        institutionId: 'inst_b',
        isVerified: false,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_unlinked'), {
        uid: 'stu_unlinked',
        fullName: 'Unlinked Student',
      });
    });

    await expect(
      updateDoc(doc(dbA, 'students', 'stu_a'), { isVerified: true })
    ).resolves.toBeUndefined();

    await expect(
      updateDoc(doc(dbA, 'students', 'stu_a'), { institutionId: 'inst_b' })
    ).rejects.toThrow(/PERMISSION_DENIED/);
    await expect(
      updateDoc(doc(dbA, 'students', 'stu_b'), { isVerified: true })
    ).rejects.toThrow(/PERMISSION_DENIED/);
    await expect(
      updateDoc(doc(dbA, 'students', 'stu_unlinked'), { institutionId: instA })
    ).rejects.toThrow(/PERMISSION_DENIED/);
  });

  it('TEST 16: Institution manages certifications ONLY for affiliated students; denies cross-institution and unlinked', async () => {
    const instA = 'inst_a';
    const dbA = testEnv.authenticatedContext(instA).firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', instA), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        institutionId: instA,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_a'), {
        uid: 'stu_a',
        institutionId: instA,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_b'), {
        uid: 'stu_b',
        institutionId: 'inst_b',
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_unlinked'), {
        uid: 'stu_unlinked',
      });
      await setDoc(doc(ctx.firestore(), 'certifications', 'cert_a'), {
        studentId: 'stu_a',
        name: 'Cloud Cert',
        status: 'PENDING_VERIFICATION',
      });
      await setDoc(doc(ctx.firestore(), 'certifications', 'cert_b'), {
        studentId: 'stu_b',
        name: 'Other Cert',
        status: 'PENDING_VERIFICATION',
      });
      await setDoc(doc(ctx.firestore(), 'certifications', 'cert_unlinked'), {
        studentId: 'stu_unlinked',
        name: 'Unlinked Cert',
        status: 'PENDING_VERIFICATION',
      });
    });

    const certSnapA = await getDoc(doc(dbA, 'certifications', 'cert_a'));
    expect(certSnapA.exists()).toBe(true);
    await expect(
      updateDoc(doc(dbA, 'certifications', 'cert_a'), { status: 'VERIFIED', verifiedByInstitutionId: instA })
    ).resolves.toBeUndefined();

    await assertFails(getDoc(doc(dbA, 'certifications', 'cert_b')));
    await expect(
      updateDoc(doc(dbA, 'certifications', 'cert_b'), { status: 'VERIFIED' })
    ).rejects.toThrow(/PERMISSION_DENIED/);
    await expect(deleteDoc(doc(dbA, 'certifications', 'cert_b'))).rejects.toThrow(/PERMISSION_DENIED/);

    await assertFails(getDoc(doc(dbA, 'certifications', 'cert_unlinked')));
    await expect(
      updateDoc(doc(dbA, 'certifications', 'cert_unlinked'), { status: 'VERIFIED' })
    ).rejects.toThrow(/PERMISSION_DENIED/);
    await expect(deleteDoc(doc(dbA, 'certifications', 'cert_unlinked'))).rejects.toThrow(/PERMISSION_DENIED/);
  });

  it('TEST 17: Private industries and institutions records allow ONLY owner and platform admin reads; unrelated users denied & moderation fields locked', async () => {
    const indOwner = 'ind_private_1';
    const instOwner = 'inst_private_1';
    const otherStudent = 'stu_other_1';
    const otherIndustry = 'ind_other_1';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', indOwner), {
        role: 'INDUSTRY',
        approvalStatus: 'APPROVED',
      });
      await setDoc(doc(ctx.firestore(), 'users', instOwner), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
      });
      await setDoc(doc(ctx.firestore(), 'users', otherStudent), {
        role: 'STUDENT',
        approvalStatus: 'APPROVED',
      });
      await setDoc(doc(ctx.firestore(), 'users', otherIndustry), {
        role: 'INDUSTRY',
        approvalStatus: 'APPROVED',
      });
      await setDoc(doc(ctx.firestore(), 'industries', indOwner), {
        uid: indOwner,
        companyName: 'CloudScale Corp',
        status: 'APPROVED',
        verified: true,
        contactEmail: 'private@cloudscale.example.com',
        reviewedBy: AUTHORIZED_ADMIN_UID,
        notes: 'Internal review note',
      });
      await setDoc(doc(ctx.firestore(), 'institutions', instOwner), {
        uid: instOwner,
        name: 'Jaipur Engineering College',
        status: 'APPROVED',
        verified: true,
        contactEmail: 'registrar@jec.example.edu',
        aictePermanentId: 'AICTE-999',
        reviewedBy: AUTHORIZED_ADMIN_UID,
        adminNotes: 'Internal accreditation note',
      });
    });

    const dbIndOwner = testEnv.authenticatedContext(indOwner).firestore();
    const dbInstOwner = testEnv.authenticatedContext(instOwner).firestore();
    const dbOtherStudent = testEnv.authenticatedContext(otherStudent).firestore();
    const dbOtherIndustry = testEnv.authenticatedContext(otherIndustry).firestore();
    const dbAdmin = testEnv.authenticatedContext(AUTHORIZED_ADMIN_UID, { admin: true }).firestore();

    // Owners and platform admin can read private records
    expect((await getDoc(doc(dbIndOwner, 'industries', indOwner))).exists()).toBe(true);
    expect((await getDoc(doc(dbInstOwner, 'institutions', instOwner))).exists()).toBe(true);
    expect((await getDoc(doc(dbAdmin, 'industries', indOwner))).exists()).toBe(true);
    expect((await getDoc(doc(dbAdmin, 'institutions', instOwner))).exists()).toBe(true);

    // Unrelated users and cross-organizations are denied
    await assertFails(getDoc(doc(dbOtherStudent, 'industries', indOwner)));
    await assertFails(getDoc(doc(dbOtherStudent, 'institutions', instOwner)));
    await assertFails(getDoc(doc(dbOtherIndustry, 'industries', indOwner)));
    await assertFails(getDoc(doc(dbOtherIndustry, 'institutions', instOwner)));

    // Owner cannot self-modify moderation/verification fields on industries/{uid}
    await assertFails(updateDoc(doc(dbIndOwner, 'industries', indOwner), { isSuspended: true }));
    await assertFails(updateDoc(doc(dbIndOwner, 'industries', indOwner), { reviewedBy: indOwner }));
    await expect(
      updateDoc(doc(dbIndOwner, 'industries', indOwner), { mentorBio: 'Updated public bio' })
    ).resolves.toBeUndefined();
  });

  it('TEST 18: Public institutionDirectory and industryDirectory allow authenticated reads ONLY when verified/active and deny all client writes', async () => {
    const readerUid = 'stu_dir_reader';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', readerUid), {
        role: 'STUDENT',
        approvalStatus: 'APPROVED',
      });
      await setDoc(doc(ctx.firestore(), 'institutionDirectory', 'inst_ver'), {
        id: 'inst_ver',
        name: 'Verified Institute',
        normalizedName: 'verified institute',
        isActive: true,
        verificationStatus: 'VERIFIED',
      });
      await setDoc(doc(ctx.firestore(), 'institutionDirectory', 'inst_pend'), {
        id: 'inst_pend',
        name: 'Pending Institute',
        normalizedName: 'pending institute',
        isActive: false,
        verificationStatus: 'PENDING',
      });
      await setDoc(doc(ctx.firestore(), 'industryDirectory', 'ind_ver'), {
        id: 'ind_ver',
        companyName: 'Verified Labs',
        normalizedName: 'verified labs',
        isActive: true,
        verificationStatus: 'VERIFIED',
      });
      await setDoc(doc(ctx.firestore(), 'industryDirectory', 'ind_pend'), {
        id: 'ind_pend',
        companyName: 'Pending Labs',
        normalizedName: 'pending labs',
        isActive: false,
        verificationStatus: 'PENDING',
      });
    });

    const dbAnon = testEnv.unauthenticatedContext().firestore();
    const dbReader = testEnv.authenticatedContext(readerUid).firestore();
    const dbAdmin = testEnv.authenticatedContext(AUTHORIZED_ADMIN_UID, { admin: true }).firestore();

    // Unauthenticated users cannot read directory projections
    await assertFails(getDoc(doc(dbAnon, 'institutionDirectory', 'inst_ver')));
    await assertFails(getDoc(doc(dbAnon, 'industryDirectory', 'ind_ver')));

    // Authenticated readers can read active/verified directory docs, but not pending/inactive ones
    expect((await getDoc(doc(dbReader, 'institutionDirectory', 'inst_ver'))).exists()).toBe(true);
    expect((await getDoc(doc(dbReader, 'industryDirectory', 'ind_ver'))).exists()).toBe(true);
    await assertFails(getDoc(doc(dbReader, 'institutionDirectory', 'inst_pend')));
    await assertFails(getDoc(doc(dbReader, 'industryDirectory', 'ind_pend')));

    // Client writes (even from admin clients) are strictly denied; only server Admin SDK writes are permitted
    await assertFails(
      setDoc(doc(dbReader, 'institutionDirectory', 'forged_inst'), { name: 'Forged', isActive: true })
    );
    await assertFails(
      setDoc(doc(dbReader, 'industryDirectory', 'forged_ind'), { companyName: 'Forged', isActive: true })
    );
    await assertFails(
      setDoc(doc(dbAdmin, 'institutionDirectory', 'admin_client_write'), { name: 'Blocked', isActive: true })
    );
    await assertFails(
      setDoc(doc(dbAdmin, 'industryDirectory', 'admin_client_write'), { companyName: 'Blocked', isActive: true })
    );
  });
});

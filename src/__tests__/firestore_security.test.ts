import { readFileSync } from 'fs';
import { resolve } from 'path';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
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
        institutionAffiliationStatus: 'VERIFIED',
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_b'), {
        uid: 'stu_b',
        fullName: 'Cross Institution Student',
        institutionId: instB,
        institutionAffiliationStatus: 'VERIFIED',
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
        institutionAffiliationStatus: 'VERIFIED',
        isVerified: false,
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_b'), {
        uid: 'stu_b',
        fullName: 'Other Institution Student',
        institutionId: 'inst_b',
        institutionAffiliationStatus: 'VERIFIED',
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
        institutionAffiliationStatus: 'VERIFIED',
      });
      await setDoc(doc(ctx.firestore(), 'students', 'stu_b'), {
        uid: 'stu_b',
        institutionId: 'inst_b',
        institutionAffiliationStatus: 'VERIFIED',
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

  it('TEST 19: Student-linked records (assessmentResults, certifications, interviews, learningProgress, studentCareerTargets, projects) scope access to affiliated institution, owner, admin, or authorized recruiter', async () => {
    const instA = 'inst_scope_a';
    const instB = 'inst_scope_b';
    const stuA = 'stu_scope_a';
    const indAllowed = 'ind_scope_allowed';
    const indUnrelated = 'ind_scope_unrelated';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, 'users', instA), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instA });
      await setDoc(doc(fs, 'users', instB), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instB });
      await setDoc(doc(fs, 'users', indAllowed), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'users', indUnrelated), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'students', stuA), { uid: stuA, institutionId: instA, institutionAffiliationStatus: 'VERIFIED' });

      await setDoc(doc(fs, 'storageAccessGrants', `${stuA}_${indAllowed}`), {
        studentId: stuA,
        industryId: indAllowed,
        active: true,
        allowedFileTypes: ['resumes', 'certificates', 'portfolio'],
      });

      await setDoc(doc(fs, 'assessmentResults', 'res_a'), { studentId: stuA, score: 88 }); // intentionally lacks institutionId
      await setDoc(doc(fs, 'certifications', 'cert_scope_a'), { studentId: stuA, name: 'GCP Cert', status: 'VERIFIED' });
      await setDoc(doc(fs, 'interviews', 'int_a'), { studentId: stuA, industryId: indAllowed, status: 'SCHEDULED' });
      await setDoc(doc(fs, 'learningProgress', 'lp_a'), { studentId: stuA, percent: 70 });
      await setDoc(doc(fs, 'studentCareerTargets', stuA), { selectedTargetIds: ['target_1'] });
      await setDoc(doc(fs, 'projects', 'proj_a'), { studentId: stuA, title: 'Private Capstone', isPublic: false, verified: false });
    });

    const dbStuA = testEnv.authenticatedContext(stuA).firestore();
    const dbInstA = testEnv.authenticatedContext(instA).firestore();
    const dbInstB = testEnv.authenticatedContext(instB).firestore();
    const dbIndAllowed = testEnv.authenticatedContext(indAllowed).firestore();
    const dbIndUnrelated = testEnv.authenticatedContext(indUnrelated).firestore();

    // Affiliated institution & owner succeed
    await assertSucceeds(getDoc(doc(dbStuA, 'assessmentResults', 'res_a')));
    await assertSucceeds(getDoc(doc(dbInstA, 'assessmentResults', 'res_a')));
    await assertSucceeds(getDoc(doc(dbInstA, 'interviews', 'int_a')));
    await assertSucceeds(getDoc(doc(dbInstA, 'learningProgress', 'lp_a')));
    await assertSucceeds(getDoc(doc(dbInstA, 'studentCareerTargets', stuA)));
    await assertSucceeds(getDoc(doc(dbInstA, 'projects', 'proj_a')));
    await assertSucceeds(updateDoc(doc(dbInstA, 'projects', 'proj_a'), { verified: true, verifiedBy: instA }));

    // Unrelated institution denied across all student-linked records
    await assertFails(getDoc(doc(dbInstB, 'assessmentResults', 'res_a')));
    await assertFails(getDoc(doc(dbInstB, 'interviews', 'int_a')));
    await assertFails(getDoc(doc(dbInstB, 'learningProgress', 'lp_a')));
    await assertFails(getDoc(doc(dbInstB, 'studentCareerTargets', stuA)));
    await assertFails(getDoc(doc(dbInstB, 'projects', 'proj_a')));
    await assertFails(updateDoc(doc(dbInstB, 'projects', 'proj_a'), { verified: true }));
    await assertFails(updateDoc(doc(dbInstA, 'projects', 'proj_a'), { title: 'Mutated Title' }));

    // Certifications and projects allow authorized recruiter grant, deny unrelated recruiter
    await assertSucceeds(getDoc(doc(dbIndAllowed, 'certifications', 'cert_scope_a')));
    await assertSucceeds(getDoc(doc(dbIndAllowed, 'projects', 'proj_a')));
    await assertFails(getDoc(doc(dbIndUnrelated, 'certifications', 'cert_scope_a')));
    await assertFails(getDoc(doc(dbIndUnrelated, 'projects', 'proj_a')));

    // storageAccessGrants cannot be read or forged from client
    await assertFails(getDoc(doc(dbIndUnrelated, 'storageAccessGrants', `${stuA}_${indAllowed}`)));
    await assertFails(setDoc(doc(dbIndUnrelated, 'storageAccessGrants', `${stuA}_${indUnrelated}`), { active: true }));
  });

  it('TEST 20: auditLogs and moderationReports restrict reads strictly to Platform Admin', async () => {
    const instUid = 'inst_audit_1';
    const indUid = 'ind_audit_1';
    const stuUid = 'stu_audit_1';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, 'users', instUid), { role: 'INSTITUTION', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'users', indUid), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'users', stuUid), { role: 'STUDENT', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'auditLogs', 'log_1'), { action: 'ORG_APPROVED', targetUid: 'someone' });
      await setDoc(doc(fs, 'moderationReports', 'rep_1'), { reportedBy: stuUid, reason: 'Harassment' });
    });

    const dbInst = testEnv.authenticatedContext(instUid).firestore();
    const dbInd = testEnv.authenticatedContext(indUid).firestore();
    const dbStu = testEnv.authenticatedContext(stuUid).firestore();
    const dbAdmin = testEnv.authenticatedContext(AUTHORIZED_ADMIN_UID, { admin: true, platformAdmin: true }).firestore();

    await assertSucceeds(getDoc(doc(dbAdmin, 'auditLogs', 'log_1')));
    await assertSucceeds(getDoc(doc(dbAdmin, 'moderationReports', 'rep_1')));

    await assertFails(getDoc(doc(dbInst, 'auditLogs', 'log_1')));
    await assertFails(getDoc(doc(dbInst, 'moderationReports', 'rep_1')));
    await assertFails(getDoc(doc(dbInd, 'auditLogs', 'log_1')));
    await assertFails(getDoc(doc(dbInd, 'moderationReports', 'rep_1')));
    await assertFails(getDoc(doc(dbStu, 'auditLogs', 'log_1')));
    await assertFails(getDoc(doc(dbStu, 'moderationReports', 'rep_1')));
  });

  it('TEST 21: placements scope institution reads by affiliation and restrict student updates to OFFERED -> ACCEPTED|DECLINED status/updatedAt only', async () => {
    const instA = 'inst_place_a';
    const instB = 'inst_place_b';
    const stuA = 'stu_place_a';
    const indA = 'ind_place_a';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, 'users', instA), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instA });
      await setDoc(doc(fs, 'users', instB), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instB });
      await setDoc(doc(fs, 'users', indA), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'students', stuA), { uid: stuA, institutionId: instA, institutionAffiliationStatus: 'VERIFIED' });
      await setDoc(doc(fs, 'placements', 'place_1'), {
        studentId: stuA,
        industryId: indA,
        opportunityId: 'opp_1',
        applicationId: 'app_1',
        status: 'OFFERED',
        packageOrStipend: '15000',
        updatedAt: '2026-12-01T00:00:00Z',
      });
    });

    const dbStuA = testEnv.authenticatedContext(stuA).firestore();
    const dbInstA = testEnv.authenticatedContext(instA).firestore();
    const dbInstB = testEnv.authenticatedContext(instB).firestore();

    // Affiliated institution reads; unrelated institution denied
    await assertSucceeds(getDoc(doc(dbInstA, 'placements', 'place_1')));
    await assertFails(getDoc(doc(dbInstB, 'placements', 'place_1')));

    // Student cannot mutate packageOrStipend, jump straight to JOINED, or change extra fields
    await assertFails(updateDoc(doc(dbStuA, 'placements', 'place_1'), { packageOrStipend: '999999', status: 'ACCEPTED' }));
    await assertFails(updateDoc(doc(dbStuA, 'placements', 'place_1'), { status: 'JOINED', updatedAt: '2026-12-01T01:00:00Z' }));

    // Valid OFFERED -> ACCEPTED on status/updatedAt succeeds
    await assertSucceeds(updateDoc(doc(dbStuA, 'placements', 'place_1'), { status: 'ACCEPTED', updatedAt: '2026-12-01T01:00:00Z' }));

    // Once ACCEPTED, student cannot flip status again
    await assertFails(updateDoc(doc(dbStuA, 'placements', 'place_1'), { status: 'DECLINED', updatedAt: '2026-12-01T02:00:00Z' }));
  });

  it('TEST 22: Protects assessments, institutionStaff affiliation/roles, student evidence fields, direct interview ownership, and conversation readState keys', async () => {
    const instA = 'inst_p1_a';
    const instB = 'inst_p1_b';
    const instAViewer = 'inst_p1_viewer';
    const stuA = 'stu_p1_a';
    const indOwner = 'ind_p1_owner';
    const indOther = 'ind_p1_other';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, 'users', instA), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instA });
      await setDoc(doc(fs, 'users', instB), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instB });
      await setDoc(doc(fs, 'users', instAViewer), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instA, staffRole: 'VIEWER' });
      await setDoc(doc(fs, 'users', indOwner), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'users', indOther), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'users', stuA), { role: 'STUDENT', approvalStatus: 'APPROVED' });

      await setDoc(doc(fs, 'students', stuA), {
        uid: stuA,
        institutionId: instA,
        institutionAffiliationStatus: 'VERIFIED',
        isVerified: false,
        assessedSkills: [],
      });
      await setDoc(doc(fs, 'assessments', 'ass_inst_a'), {
        title: 'Proprietary Quiz',
        status: 'PUBLISHED',
        institutionId: instA,
        questions: [{ id: 'q1', correctAnswer: 2 }],
      });
      await setDoc(doc(fs, 'institutionStaff', 'staff_a1'), {
        institutionId: instA,
        name: 'Coordinator One',
        role: 'COORDINATOR',
      });
      await setDoc(doc(fs, 'applications', 'app_owned_1'), {
        studentId: stuA,
        industryId: indOwner,
        status: 'SHORTLISTED',
      });
      await setDoc(doc(fs, 'conversations', 'conv_read_1'), {
        participantIds: [stuA, indOwner],
        type: 'APPLICATION',
        relationshipId: 'app_owned_1',
        createdBy: stuA,
        readState: { [stuA]: null, [indOwner]: null },
      });
    });

    const dbStuA = testEnv.authenticatedContext(stuA).firestore();
    const dbInstA = testEnv.authenticatedContext(instA).firestore();
    const dbInstB = testEnv.authenticatedContext(instB).firestore();
    const dbInstViewer = testEnv.authenticatedContext(instAViewer).firestore();
    const dbIndOwner = testEnv.authenticatedContext(indOwner).firestore();
    const dbIndOther = testEnv.authenticatedContext(indOther).firestore();

    // 1. Students cannot read answer-bearing assessments; cross-institution reads/writes denied; owning institution allowed
    await assertFails(getDoc(doc(dbStuA, 'assessments', 'ass_inst_a')));
    await assertFails(getDoc(doc(dbInstB, 'assessments', 'ass_inst_a')));
    await assertFails(updateDoc(doc(dbInstB, 'assessments', 'ass_inst_a'), { title: 'Tampered' }));
    await assertSucceeds(getDoc(doc(dbInstA, 'assessments', 'ass_inst_a')));
    await assertSucceeds(updateDoc(doc(dbInstA, 'assessments', 'ass_inst_a'), { title: 'Updated Quiz' }));

    // 2. Student cannot forge assessedSkills or verifiedSkillEvidence on students/{uid}
    await assertFails(updateDoc(doc(dbStuA, 'students', stuA), { assessedSkills: [{ skillName: 'React', score: 100 }] }));
    await assertFails(updateDoc(doc(dbStuA, 'students', stuA), { verifiedSkillEvidence: [{ name: 'React', verified: true }] }));

    // 3. institutionStaff enforces stored & requested institutionId + staff-management role
    await assertSucceeds(updateDoc(doc(dbInstA, 'institutionStaff', 'staff_a1'), { name: 'Senior Coordinator' }));
    await assertFails(updateDoc(doc(dbInstA, 'institutionStaff', 'staff_a1'), { institutionId: instB }));
    await assertFails(updateDoc(doc(dbInstB, 'institutionStaff', 'staff_a1'), { name: 'Cross-Tenant Edit' }));
    await assertFails(updateDoc(doc(dbInstViewer, 'institutionStaff', 'staff_a1'), { name: 'Viewer Cannot Edit' }));

    // 4. Direct Firestore interview writes require owning application & matching studentId
    await assertFails(setDoc(doc(dbIndOther, 'interviews', 'int_forged'), {
      applicationId: 'app_owned_1',
      industryId: indOther,
      studentId: stuA,
      status: 'SCHEDULED',
    }));
    await assertFails(setDoc(doc(dbIndOwner, 'interviews', 'int_wrong_stu'), {
      applicationId: 'app_owned_1',
      industryId: indOwner,
      studentId: 'other_student',
      status: 'SCHEDULED',
    }));
    await assertSucceeds(setDoc(doc(dbIndOwner, 'interviews', 'int_ok'), {
      applicationId: 'app_owned_1',
      industryId: indOwner,
      studentId: stuA,
      status: 'SCHEDULED',
    }));

    // 5. Conversations readState update restricted to caller's own UID key
    await assertSucceeds(updateDoc(doc(dbStuA, 'conversations', 'conv_read_1'), {
      readState: { [stuA]: '2026-12-02T12:00:00Z', [indOwner]: null },
    }));
    await assertFails(updateDoc(doc(dbStuA, 'conversations', 'conv_read_1'), {
      readState: { [stuA]: '2026-12-02T12:00:00Z', [indOwner]: '2026-12-02T12:00:00Z' },
    }));
  });

  it('TEST 23: Enforces scoped list queries for authorized parties and denies unscoped list, cross-institution list, and incomplete legacy access', async () => {
    const instA = 'inst_list_a';
    const instB = 'inst_list_b';
    const stuA = 'stu_list_a';
    const stuB = 'stu_list_b';
    const stuLegacyUnlinked = 'stu_legacy_unlinked';
    const indA = 'ind_list_a';
    const indB = 'ind_list_b';

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, 'users', instA), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instA });
      await setDoc(doc(fs, 'users', instB), { role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instB });
      await setDoc(doc(fs, 'users', indA), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'users', indB), { role: 'INDUSTRY', approvalStatus: 'APPROVED' });
      await setDoc(doc(fs, 'users', stuA), { role: 'STUDENT', approvalStatus: 'APPROVED' });

      await setDoc(doc(fs, 'students', stuA), { uid: stuA, fullName: 'Inst A Student', institutionId: instA, institutionAffiliationStatus: 'VERIFIED' });
      await setDoc(doc(fs, 'students', stuB), { uid: stuB, fullName: 'Inst B Student', institutionId: instB, institutionAffiliationStatus: 'VERIFIED' });
      await setDoc(doc(fs, 'students', stuLegacyUnlinked), { uid: stuLegacyUnlinked, fullName: 'Legacy Missing Inst' });

      await setDoc(doc(fs, 'assessmentResults', 'res_legacy_missing_inst'), { studentId: stuLegacyUnlinked, score: 50 });
      await setDoc(doc(fs, 'institutionStaff', 'staff_legacy_missing_inst'), { name: 'Legacy Staff' });

      await setDoc(doc(fs, 'applications', 'app_list_a'), { studentId: stuA, industryId: indA, status: 'APPLIED' });
      await setDoc(doc(fs, 'applications', 'app_list_b'), { studentId: stuB, industryId: indB, status: 'APPLIED' });
      await setDoc(doc(fs, 'placements', 'place_list_a'), { studentId: stuA, industryId: indA, status: 'OFFERED' });
      await setDoc(doc(fs, 'interviews', 'int_list_a'), { studentId: stuA, industryId: indA, applicationId: 'app_list_a', status: 'SCHEDULED' });
      await setDoc(doc(fs, 'auditLogs', 'audit_list_1'), { action: 'TEST' });
      await setDoc(doc(fs, 'moderationReports', 'mod_list_1'), { reason: 'Test' });
    });

    const dbInstA = testEnv.authenticatedContext(instA).firestore();
    const dbStuA = testEnv.authenticatedContext(stuA).firestore();
    const dbIndA = testEnv.authenticatedContext(indA).firestore();

    // Legitimate scoped list queries succeed
    const instStudentsSnap = await assertSucceeds(
      getDocs(
        query(
          collection(dbInstA, 'students'),
          where('institutionId', '==', instA),
          where('institutionAffiliationStatus', '==', 'VERIFIED')
        )
      )
    );
    expect(instStudentsSnap.docs.map((d) => d.id)).toEqual([stuA]);

    const stuAppsSnap = await assertSucceeds(
      getDocs(query(collection(dbStuA, 'applications'), where('studentId', '==', stuA)))
    );
    expect(stuAppsSnap.docs.map((d) => d.id)).toEqual(['app_list_a']);

    const indPlacementsSnap = await assertSucceeds(
      getDocs(query(collection(dbIndA, 'placements'), where('industryId', '==', indA)))
    );
    expect(indPlacementsSnap.docs.map((d) => d.id)).toEqual(['place_list_a']);

    // Unscoped & cross-institution list queries are denied
    await assertFails(getDocs(collection(dbInstA, 'students')));
    await assertFails(getDocs(query(collection(dbInstA, 'students'), where('institutionId', '==', instB))));
    await assertFails(getDocs(collection(dbInstA, 'auditLogs')));
    await assertFails(getDocs(collection(dbInstA, 'moderationReports')));
    await assertFails(getDocs(collection(dbInstA, 'interviews')));
    await assertFails(getDocs(collection(dbStuA, 'assessments')));
    await assertFails(getDocs(collection(dbStuA, 'students')));
    await assertFails(getDocs(collection(dbIndA, 'applications')));
    await assertFails(getDocs(collection(dbIndA, 'certifications')));

    // Missing affiliation / incomplete legacy records grant no access
    await assertFails(getDoc(doc(dbInstA, 'students', stuLegacyUnlinked)));
    await assertFails(getDoc(doc(dbInstA, 'assessmentResults', 'res_legacy_missing_inst')));
    await assertFails(getDoc(doc(dbInstA, 'institutionStaff', 'staff_legacy_missing_inst')));
  });
});

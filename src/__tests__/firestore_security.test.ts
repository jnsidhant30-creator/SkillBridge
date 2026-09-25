import { readFileSync } from 'fs';
import { resolve } from 'path';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { describe, beforeAll, afterAll, beforeEach, it, expect } from 'vitest';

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
    const adminUid = 'admin_user';
    const targetUid = 'target_user';
    const db = testEnv.authenticatedContext(adminUid, { admin: true }).firestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', targetUid), { role: 'STUDENT', approvalStatus: 'PENDING' });
    });
    const p = updateDoc(doc(db, 'users', targetUid), { approvalStatus: 'APPROVED' });
    await expect(p).resolves.toBeUndefined();
  });
});

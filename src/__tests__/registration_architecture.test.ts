import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, writeBatch } from 'firebase/firestore';
import { describe, beforeAll, afterAll, beforeEach, it, expect } from 'vitest';
import * as fs from 'fs';

let testEnv: RulesTestEnvironment;

const describeIfEmulator = process.env.FIRESTORE_EMULATOR_HOST ? describe : describe.skip;

describeIfEmulator('SkillBridge Registration Architecture & Rules', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'skillbridge-reg-test',
      firestore: {
        host: '127.0.0.1',
        port: 8080,
        rules: fs.readFileSync('firestore.rules', 'utf8'),
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  it('1. Student registration creates users/{uid} + students/{uid} in batch', async () => {
    const db = testEnv.authenticatedContext('student_uid_1', { role: 'STUDENT' }).firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', 'student_uid_1'), {
      role: 'STUDENT',
      approvalStatus: 'APPROVED'
    });
    batch.set(doc(db, 'students', 'student_uid_1'), {
      uid: 'student_uid_1',
      fullName: 'Test Student'
    });
    await assertSucceeds(batch.commit());
  });

  it('2. Industry registration creates users/{uid} + industries/{uid} in batch', async () => {
    const db = testEnv.authenticatedContext('industry_uid_1', { role: 'INDUSTRY' }).firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', 'industry_uid_1'), {
      role: 'INDUSTRY',
      approvalStatus: 'PENDING'
    });
    batch.set(doc(db, 'industries', 'industry_uid_1'), {
      uid: 'industry_uid_1',
      status: 'PENDING_APPROVAL'
    });
    await assertSucceeds(batch.commit());
  });

  it('3. Institution registration creates users/{uid} + institutions/{uid} in batch', async () => {
    const db = testEnv.authenticatedContext('inst_uid_1', { role: 'INSTITUTION' }).firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', 'inst_uid_1'), {
      role: 'INSTITUTION',
      approvalStatus: 'PENDING'
    });
    batch.set(doc(db, 'institutions', 'inst_uid_1'), {
      uid: 'inst_uid_1',
      status: 'PENDING_APPROVAL'
    });
    await assertSucceeds(batch.commit());
  });

  it('4. Student registration cannot create industries/{uid}', async () => {
    const db = testEnv.authenticatedContext('student_uid_2', { role: 'STUDENT' }).firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', 'student_uid_2'), {
      role: 'STUDENT',
      approvalStatus: 'APPROVED'
    });
    batch.set(doc(db, 'industries', 'student_uid_2'), {
      uid: 'student_uid_2',
      status: 'PENDING_APPROVAL'
    });
    await assertFails(batch.commit());
  });

  it('5. Industry cannot create students/{uid}', async () => {
    const db = testEnv.authenticatedContext('industry_uid_2', { role: 'INDUSTRY' }).firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', 'industry_uid_2'), {
      role: 'INDUSTRY',
      approvalStatus: 'PENDING'
    });
    batch.set(doc(db, 'students', 'industry_uid_2'), {
      uid: 'industry_uid_2',
      fullName: 'Sneaky Industry'
    });
    await assertFails(batch.commit());
  });

  it('6. Institution cannot create students/{uid}', async () => {
    const db = testEnv.authenticatedContext('inst_uid_2', { role: 'INSTITUTION' }).firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', 'inst_uid_2'), {
      role: 'INSTITUTION',
      approvalStatus: 'PENDING'
    });
    batch.set(doc(db, 'students', 'inst_uid_2'), {
      uid: 'inst_uid_2',
      fullName: 'Sneaky Institution'
    });
    await assertFails(batch.commit());
  });

  it('7. Role cannot be changed by the client after registration', async () => {
    const db = testEnv.authenticatedContext('student_uid_3', { role: 'STUDENT' }).firestore();
    
    // First, register successfully
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', 'student_uid_3'), {
      role: 'STUDENT',
      approvalStatus: 'APPROVED'
    });
    batch.set(doc(db, 'students', 'student_uid_3'), {
      uid: 'student_uid_3',
      fullName: 'Test'
    });
    await assertSucceeds(batch.commit());

    // Next, try to update users/{uid}.role to 'INDUSTRY'
    await assertFails(setDoc(doc(db, 'users', 'student_uid_3'), { role: 'INDUSTRY' }, { merge: true }));
  });

});

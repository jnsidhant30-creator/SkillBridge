import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { describe, beforeAll, afterAll, beforeEach, it } from 'vitest';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';

const describeIfStorageEmulator =
  process.env.FIREBASE_STORAGE_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST
    ? describe
    : describe.skip;

describeIfStorageEmulator('Cloud Storage Security Rules', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const firestoreRules = readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8');
    const storageRules = readFileSync(resolve(__dirname, '../../storage.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: 'demo-skillbridge',
      firestore: { rules: firestoreRules },
      storage: { rules: storageRules },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it('TEST 1: verification_documents allows owner & platform admin, denies other approved institutions and disallowed file types', async () => {
    const ownerUid = 'org_owner_1';
    const otherInstUid = 'inst_other_2';
    const pdfPayload = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', otherInstUid), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
      });
    });

    const ownerStorage = testEnv.authenticatedContext(ownerUid).storage();
    const otherInstStorage = testEnv.authenticatedContext(otherInstUid).storage();
    const adminStorage = testEnv
      .authenticatedContext(AUTHORIZED_ADMIN_UID, { admin: true })
      .storage();

    const targetPath = `verification_documents/${ownerUid}/accreditation.pdf`;

    await assertSucceeds(
      Promise.resolve(ownerStorage.ref(targetPath).put(pdfPayload, { contentType: 'application/pdf' }))
    );
    await assertSucceeds(ownerStorage.ref(targetPath).getDownloadURL());
    await assertSucceeds(adminStorage.ref(targetPath).getDownloadURL());

    // Cross-institution access must be denied
    await assertFails(otherInstStorage.ref(targetPath).getDownloadURL());
    await assertFails(
      Promise.resolve(otherInstStorage.ref(targetPath).put(pdfPayload, { contentType: 'application/pdf' }))
    );
    await assertFails(otherInstStorage.ref(targetPath).delete());

    // Disallowed MIME type by owner must be denied
    await assertFails(
      Promise.resolve(
        ownerStorage
          .ref(`verification_documents/${ownerUid}/script.html`)
          .put(new Uint8Array([60, 104]), { contentType: 'text/html' })
      )
    );

    await assertSucceeds(ownerStorage.ref(targetPath).delete());
  });

  it('TEST 2: messageAttachments allows verified conversation participants and denies non-members, missing conversations, and membership spoofing', async () => {
    const participantA = 'stu_member_1';
    const participantB = 'ind_member_2';
    const outsider = 'outsider_user_3';
    const convId = 'conv_sec_1';
    const pdfPayload = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'conversations', convId), {
        participantIds: [participantA, participantB],
        type: 'APPLICATION',
        relationshipId: 'rel_1',
        createdBy: participantA,
        readState: {},
      });
    });

    const storageA = testEnv.authenticatedContext(participantA).storage();
    const storageB = testEnv.authenticatedContext(participantB).storage();
    const storageOutsider = testEnv.authenticatedContext(outsider).storage();
    const firestoreOutsider = testEnv.authenticatedContext(outsider).firestore();

    const attachmentPath = `messageAttachments/${convId}/msg_1/resume.pdf`;

    await assertSucceeds(
      Promise.resolve(storageA.ref(attachmentPath).put(pdfPayload, { contentType: 'application/pdf' }))
    );
    await assertSucceeds(storageB.ref(attachmentPath).getDownloadURL());

    // Non-member cannot read or write attachments
    await assertFails(storageOutsider.ref(attachmentPath).getDownloadURL());
    await assertFails(
      Promise.resolve(
        storageOutsider
          .ref(`messageAttachments/${convId}/msg_2/forged.pdf`)
          .put(pdfPayload, { contentType: 'application/pdf' })
      )
    );

    // Non-existent conversation must be denied
    await assertFails(
      Promise.resolve(
        storageOutsider
          .ref('messageAttachments/conv_nonexistent/msg_1/doc.pdf')
          .put(pdfPayload, { contentType: 'application/pdf' })
      )
    );

    // Outsider cannot mutate conversation participantIds in Firestore to grant self access
    await assertFails(
      updateDoc(doc(firestoreOutsider, 'conversations', convId), {
        participantIds: [participantA, participantB, outsider],
      })
    );
  });
});

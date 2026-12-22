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

  it('TEST 3: resumes, certificates, and portfolio allow owner, platform admin, affiliated institution, and recruiters ONLY via active application grant or per-file-type consent', async () => {
    const stuAffiliated = 'stu_affiliated_1';
    const stuConsentedResumeOnly = 'stu_consent_resume_2';
    const stuGenericShareOnly = 'stu_generic_share_3';
    const instAffiliated = 'inst_affiliated_1';
    const instUnrelated = 'inst_unrelated_2';
    const instPending = 'inst_pending_3';
    const indWithGrant = 'ind_grant_1';
    const indWithoutGrant = 'ind_no_grant_2';
    const indPending = 'ind_pending_3';
    const pdfPayload = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, 'users', instAffiliated), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        institutionId: instAffiliated,
      });
      await setDoc(doc(fs, 'users', instUnrelated), {
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        institutionId: instUnrelated,
      });
      await setDoc(doc(fs, 'users', instPending), {
        role: 'INSTITUTION',
        approvalStatus: 'PENDING',
        institutionId: instAffiliated,
      });
      await setDoc(doc(fs, 'users', indWithGrant), {
        role: 'INDUSTRY',
        approvalStatus: 'APPROVED',
      });
      await setDoc(doc(fs, 'users', indWithoutGrant), {
        role: 'INDUSTRY',
        approvalStatus: 'APPROVED',
      });
      await setDoc(doc(fs, 'users', indPending), {
        role: 'INDUSTRY',
        approvalStatus: 'PENDING',
      });

      await setDoc(doc(fs, 'students', stuAffiliated), {
        uid: stuAffiliated,
        institutionId: instAffiliated,
        institutionAffiliationStatus: 'VERIFIED',
      });
      await setDoc(doc(fs, 'students', stuConsentedResumeOnly), {
        uid: stuConsentedResumeOnly,
        institutionId: instAffiliated,
        institutionAffiliationStatus: 'VERIFIED',
        shareResumeWithRecruiters: true,
      });
      await setDoc(doc(fs, 'students', stuGenericShareOnly), {
        uid: stuGenericShareOnly,
        institutionId: instAffiliated,
        institutionAffiliationStatus: 'VERIFIED',
        shareWithRecruiters: true,
      });

      // Authorized application storage grant between stuAffiliated and indWithGrant
      await setDoc(doc(fs, 'storageAccessGrants', `${stuAffiliated}_${indWithGrant}`), {
        studentId: stuAffiliated,
        industryId: indWithGrant,
        active: true,
        allowedFileTypes: ['resumes', 'certificates', 'portfolio'],
      });
    });

    const stuAffStorage = testEnv.authenticatedContext(stuAffiliated).storage();
    const stuConsentStorage = testEnv.authenticatedContext(stuConsentedResumeOnly).storage();
    const stuGenericStorage = testEnv.authenticatedContext(stuGenericShareOnly).storage();
    const adminStorage = testEnv.authenticatedContext(AUTHORIZED_ADMIN_UID, { admin: true }).storage();
    const instAffStorage = testEnv.authenticatedContext(instAffiliated).storage();
    const instUnrelStorage = testEnv.authenticatedContext(instUnrelated).storage();
    const instPendStorage = testEnv.authenticatedContext(instPending).storage();
    const indGrantStorage = testEnv.authenticatedContext(indWithGrant).storage();
    const indNoGrantStorage = testEnv.authenticatedContext(indWithoutGrant).storage();
    const indPendStorage = testEnv.authenticatedContext(indPending).storage();

    const resumePath = `resumes/${stuAffiliated}/cv.pdf`;
    const certPath = `certificates/${stuAffiliated}/aws.pdf`;
    const portfolioPath = `portfolio/${stuAffiliated}/demo.pdf`;
    const consentedResumePath = `resumes/${stuConsentedResumeOnly}/cv.pdf`;
    const consentedCertPath = `certificates/${stuConsentedResumeOnly}/cert.pdf`;
    const genericResumePath = `resumes/${stuGenericShareOnly}/cv.pdf`;

    // Upload by owners
    await assertSucceeds(Promise.resolve(stuAffStorage.ref(resumePath).put(pdfPayload, { contentType: 'application/pdf' })));
    await assertSucceeds(Promise.resolve(stuAffStorage.ref(certPath).put(pdfPayload, { contentType: 'application/pdf' })));
    await assertSucceeds(Promise.resolve(stuAffStorage.ref(portfolioPath).put(pdfPayload, { contentType: 'application/pdf' })));
    await assertSucceeds(Promise.resolve(stuConsentStorage.ref(consentedResumePath).put(pdfPayload, { contentType: 'application/pdf' })));
    await assertSucceeds(Promise.resolve(stuConsentStorage.ref(consentedCertPath).put(pdfPayload, { contentType: 'application/pdf' })));
    await assertSucceeds(Promise.resolve(stuGenericStorage.ref(genericResumePath).put(pdfPayload, { contentType: 'application/pdf' })));

    // Owner and platform admin can read all
    await assertSucceeds(stuAffStorage.ref(resumePath).getDownloadURL());
    await assertSucceeds(adminStorage.ref(resumePath).getDownloadURL());
    await assertSucceeds(adminStorage.ref(certPath).getDownloadURL());
    await assertSucceeds(adminStorage.ref(portfolioPath).getDownloadURL());

    // Affiliated approved institution can read; unrelated or pending institution denied
    await assertSucceeds(instAffStorage.ref(resumePath).getDownloadURL());
    await assertSucceeds(instAffStorage.ref(certPath).getDownloadURL());
    await assertSucceeds(instAffStorage.ref(portfolioPath).getDownloadURL());

    await assertFails(instUnrelStorage.ref(resumePath).getDownloadURL());
    await assertFails(instUnrelStorage.ref(certPath).getDownloadURL());
    await assertFails(instUnrelStorage.ref(portfolioPath).getDownloadURL());
    await assertFails(instPendStorage.ref(resumePath).getDownloadURL());

    // Recruiter with active grant can read; recruiter without grant denied; pending recruiter denied
    await assertSucceeds(indGrantStorage.ref(resumePath).getDownloadURL());
    await assertSucceeds(indGrantStorage.ref(certPath).getDownloadURL());
    await assertSucceeds(indGrantStorage.ref(portfolioPath).getDownloadURL());

    await assertFails(indNoGrantStorage.ref(resumePath).getDownloadURL());
    await assertFails(indNoGrantStorage.ref(certPath).getDownloadURL());
    await assertFails(indNoGrantStorage.ref(portfolioPath).getDownloadURL());
    await assertFails(indPendStorage.ref(resumePath).getDownloadURL());

    // Explicit per-file-type sharing consent only unlocks that file type (resumes yes, certificates no)
    await assertSucceeds(indNoGrantStorage.ref(consentedResumePath).getDownloadURL());
    await assertFails(indNoGrantStorage.ref(consentedCertPath).getDownloadURL());

    // Generic shareWithRecruiters flag alone does NOT unlock private resumes
    await assertFails(indNoGrantStorage.ref(genericResumePath).getDownloadURL());

    // Cross-user write remains denied
    await assertFails(
      Promise.resolve(indGrantStorage.ref(`resumes/${stuAffiliated}/forged.pdf`).put(pdfPayload, { contentType: 'application/pdf' }))
    );
  }, 25000);
});

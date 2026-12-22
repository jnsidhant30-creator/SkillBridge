import { createRequire } from 'module';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { app, auth } from '../lib/firebase';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';

const require = createRequire(import.meta.url);
const admin = require('../../functions/node_modules/firebase-admin');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-skillbridge';
const BUCKET_NAME = `${PROJECT_ID}.appspot.com`;
const hasFunctionsEmulator = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST &&
    process.env.FIREBASE_AUTH_EMULATOR_HOST &&
    process.env.FUNCTIONS_EMULATOR
);

// Vitest detection when running under firebase emulators:exec (--only auth,firestore,functions,storage)
const hasCoreEmulators = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST
);

const describeIfEmulators = hasCoreEmulators ? describe : describe.skip;

let adminApp: any;
let adminDb: any;
let adminAuth: any;
let adminStorageBucket: any;

async function clearCollection(name: string) {
  const snap = await adminDb.collection(name).get();
  if (snap.empty) return;
  const batch = adminDb.batch();
  snap.docs.forEach((d: any) => batch.delete(d.ref));
  await batch.commit();
}

async function resetData() {
  await Promise.all([
    clearCollection('users'),
    clearCollection('students'),
    clearCollection('industries'),
    clearCollection('institutions'),
    clearCollection('opportunities'),
    clearCollection('applications'),
    clearCollection('interviews'),
    clearCollection('assessments'),
    clearCollection('assessmentResults'),
    clearCollection('conversations'),
    clearCollection('searchRateLimits'),
    clearCollection('certifications'),
    clearCollection('storageAccessGrants'),
    clearCollection('auditLogs'),
    clearCollection('notifications'),
  ]);
  if (adminStorageBucket && process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
    const [files] = await adminStorageBucket.getFiles({ prefix: 'messageAttachments/' });
    await Promise.all(files.map((f: any) => f.delete({ ignoreNotFound: true })));
  }
}

async function signInAs(uid: string, claims: Record<string, unknown> = {}) {
  try {
    await adminAuth.createUser({ uid });
  } catch {
    // user already exists in auth emulator
  }
  await adminAuth.setCustomUserClaims(uid, claims);
  const token = await adminAuth.createCustomToken(uid, claims);
  if (!auth) throw new Error('Firebase client auth not initialized.');
  await signInWithCustomToken(auth, token);
}

describeIfEmulators('Cloud Functions Security Hardening (Emulators)', () => {
  beforeAll(async () => {
    const existing = admin.apps.find((a: any) => a.name === 'fn-security-admin');
    adminApp =
      existing ||
      admin.initializeApp(
        { projectId: PROJECT_ID, storageBucket: BUCKET_NAME },
        'fn-security-admin'
      );
    adminDb = admin.firestore(adminApp);
    adminAuth = admin.auth(adminApp);
    adminStorageBucket = admin.storage(adminApp).bucket(BUCKET_NAME);
  });

  beforeEach(async () => {
    if (auth?.currentUser) await signOut(auth);
    await resetData();
  }, 15000);

  afterAll(async () => {
    if (auth?.currentUser) await signOut(auth);
    await resetData();
    if (adminApp) await adminApp.delete();
  }, 15000);

  it('setUserRoleClaim restricts elevated grants to Platform Admin and syncUserRoleClaim requires APPROVED org', async () => {
    const fns = getFunctions(app as any);
    const setRole = httpsCallable(fns, 'setUserRoleClaim');
    const syncRole = httpsCallable(fns, 'syncUserRoleClaim');

    await adminDb.collection('users').doc('inst_caller').set({
      role: 'INSTITUTION',
      approvalStatus: 'APPROVED',
    });
    await adminDb.collection('users').doc('target_user').set({
      role: 'INDUSTRY',
      approvalStatus: 'APPROVED',
      industryId: 'target_user',
    });
    await adminDb.collection('users').doc('pending_ind').set({
      role: 'INDUSTRY',
      approvalStatus: 'PENDING',
    });
    await adminDb.collection('industries').doc('pending_ind').set({
      userId: 'pending_ind',
      companyName: 'Pending Corp',
      status: 'PENDING_APPROVAL',
    });
    await adminDb.collection('industries').doc('target_user').set({
      userId: 'target_user',
      companyName: 'Approved Corp',
      status: 'APPROVED',
    });

    // Institution caller CANNOT grant INDUSTRY or INSTITUTION claims
    await signInAs('inst_caller', { role: 'INSTITUTION', institutionId: 'inst_caller' });
    await expect(setRole({ targetUid: 'target_user', role: 'INDUSTRY' })).rejects.toThrow();
    await expect(setRole({ targetUid: 'target_user', role: 'ADMIN' })).rejects.toThrow();

    // Pending org CANNOT mint INDUSTRY claim via syncUserRoleClaim
    await signInAs('pending_ind', {});
    await expect(syncRole({})).rejects.toThrow();

    // Approved org syncs role + industryId cleanly
    await signInAs('target_user', {});
    const syncRes: any = await syncRole({});
    expect(syncRes.data.success).toBe(true);
    expect(syncRes.data.role).toBe('INDUSTRY');
    expect(syncRes.data.industryId).toBe('target_user');

    // Platform Admin CAN grant approved org claim
    await signInAs(AUTHORIZED_ADMIN_UID, { role: 'ADMIN', admin: true, platformAdmin: true });
    const adminGrant: any = await setRole({ targetUid: 'target_user', role: 'INDUSTRY' });
    expect(adminGrant.data.success).toBe(true);
  }, 60000);

  it('verifyStudentCredential and getInstitutionAnalytics derive trusted institution scope and deny cross-institution access', async () => {
    const fns = getFunctions(app as any);
    const verifyCred = httpsCallable(fns, 'verifyStudentCredential');
    const getAnalytics = httpsCallable(fns, 'getInstitutionAnalytics');

    const instA = 'inst_fn_a';
    const instB = 'inst_fn_b';
    const stuA = 'stu_fn_a';
    const stuB = 'stu_fn_b';

    await Promise.all([
      adminDb.collection('users').doc(instA).set({ role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instA }),
      adminDb.collection('users').doc(instB).set({ role: 'INSTITUTION', approvalStatus: 'APPROVED', institutionId: instB }),
      adminDb.collection('students').doc(stuA).set({ uid: stuA, institutionId: instA, institutionAffiliationStatus: 'VERIFIED', skills: [{ id: 'sk_1', name: 'React', score: 85 }], profileCompletion: 90 }),
      adminDb.collection('students').doc(stuB).set({ uid: stuB, institutionId: instB, institutionAffiliationStatus: 'VERIFIED', skills: [{ id: 'sk_2', name: 'Go', score: 90 }], profileCompletion: 95 }),
      adminDb.collection('certifications').doc('cert_stu_a').set({ studentId: stuA, name: 'A Cert', status: 'PENDING_VERIFICATION' }),
      adminDb.collection('certifications').doc('cert_stu_b').set({ studentId: stuB, name: 'B Cert', status: 'PENDING_VERIFICATION' }),
      adminDb.collection('applications').doc(`${stuA}_opp_1`).set({ studentId: stuA, industryId: 'ind_1', opportunityId: 'opp_1', status: 'SELECTED', opportunityType: 'INTERNSHIP' }),
      adminDb.collection('applications').doc(`${stuB}_opp_2`).set({ studentId: stuB, industryId: 'ind_1', opportunityId: 'opp_2', status: 'APPLIED', opportunityType: 'INTERNSHIP' }),
    ]);

    await signInAs(instA, { role: 'INSTITUTION', institutionId: instA });

    // Affiliated verification succeeds
    const okVerify: any = await verifyCred({ studentUid: stuA, certificationId: 'cert_stu_a', skillId: 'sk_1' });
    expect(okVerify.data.success).toBe(true);

    // Cross-institution verification & cross-student cert hijack denied
    await expect(verifyCred({ studentUid: stuB, certificationId: 'cert_stu_b' })).rejects.toThrow();
    await expect(verifyCred({ studentUid: stuA, certificationId: 'cert_stu_b' })).rejects.toThrow();

    // Cross-institution analytics spoofing denied
    await expect(getAnalytics({ institutionId: instB })).rejects.toThrow();

    // Trusted analytics strictly scoped to instA cohort (1 student, 1 application, 1 verified cert)
    const analyticsRes: any = await getAnalytics({});
    expect(analyticsRes.data.data.institutionId).toBe(instA);
    expect(analyticsRes.data.data.overview.totalStudents).toBe(1);
    expect(analyticsRes.data.data.overview.totalApplications).toBe(1);
    expect(analyticsRes.data.data.certifications.totalCertifications).toBe(1);
  }, 60000);

  it('searchMentors blocks unapproved callers and returns strictly allowlisted public fields without PII', async () => {
    const fns = getFunctions(app as any);
    const searchMentors = httpsCallable(fns, 'searchMentors');

    await adminDb.collection('users').doc('stu_reader').set({ role: 'STUDENT', approvalStatus: 'APPROVED' });
    await adminDb.collection('users').doc('pend_reader').set({ role: 'INDUSTRY', approvalStatus: 'PENDING' });
    await adminDb.collection('students').doc('mentor_1').set({
      uid: 'mentor_1',
      fullName: 'Asha Verma',
      email: 'private.asha@example.com',
      phone: '+91-99999-00000',
      institutionId: 'secret_inst_id',
      resumeUrl: 'https://secret.example/resume.pdf',
      bio: 'Distributed systems mentor',
      skillTags: ['TypeScript', 'Firebase'],
      isMentor: true,
      mentorOptIn: true,
    });
    await adminDb.collection('students').doc('mentor_unopted').set({
      uid: 'mentor_unopted',
      fullName: 'Unopted Student',
      bio: 'Should remain excluded without explicit opt-in',
      isMentor: true,
    });

    // Pending org with stale custom claim is still blocked by authoritative users/{uid} approval check
    await signInAs('pend_reader', { role: 'INDUSTRY' });
    await expect(searchMentors({})).rejects.toThrow();

    // Approved reader receives sanitized public projection only
    await signInAs('stu_reader', { role: 'STUDENT' });
    const res: any = await searchMentors({});
    expect(res.data.results).toHaveLength(1);
    const mentor = res.data.results[0];
    expect(mentor.displayName).toBe('Asha Verma');
    expect(mentor.bio).toBe('Distributed systems mentor');
    expect(mentor.skillTags).toEqual(['TypeScript', 'Firebase']);
    expect(mentor.email).toBeUndefined();
    expect(mentor.phone).toBeUndefined();
    expect(mentor.institutionId).toBeUndefined();
    expect(mentor.resumeUrl).toBeUndefined();
  }, 60000);

  it('createApplicationAuthoritative & withdrawApplicationAuthoritative synchronize storageAccessGrants cleanly', async () => {
    const fns = getFunctions(app as any);
    const createApp = httpsCallable(fns, 'createApplicationAuthoritative');
    const withdrawApp = httpsCallable(fns, 'withdrawApplicationAuthoritative');

    const stuId = 'stu_apply_1';
    const indId = 'ind_apply_1';
    const oppId = 'opp_apply_1';

    await Promise.all([
      adminDb.collection('users').doc(stuId).set({ role: 'STUDENT', approvalStatus: 'APPROVED' }),
      adminDb.collection('students').doc(stuId).set({ uid: stuId, fullName: 'App Student', email: 's@example.com', skills: [] }),
      adminDb.collection('opportunities').doc(oppId).set({
        id: oppId,
        industryId: indId,
        companyName: 'Synth Labs',
        title: 'Security Intern',
        type: 'INTERNSHIP',
        status: 'PUBLISHED',
        requiredSkills: [],
      }),
    ]);

    await signInAs(stuId, { role: 'STUDENT' });
    const applyRes: any = await createApp({
      opportunityId: oppId,
      resumeStoragePath: `resumes/${stuId}/cv_1.pdf`,
    });
    expect(applyRes.data.success).toBe(true);

    const grantSnapAfterApply = await adminDb.collection('storageAccessGrants').doc(`${stuId}_${indId}`).get();
    expect(grantSnapAfterApply.exists).toBe(true);
    expect(grantSnapAfterApply.data()?.active).toBe(true);

    const withdrawRes: any = await withdrawApp({ applicationId: applyRes.data.applicationId });
    expect(withdrawRes.data.success).toBe(true);

    const grantSnapAfterWithdraw = await adminDb.collection('storageAccessGrants').doc(`${stuId}_${indId}`).get();
    expect(grantSnapAfterWithdraw.exists).toBe(false);
  }, 60000);

  it('scheduleInterviewAuthoritative verifies application ownership and derives studentId from application', async () => {
    const fns = getFunctions(app as any);
    const scheduleInterview = httpsCallable(fns, 'scheduleInterviewAuthoritative');

    const indOwner = 'ind_int_owner';
    const indOther = 'ind_int_other';
    const stuOwner = 'stu_int_target';
    const stuOther = 'stu_int_victim';

    await Promise.all([
      adminDb.collection('users').doc(indOwner).set({ role: 'INDUSTRY', approvalStatus: 'APPROVED' }),
      adminDb.collection('users').doc(indOther).set({ role: 'INDUSTRY', approvalStatus: 'APPROVED' }),
      adminDb.collection('applications').doc('app_int_owned').set({
        id: 'app_int_owned',
        opportunityId: 'opp_owned',
        industryId: indOwner,
        studentId: stuOwner,
        status: 'SHORTLISTED',
      }),
      adminDb.collection('applications').doc('app_int_withdrawn').set({
        id: 'app_int_withdrawn',
        opportunityId: 'opp_owned',
        industryId: indOwner,
        studentId: stuOwner,
        status: 'WITHDRAWN',
      }),
    ]);

    // Unrelated recruiter cannot schedule interview for another recruiter's application
    await signInAs(indOther, { role: 'INDUSTRY', industryId: indOther });
    await expect(
      scheduleInterview({
        applicationId: 'app_int_owned',
        studentId: stuOther,
        scheduledAt: '2026-12-10T10:00:00Z',
      })
    ).rejects.toThrow();

    // Owner cannot spoof a mismatched studentId or schedule for withdrawn application
    await signInAs(indOwner, { role: 'INDUSTRY', industryId: indOwner });
    await expect(
      scheduleInterview({
        applicationId: 'app_int_owned',
        studentId: stuOther,
        scheduledAt: '2026-12-10T10:00:00Z',
      })
    ).rejects.toThrow();
    await expect(
      scheduleInterview({
        applicationId: 'app_int_withdrawn',
        scheduledAt: '2026-12-10T10:00:00Z',
      })
    ).rejects.toThrow();

    // Legitimate scheduling derives studentId from the application automatically
    const okRes: any = await scheduleInterview({
      applicationId: 'app_int_owned',
      scheduledAt: '2026-12-10T10:00:00Z',
      meetingLink: 'https://meet.example.com/room-1',
    });
    expect(okRes.data.success).toBe(true);
    expect(okRes.data.studentId).toBe(stuOwner);
    const interviewDoc = await adminDb.collection('interviews').doc(okRes.data.interviewId).get();
    expect(interviewDoc.exists).toBe(true);
    expect(interviewDoc.data()?.studentId).toBe(stuOwner);
  }, 60000);

  it('assessments strip answer keys before submission, grade server-side, and sync assessedSkills without trusting self-declared scores', async () => {
    const fns = getFunctions(app as any);
    const getAssessments = httpsCallable(fns, 'getPublishedAssessmentsAuthoritative');
    const submitAssessment = httpsCallable(fns, 'submitAssessmentAuthoritative');
    const calcMatch = httpsCallable(fns, 'calculateAuthoritativeOpportunityMatch');

    const stuId = 'stu_assess_1';
    await Promise.all([
      adminDb.collection('users').doc(stuId).set({ role: 'STUDENT', approvalStatus: 'APPROVED' }),
      adminDb.collection('students').doc(stuId).set({
        uid: stuId,
        fullName: 'Assess Student',
        skills: [{ name: 'TypeScript', score: 100, verified: true }], // Unbacked self-declared claim
      }),
      adminDb.collection('assessments').doc('ass_pub_1').set({
        title: 'TS Security',
        status: 'PUBLISHED',
        institutionId: 'inst_owner_1',
        skills: [{ skillName: 'TypeScript', weight: 100 }],
        questions: [
          {
            id: 'q1',
            question: 'Strict equality operator?',
            options: ['==', '===', '='],
            correctAnswer: 1,
            skillName: 'TypeScript',
            points: 10,
          },
        ],
      }),
      adminDb.collection('opportunities').doc('opp_match_1').set({
        id: 'opp_match_1',
        industryId: 'ind_1',
        status: 'PUBLISHED',
        requiredSkills: [{ name: 'TypeScript', score: 90 }],
      }),
    ]);

    await signInAs(stuId, { role: 'STUDENT' });
    const listRes: any = await getAssessments({});
    expect(listRes.data.assessments).toHaveLength(1);
    expect(listRes.data.assessments[0].questions[0].correctAnswer).toBeUndefined();
    expect(listRes.data.assessments[0].questions[0].correctOptionIndex).toBeUndefined();

    // Before authoritative assessment: self-declared 100 is capped at 60 in authoritative matching
    const beforeMatch: any = await calcMatch({ opportunityId: 'opp_match_1' });
    expect(beforeMatch.data.skillBreakdown[0].studentScore).toBe(60);

    // Submit authoritative assessment and verify assessedSkills is synced cleanly
    const submitRes: any = await submitAssessment({
      assessmentId: 'ass_pub_1',
      answers: [{ questionId: 'q1', selectedAnswer: 1 }],
    });
    expect(submitRes.data.success).toBe(true);
    expect(submitRes.data.result.overallScore).toBe(100);

    const studentAfter = (await adminDb.collection('students').doc(stuId).get()).data();
    expect(studentAfter.assessedSkills[0].score).toBe(100);
    expect(studentAfter.assessedSkills[0].serverAuthoritative).toBe(true);

    const afterMatch: any = await calcMatch({ opportunityId: 'opp_match_1' });
    expect(afterMatch.data.skillBreakdown[0].studentScore).toBe(100);
  }, 60000);

  it('sendMessage validates exact conversation Storage paths & metadata and search functions enforce quotas before queries', async () => {
    const fns = getFunctions(app as any);
    const sendMessage = httpsCallable(fns, 'sendMessage');
    const searchSkills = httpsCallable(fns, 'searchSkills');

    const stuId = 'stu_msg_1';
    const indId = 'ind_msg_1';
    const convId = `APPLICATION_${indId}_${stuId}`;

    await Promise.all([
      adminDb.collection('users').doc(stuId).set({ role: 'STUDENT', approvalStatus: 'APPROVED' }),
      adminDb.collection('users').doc(indId).set({ role: 'INDUSTRY', approvalStatus: 'APPROVED' }),
      adminDb.collection('conversations').doc(convId).set({
        id: convId,
        type: 'APPLICATION',
        participantIds: [indId, stuId],
        readState: { [indId]: null, [stuId]: null },
      }),
    ]);

    // Upload a real attachment under the exact conversation prefix
    const validPath = `messageAttachments/${convId}/msg_1/portfolio.pdf`;
    await adminStorageBucket.file(validPath).save(Buffer.from('%PDF-1.4-att'), {
      contentType: 'application/pdf',
    });

    await signInAs(stuId, { role: 'STUDENT' });

    // Weak includes() bypass or non-existent Storage object must be rejected
    await expect(
      sendMessage({
        conversationId: convId,
        attachment: {
          name: 'bypass.pdf',
          storagePath: `resumes/victim/cv.pdf?x=${convId}`,
          contentType: 'application/pdf',
          size: 100,
        },
      })
    ).rejects.toThrow();

    await expect(
      sendMessage({
        conversationId: convId,
        attachment: {
          name: 'missing.pdf',
          storagePath: `messageAttachments/${convId}/msg_999/missing.pdf`,
          contentType: 'application/pdf',
          size: 100,
        },
      })
    ).rejects.toThrow();

    // Valid uploaded attachment succeeds
    const okMsg: any = await sendMessage({
      conversationId: convId,
      text: 'Attached document',
      attachment: {
        name: 'portfolio.pdf',
        storagePath: validPath,
        contentType: 'application/pdf',
        size: 12,
      },
    });
    expect(okMsg.data.success).toBe(true);

    // Quota exhaustion blocks searchSkills before querying database
    const minute = Math.floor(Date.now() / 60000);
    await adminDb.collection('searchRateLimits').doc(`skills_${stuId}`).set({ [minute]: 30 });
    await expect(searchSkills({ name: 'react' })).rejects.toThrow();
  }, 45000);

  it('adminExportDatasetAuthoritative enforces admin auth, query caps, allowlisted fields, and audit logging', async () => {
    const fns = getFunctions(app as any);
    const adminExport = httpsCallable(fns, 'adminExportDatasetAuthoritative');

    await Promise.all([
      adminDb.collection('users').doc('inst_exp').set({ role: 'INSTITUTION', approvalStatus: 'APPROVED' }),
      adminDb.collection('users').doc(AUTHORIZED_ADMIN_UID).set({ role: 'ADMIN', approvalStatus: 'APPROVED', platformAdmin: true }),
      adminDb.collection('students').doc('stu_exp_1').set({
        uid: 'stu_exp_1',
        fullName: 'Export Student 1',
        email: 'hidden1@example.com',
        phone: '+91-1111111111',
        resumeUrl: 'https://secret.example/1.pdf',
        institutionId: 'inst_exp',
        department: 'CSE',
        degree: 'B.Tech',
        readinessScore: 82,
      }),
      adminDb.collection('students').doc('stu_exp_2').set({
        uid: 'stu_exp_2',
        fullName: 'Export Student 2',
        email: 'hidden2@example.com',
        institutionId: 'inst_exp',
        department: 'ECE',
        degree: 'B.Tech',
        readinessScore: 76,
      }),
      adminDb.collection('students').doc('stu_exp_3').set({
        uid: 'stu_exp_3',
        fullName: 'Export Student 3',
        email: 'hidden3@example.com',
        institutionId: 'inst_exp',
      }),
    ]);

    // Non-admin institution cannot export platform datasets
    await signInAs('inst_exp', { role: 'INSTITUTION', institutionId: 'inst_exp' });
    await expect(adminExport({ type: 'students', limit: 2 })).rejects.toThrow();

    // Platform Admin exports cleanly with strict row cap, allowlisted columns (no emails/resumes), and audit trail
    await signInAs(AUTHORIZED_ADMIN_UID, { role: 'ADMIN', admin: true, platformAdmin: true });
    const res: any = await adminExport({ type: 'students', limit: 2 });
    expect(res.data.success).toBe(true);
    expect(res.data.limitApplied).toBe(2);
    expect(res.data.count).toBe(2);
    expect(res.data.csv).toContain('UID,Full Name,Department,Degree,Institution ID,Readiness Score,Interests Count,Created At');
    expect(res.data.csv).not.toContain('hidden1@example.com');
    expect(res.data.csv).not.toContain('secret.example');
    expect(res.data.csv).not.toContain('+91-1111111111');

    const auditSnap = await adminDb.collection('auditLogs').where('action', '==', 'ADMIN_BULK_EXPORT').get();
    expect(auditSnap.empty).toBe(false);
    expect(auditSnap.docs[0].data().performedBy).toBe(AUTHORIZED_ADMIN_UID);
    expect(auditSnap.docs[0].data().limitApplied).toBe(2);
  }, 45000);
});

// Unused flag lint keep clean
void hasFunctionsEmulator;

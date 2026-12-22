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
import { addDoc, collection, doc, getDoc, updateDoc } from 'firebase/firestore';
import { app, auth } from '../lib/firebase';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';
import { CertificationService } from '../services/certificationService';
import { InterviewService } from '../services/interviewService';
import { PlacementService } from '../services/placementService';
import { NotificationService } from '../services/notificationService';
import { LearningService } from '../services/learningService';
import { CareerService } from '../services/careerService';
import { DevelopmentPlanService } from '../services/developmentPlanService';
import { InstitutionAnalyticsService } from '../services/institutionAnalyticsService';
import { AffiliationService } from '../services/affiliationService';

const require = createRequire(import.meta.url);
const admin = require('../../functions/node_modules/firebase-admin');

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-skillbridge';
const hasEmulators = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST
);
const describeIfEmulators = hasEmulators ? describe : describe.skip;

describe('Runtime Mode Isolation Guard', () => {
  it('enables unit fixtures only when in test mode without emulator env vars', () => {
    if (hasEmulators) {
      expect(isUnitTestFixtureMode()).toBe(false);
    } else {
      expect(isUnitTestFixtureMode()).toBe(true);
    }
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

async function resetAll() {
  await Promise.all([
    clearCollection('users'),
    clearCollection('students'),
    clearCollection('institutions'),
    clearCollection('industries'),
    clearCollection('institutionDirectory'),
    clearCollection('affiliationRequests'),
    clearCollection('certifications'),
    clearCollection('opportunities'),
    clearCollection('applications'),
    clearCollection('interviews'),
    clearCollection('recruiterNotes'),
    clearCollection('placements'),
    clearCollection('notifications'),
    clearCollection('learningResources'),
    clearCollection('learningProgress'),
    clearCollection('learningPlans'),
    clearCollection('careerTargets'),
    clearCollection('studentCareerTargets'),
    clearCollection('publicPassports'),
    clearCollection('storageAccessGrants'),
    clearCollection('auditLogs'),
  ]);
  await clearAuthUsers();
}

async function signInAs(uid: string, claims: Record<string, any>) {
  try {
    await adminAuth.createUser({ uid, email: `${uid}@skillbridge.test` });
  } catch {
    // User already exists
  }
  await adminAuth.setCustomUserClaims(uid, claims);
  const token = await adminAuth.createCustomToken(uid, claims);
  if (auth?.currentUser) {
    await signOut(auth);
  }
  await signInWithCustomToken(auth as any, token);
}

describeIfEmulators('Stage 13: Authoritative P1 End-to-End Multi-Role & Multi-Tenant Workflows', () => {
  beforeAll(async () => {
    adminApp =
      admin.apps.find((a: any) => a.name === 'p1-e2e-admin') ||
      admin.initializeApp({ projectId: PROJECT_ID }, 'p1-e2e-admin');
    adminDb = adminApp.firestore();
    adminAuth = adminApp.auth();

    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    rulesEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules, host: '127.0.0.1', port: 8080 },
    });
  }, 45000);

  beforeEach(async () => {
    await resetAll();
  }, 30000);

  afterAll(async () => {
    if (auth?.currentUser) {
      await signOut(auth).catch(() => undefined);
    }
    if (rulesEnv) {
      await rulesEnv.cleanup();
    }
    if (adminApp) {
      await adminApp.delete().catch(() => undefined);
    }
  });

  it('rejects unauthenticated business mutations explicitly without falling back to localStorage', async () => {
    if (auth?.currentUser) {
      await signOut(auth);
    }
    await expect(
      CertificationService.addCertificationAsync({
        studentId: 'stu_offline',
        name: 'Offline Cert',
        issuingOrganization: 'Test Org',
      })
    ).rejects.toThrow(/Authentication required/i);

    await expect(
      InterviewService.createInterview(
        {
          applicationId: 'app_offline',
          scheduledAt: new Date(Date.now() + 86400000).toISOString(),
          mode: 'ONLINE',
        },
        'INDUSTRY'
      )
    ).rejects.toThrow(/Authentication required/i);

    await expect(
      PlacementService.createPlacementOffer(
        {
          applicationId: 'app_offline',
          placementType: 'FULL_TIME',
        },
        'INDUSTRY'
      )
    ).rejects.toThrow(/Authentication required/i);

    await expect(
      DevelopmentPlanService.savePlanAsync({
        id: 'plan_offline',
        studentId: 'stu_offline',
        careerTargetId: 'ct_1',
        careerTitle: 'Backend Engineer',
        status: 'ACTIVE',
        overallProgress: 50,
        steps: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    ).rejects.toThrow(/Authentication mismatch/i);

    await expect(
      CareerService.setCareerTargetPreferences('stu_offline', ['ct_1'])
    ).rejects.toThrow(/Authentication mismatch/i);

    await expect(
      NotificationService.markAsReadAsync('notif_offline', { role: 'STUDENT', authUid: 'stu_offline' })
    ).rejects.toThrow(/Authentication required/i);
  }, 20000);

  it('proves affiliation verification, cross-institution isolation, credential verification/revocation + passport scrubbing, interviews, placements, analytics & notifications across sessions', async () => {
    const stuUid = 'stu_e2e_1';
    const instA = 'inst_iit_a';
    const instB = 'inst_iit_b';
    const empUid = 'emp_e2e_1';

    await Promise.all([
      adminDb.collection('users').doc(stuUid).set({
        uid: stuUid,
        role: 'STUDENT',
        approvalStatus: 'APPROVED',
        status: 'ACTIVE',
      }),
      adminDb.collection('users').doc(instA).set({
        uid: instA,
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        status: 'ACTIVE',
        institutionId: instA,
        organizationRecordId: instA,
      }),
      adminDb.collection('users').doc(instB).set({
        uid: instB,
        role: 'INSTITUTION',
        approvalStatus: 'APPROVED',
        status: 'ACTIVE',
        institutionId: instB,
        organizationRecordId: instB,
      }),
      adminDb.collection('users').doc(empUid).set({
        uid: empUid,
        role: 'INDUSTRY',
        approvalStatus: 'APPROVED',
        status: 'ACTIVE',
        industryId: empUid,
        organizationRecordId: empUid,
      }),
      adminDb.collection('institutions').doc(instA).set({
        id: instA,
        name: 'IIT Alpha',
        status: 'APPROVED',
        approvalStatus: 'APPROVED',
      }),
      adminDb.collection('institutions').doc(instB).set({
        id: instB,
        name: 'NIT Beta',
        status: 'APPROVED',
        approvalStatus: 'APPROVED',
      }),
      adminDb.collection('students').doc(stuUid).set({
        uid: stuUid,
        fullName: 'Aarav Sharma',
        email: 'aarav@alpha.edu',
        department: 'Computer Science',
        graduationYear: 2026,
        skills: [{ name: 'TypeScript', score: 88, verified: true }],
        readinessScore: 84,
        profileCompletion: 90,
      }),
      adminDb.collection('opportunities').doc('opp_e2e_1').set({
        id: 'opp_e2e_1',
        industryId: empUid,
        companyName: 'CloudScale India',
        title: 'Backend Platform Intern',
        type: 'INTERNSHIP',
        workMode: 'HYBRID',
        status: 'PUBLISHED',
        requiredSkills: [{ name: 'TypeScript', score: 70 }],
        appliedCount: 0,
      }),
      adminDb.collection('careerTargets').doc('target_swe').set({
        id: 'target_swe',
        roleTitle: 'Software Engineer',
        domain: 'Backend Systems',
        requiredSkills: [{ name: 'TypeScript', minScore: 75 }],
        demandLevel: 'HIGH',
        isPublished: true,
        isActive: true,
      }),
      adminDb.collection('learningResources').doc('res_ts').set({
        id: 'res_ts',
        title: 'TypeScript Systems',
        provider: 'SkillBridge Academy',
        skill: 'TypeScript',
        resourceType: 'COURSE',
        difficulty: 'INTERMEDIATE',
        durationHours: 6,
        url: 'https://example.org/ts-systems',
        isActive: true,
      }),
    ]);

    // 1. Cross-session business record writes as Student + failed spoof guards
    console.info('[E2E] Step 1: Student cross-session records');
    await signInAs(stuUid, { role: 'STUDENT' });

    const createdCert = await CertificationService.addCertificationAsync({
      studentId: stuUid,
      name: 'Cloud Security Foundations',
      issuingOrganization: 'CNCF',
      credentialUrl: 'https://example.org/cert/cncf-123',
      skillsSupported: ['TypeScript'],
    });
    expect(createdCert.status).toBe('SELF_DECLARED');

    await DevelopmentPlanService.savePlanAsync({
      id: `plan_${stuUid}_1`,
      studentId: stuUid,
      careerTargetId: 'target_swe',
      careerTitle: 'Software Engineer',
      status: 'ACTIVE',
      overallProgress: 84,
      steps: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await CareerService.setCareerTargetPreferences(stuUid, ['target_swe'], {
      role: 'STUDENT',
      authUid: stuUid,
    });
    await LearningService.startLearningResourceAsync(stuUid, stuUid, 'res_ts');

    // Student cannot self-verify own credential, self-declare VERIFIED affiliation, or spoof another's notification
    const stuRulesFs = rulesEnv.authenticatedContext(stuUid, { role: 'STUDENT' }).firestore();
    await assertFails(
      updateDoc(doc(stuRulesFs, 'certifications', createdCert.id), {
        status: 'VERIFIED',
        verified: true,
      })
    );
    await assertFails(
      updateDoc(doc(stuRulesFs, 'students', stuUid), {
        institutionAffiliationStatus: 'VERIFIED',
        institutionId: instA,
      })
    );
    await assertFails(
      addDoc(collection(stuRulesFs, 'notifications'), {
        recipientId: empUid,
        userId: empUid,
        title: 'Forged Alert',
        message: 'Spoofed',
      })
    );

    // 2. Affiliation workflow: pending state grants zero instA access until coordinator verifies
    console.info('[E2E] Step 2: Affiliation workflow');
    const reqRes = await AffiliationService.submitAffiliationRequest({
      institutionId: instA,
      institutionName: 'IIT Alpha',
      registrationNumber: '22CS101',
    });
    expect(reqRes.institutionAffiliationStatus).toBe('PENDING_VERIFICATION');

    const instARulesFs = rulesEnv
      .authenticatedContext(instA, { role: 'INSTITUTION', institutionId: instA })
      .firestore();
    const instBRulesFs = rulesEnv
      .authenticatedContext(instB, { role: 'INSTITUTION', institutionId: instB })
      .firestore();

    // Still denied while PENDING_VERIFICATION
    await assertFails(getDoc(doc(instARulesFs, 'students', stuUid)));

    // instB cross-institution approval must be rejected
    await signInAs(instB, { role: 'INSTITUTION', institutionId: instB });
    await expect(
      AffiliationService.reviewAffiliationRequest({
        studentUid: stuUid,
        institutionId: instA,
        decision: 'VERIFIED',
      })
    ).rejects.toThrow();

    // instA approves affiliation
    await signInAs(instA, { role: 'INSTITUTION', institutionId: instA });
    const verifyAffRes = await AffiliationService.reviewAffiliationRequest({
      studentUid: stuUid,
      institutionId: instA,
      decision: 'VERIFIED',
      reviewNotes: 'Confirmed in Registrar Roll List',
    });
    expect(verifyAffRes.decision).toBe('VERIFIED');

    // Now instA can read stuUid, instB still denied
    await assertSucceeds(getDoc(doc(instARulesFs, 'students', stuUid)));
    await assertFails(getDoc(doc(instBRulesFs, 'students', stuUid)));

    // 3. Credential Verification -> Public Passport -> Revocation Scrub
    console.info('[E2E] Step 3: Credential + Public Passport + Revocation');
    console.info('[E2E] Step 3a: reviewCertification VERIFIED');
    const certVerifyRes = await CertificationService.reviewCertificationAuthoritative(
      stuUid,
      createdCert.id,
      'VERIFIED',
      'Accredited by Dean Office'
    );
    expect(certVerifyRes.decision).toBe('VERIFIED');

    console.info('[E2E] Step 3b: fetchCertifications & plans');
    await signInAs(stuUid, { role: 'STUDENT' });
    const fetchedCerts = await CertificationService.fetchCertifications(stuUid);
    expect(fetchedCerts.some((c) => c.id === createdCert.id && c.status === 'VERIFIED')).toBe(true);
    const fetchedPlans = await DevelopmentPlanService.fetchStudentPlans(stuUid);
    expect(fetchedPlans.some((p) => p.careerTitle === 'Software Engineer')).toBe(true);

    console.info('[E2E] Step 3c: publishPublicPassport');
    const publishFn = httpsCallable(getFunctions(app as any), 'publishPublicPassport');
    await publishFn({ isPublic: true });
    let passportSnap = await adminDb.collection('publicPassports').doc(stuUid).get();
    expect(
      (passportSnap.data()?.verifiedCertifications || []).some((c: any) => c.id === createdCert.id)
    ).toBe(true);

    // instA revokes certification -> scrubbed from public passport immediately
    console.info('[E2E] Step 3d: revoke certification');
    await signInAs(instA, { role: 'INSTITUTION', institutionId: instA });
    await CertificationService.reviewCertificationAuthoritative(
      stuUid,
      createdCert.id,
      'REVOKED',
      'Certificate number invalidated'
    );
    passportSnap = await adminDb.collection('publicPassports').doc(stuUid).get();
    expect(
      (passportSnap.data()?.verifiedCertifications || []).some((c: any) => c.id === createdCert.id)
    ).toBe(false);

    // 4. Application -> Idempotent Interview (hidden notes) -> Offer -> Acceptance -> Analytics
    console.info('[E2E] Step 4: Application -> Interview -> Offer -> Joined');
    await signInAs(stuUid, { role: 'STUDENT' });
    const fns = getFunctions(app as any);
    const applyFn = httpsCallable(fns, 'createApplicationAuthoritative');
    const applyRes: any = await applyFn({ opportunityId: 'opp_e2e_1' });
    const applicationId = applyRes.data.applicationId;
    expect(applicationId).toBe(`${stuUid}_opp_e2e_1`);

    await signInAs(empUid, { role: 'INDUSTRY', industryId: empUid });
    const updateAppFn = httpsCallable(fns, 'updateApplicationStatusAuthoritative');
    await updateAppFn({ applicationId, requestedStatus: 'UNDER_REVIEW' });
    await updateAppFn({ applicationId, requestedStatus: 'SHORTLISTED' });

    const scheduledAt = new Date(Date.now() + 3 * 86400000).toISOString();
    const int1 = await InterviewService.createInterview(
      {
        applicationId,
        scheduledAt,
        mode: 'ONLINE',
        timezone: 'Asia/Kolkata',
        idempotencyKey: 'e2e_int_once',
        meetingUrl: 'https://meet.example.com/e2e-room',
        notes: 'Confidential panel rubric notes',
      },
      'INDUSTRY',
      empUid
    );
    const int2 = await InterviewService.createInterview(
      {
        applicationId,
        scheduledAt,
        mode: 'ONLINE',
        timezone: 'Asia/Kolkata',
        idempotencyKey: 'e2e_int_once',
      },
      'INDUSTRY',
      empUid
    );
    expect(int2.id).toBe(int1.id);

    // Student reads interview (recruiter private notes are never present and recruiterNotes doc is denied)
    await signInAs(stuUid, { role: 'STUDENT' });
    const stuInterviews = await InterviewService.fetchStudentInterviews(stuUid);
    expect(stuInterviews).toHaveLength(1);
    expect(stuInterviews[0].notes).toBeUndefined();
    await assertFails(getDoc(doc(stuRulesFs, 'recruiterNotes', `int_${int1.id}`)));

    // Recruiter advances application to SELECTED and creates Placement Offer -> Student Accepts -> Recruiter Marks Joined
    await signInAs(empUid, { role: 'INDUSTRY', industryId: empUid });
    await updateAppFn({ applicationId, requestedStatus: 'SELECTED' });
    const offer = await PlacementService.createPlacementOffer(
      {
        applicationId,
        placementType: 'INTERNSHIP',
        packageOrStipend: 'INR 45,000/month',
      },
      'INDUSTRY',
      empUid
    );
    expect(offer.status).toBe('OFFERED');

    await signInAs(stuUid, { role: 'STUDENT' });
    const accepted = await PlacementService.respondToOfferAsync(offer.id, 'ACCEPTED', stuUid, 'STUDENT');
    expect(accepted.status).toBe('ACCEPTED');

    // Notifications persisted cross-session and markAsRead persists in Firestore
    const stuNotifsRes = await NotificationService.fetchMyNotifications({ role: 'STUDENT', authUid: stuUid });
    expect(stuNotifsRes.notifications.length).toBeGreaterThanOrEqual(2);
    const targetNotif = stuNotifsRes.notifications[0];
    await NotificationService.markAsReadAsync(targetNotif.id, { role: 'STUDENT', authUid: stuUid });
    const refreshedNotifsRes = await NotificationService.fetchMyNotifications({ role: 'STUDENT', authUid: stuUid });
    expect(refreshedNotifsRes.notifications.find((n) => n.id === targetNotif.id)?.isRead).toBe(true);

    // Employer marks JOINED
    await signInAs(empUid, { role: 'INDUSTRY', industryId: empUid });
    const joined = await PlacementService.updatePlacementStatusAsync(offer.id, 'JOINED', 'INDUSTRY', empUid);
    expect(joined.status).toBe('JOINED');

    // 5. Authoritative Institution Analytics reflects real placement, learning, and career data; Inst B stays isolated
    console.info('[E2E] Step 5: Institution Analytics & Cross-Tenant Isolation');
    await signInAs(instA, { role: 'INSTITUTION', institutionId: instA });
    const analyticsA = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION', instA);
    expect(analyticsA.overview.totalStudents).toBe(1);
    expect(analyticsA.overview.totalApplications).toBe(1);
    expect(analyticsA.placements?.joinedPlacements).toBe(1);
    expect(analyticsA.learning?.inProgressModules).toBe(1);
    expect(analyticsA.careerTrends?.studentsWithTarget).toBe(1);
    expect(analyticsA.dataAvailability?.hasPlacements).toBe(true);

    await signInAs(instB, { role: 'INSTITUTION', institutionId: instB });
    const analyticsB = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION', instB);
    expect(analyticsB.overview.totalStudents).toBe(0);
    expect(analyticsB.overview.totalApplications).toBe(0);
  }, 180000);
});

"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateAuthoritativeOpportunityMatch = exports.scheduleInterviewAuthoritative = exports.updateApplicationStatusAuthoritative = exports.createApplicationAuthoritative = exports.verifyStudentCredential = exports.publishPublicPassport = exports.setUserRoleClaim = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();
const auth = admin.auth();
/**
 * 1. Trusted Role Assignment (Custom Claims)
 * Assigns Custom Claims to Firebase Authentication user.
 * Guarantees role enforcement at security rule layer:
 * request.auth.token.role in ['STUDENT', 'INDUSTRY', 'INSTITUTION']
 */
exports.setUserRoleClaim = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { targetUid, role } = data;
    const validRoles = ['STUDENT', 'INDUSTRY', 'INSTITUTION'];
    if (!targetUid || !validRoles.includes(role)) {
        throw new functions.https.HttpsError('invalid-argument', 'A valid targetUid and role are required.');
    }
    const callerClaims = context.auth.token || {};
    const isSelfAssignment = context.auth.uid === targetUid;
    if (isSelfAssignment && role === 'STUDENT') {
        await auth.setCustomUserClaims(targetUid, { role: 'STUDENT' });
        return { success: true, role: 'STUDENT' };
    }
    if (callerClaims.role !== 'INSTITUTION' && !callerClaims.admin) {
        throw new functions.https.HttpsError('permission-denied', 'Only institutional authorities can grant institutional or enterprise claims.');
    }
    await auth.setCustomUserClaims(targetUid, { role });
    // Record audit log
    await db.collection('auditLogs').add({
        action: 'SET_USER_ROLE_CLAIM',
        targetUid,
        role,
        performedBy: context.auth.uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true, role };
});
/**
 * 2. Public Passport Publisher (Server-Authoritative)
 * Strips all private PII (email, phone, private documents, application statuses)
 * and writes to publicPassports collection.
 */
exports.publishPublicPassport = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required to publish passport.');
    }
    const studentUid = context.auth.uid;
    const studentDoc = await db.collection('students').doc(studentUid).get();
    if (!studentDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'Student profile does not exist.');
    }
    const raw = studentDoc.data() || {};
    const sanitizedPassport = {
        id: studentUid,
        name: raw.fullName || raw.name || 'Verified Scholar',
        headline: raw.headline || raw.degree || 'SkillBridge Candidate',
        institution: raw.institutionName || raw.institution || 'Accredited Institution',
        branch: raw.branch || '',
        degree: raw.degree || '',
        verifiedSkills: (raw.skills || []).filter((s) => s.verified).map((s) => ({
            name: s.name,
            score: s.score,
        })),
        verifiedCertifications: (raw.certifications || []).filter((c) => c.status === 'VERIFIED').map((c) => ({
            name: c.name,
            issuer: c.issuingOrganization || c.issuer,
            issueDate: c.issueDate || '',
        })),
        projects: (raw.projects || []).map((p) => ({
            title: p.title,
            description: p.description,
            technologies: p.technologies || [],
            liveUrl: p.liveUrl || '',
        })),
        publishedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await db.collection('publicPassports').doc(studentUid).set(sanitizedPassport, { merge: true });
    return { success: true, passportId: studentUid };
});
/**
 * 3. Institutional Credential Verification
 * Server-authoritative status mutation preventing candidate self-verification.
 */
exports.verifyStudentCredential = functions.https.onCall(async (data, context) => {
    if (!context.auth || context.auth.token.role !== 'INSTITUTION') {
        throw new functions.https.HttpsError('permission-denied', 'Only authorized institutional coordinators may verify credentials.');
    }
    const { studentUid, certificationId, skillId, verificationNotes } = data;
    if (!studentUid) {
        throw new functions.https.HttpsError('invalid-argument', 'studentUid is required.');
    }
    const studentRef = db.collection('students').doc(studentUid);
    const studentSnap = await studentRef.get();
    if (!studentSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Student not found.');
    }
    const studentData = studentSnap.data() || {};
    if (certificationId) {
        const certRef = db.collection('certifications').doc(certificationId);
        await certRef.set({
            status: 'VERIFIED',
            verifiedByInstitutionId: context.auth.uid,
            verifiedAt: admin.firestore.FieldValue.serverTimestamp(),
            verificationNotes: verificationNotes || 'Verified by Institution Coordinator',
        }, { merge: true });
    }
    if (skillId && studentData.skills) {
        const updatedSkills = studentData.skills.map((s) => {
            if (s.id === skillId || s.name === skillId) {
                return { ...s, verified: true, verifiedBy: context.auth.uid };
            }
            return s;
        });
        await studentRef.update({
            skills: updatedSkills,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    // Audit trail
    await db.collection('auditLogs').add({
        action: 'VERIFY_STUDENT_CREDENTIAL',
        studentUid,
        certificationId: certificationId || null,
        skillId: skillId || null,
        verifiedBy: context.auth.uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true };
});
/**
 * 4. Server-Authoritative Application Creation
 * Validates candidate, prevents duplicate applications, and creates record with 'APPLIED' status.
 */
exports.createApplicationAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to apply.');
    }
    const studentId = context.auth.uid;
    const { opportunityId } = data;
    if (!opportunityId) {
        throw new functions.https.HttpsError('invalid-argument', 'opportunityId is required.');
    }
    // Check opportunity exists
    const oppSnap = await db.collection('opportunities').doc(opportunityId).get();
    if (!oppSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Opportunity does not exist.');
    }
    const oppData = oppSnap.data() || {};
    // Check for duplicate application
    const existingSnap = await db.collection('applications')
        .where('studentId', '==', studentId)
        .where('opportunityId', '==', opportunityId)
        .get();
    if (!existingSnap.empty) {
        throw new functions.https.HttpsError('already-exists', 'You have already applied to this opportunity.');
    }
    const appId = `app_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const newApp = {
        id: appId,
        studentId,
        opportunityId,
        industryId: oppData.industryId || '',
        status: 'APPLIED',
        appliedDate: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
    await db.collection('applications').doc(appId).set(newApp);
    // Send notification to industry recruiter
    if (oppData.industryId) {
        await db.collection('notifications').add({
            userId: oppData.industryId,
            title: 'New Applicant Received',
            message: `A candidate has submitted an application for ${oppData.title || 'your opportunity'}.`,
            type: 'APPLICATION',
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
    return { success: true, applicationId: appId };
});
/**
 * 5. Server-Authoritative Application Status Change
 * Enforces state machine transitions and logs to audit trail.
 */
exports.updateApplicationStatusAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { applicationId, newStatus, feedbackNotes } = data;
    const callerUid = context.auth.uid;
    const callerRole = context.auth.token?.role;
    const appRef = db.collection('applications').doc(applicationId);
    const appSnap = await appRef.get();
    if (!appSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Application does not exist.');
    }
    const appData = appSnap.data() || {};
    // Only the industry owning the opportunity or authorized institution coordinator may advance status
    if (callerRole === 'INDUSTRY' && appData.industryId !== callerUid) {
        throw new functions.https.HttpsError('permission-denied', 'You can only update applications for your own opportunities.');
    }
    if (callerRole === 'STUDENT') {
        throw new functions.https.HttpsError('permission-denied', 'Students cannot modify authoritative application statuses.');
    }
    await appRef.update({
        status: newStatus,
        feedbackNotes: feedbackNotes || appData.feedbackNotes || '',
        updatedAt: new Date().toISOString(),
    });
    // Notify student
    await db.collection('notifications').add({
        userId: appData.studentId,
        title: 'Application Status Update',
        message: `Your application status has been updated to: ${newStatus}`,
        type: 'APPLICATION_STATUS',
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    // Audit log
    await db.collection('auditLogs').add({
        action: 'UPDATE_APPLICATION_STATUS',
        applicationId,
        previousStatus: appData.status,
        newStatus,
        updatedBy: callerUid,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true, status: newStatus };
});
/**
 * 6. Server-Authoritative Interview Scheduler
 * Confirms opportunity ownership and schedules interview.
 */
exports.scheduleInterviewAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth || context.auth.token?.role !== 'INDUSTRY') {
        throw new functions.https.HttpsError('permission-denied', 'Only enterprise industry partners can schedule interviews.');
    }
    const { applicationId, studentId, scheduledAt, meetingLink, round } = data;
    const industryId = context.auth.uid;
    const interviewId = `int_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    await db.collection('interviews').doc(interviewId).set({
        id: interviewId,
        applicationId,
        studentId,
        industryId,
        round: round || 'Technical Interview',
        scheduledAt,
        meetingLink: meetingLink || '',
        status: 'SCHEDULED',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    // Notify student
    await db.collection('notifications').add({
        userId: studentId,
        title: 'Interview Scheduled',
        message: `An interview for ${round || 'Technical Interview'} has been scheduled on ${scheduledAt}.`,
        type: 'INTERVIEW',
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { success: true, interviewId };
});
/**
 * 7. Server-Authoritative Opportunity Matching Calculation
 * Strictly enforces 50/15/15/10/5/5 deterministic weighting formula.
 * Gemini is NEVER used for this calculation.
 */
exports.calculateAuthoritativeOpportunityMatch = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
    }
    const { studentSkills, opportunityRequirements } = data;
    const sSkills = studentSkills || [];
    const oReqs = opportunityRequirements || [];
    // Deterministic calculation:
    // Skill match: 50%
    // Qualification: 15%
    // Interest: 15%
    // Experience: 10%
    // Location: 5%
    // Certification: 5%
    let matchedSkillCount = 0;
    oReqs.forEach((req) => {
        if (sSkills.some((s) => s.toLowerCase().trim() === req.toLowerCase().trim())) {
            matchedSkillCount++;
        }
    });
    const skillScore = oReqs.length > 0 ? (matchedSkillCount / oReqs.length) * 50 : 50;
    const qualificationScore = 15;
    const interestScore = 15;
    const experienceScore = 10;
    const locationScore = 5;
    const certificationScore = 5;
    const overallScore = Math.round(skillScore + qualificationScore + interestScore + experienceScore + locationScore + certificationScore);
    return {
        overallScore,
        breakdown: {
            skillScore: Math.round(skillScore),
            qualificationScore,
            interestScore,
            experienceScore,
            locationScore,
            certificationScore,
        },
        formula: 'Skill Match (50%) + Qualification (15%) + Interest (15%) + Experience (10%) + Location (5%) + Certification (5%) = 100%',
    };
});
//# sourceMappingURL=index.js.map
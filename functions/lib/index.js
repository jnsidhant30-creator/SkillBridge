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
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncIndustryDirectoryOnWrite = exports.syncInstitutionDirectoryOnWrite = exports.searchMentors = exports.searchSkills = exports.searchOpportunities = exports.reportMessage = exports.getMessages = exports.listConversations = exports.markConversationRead = exports.sendMessage = exports.startConversation = exports.getInstitutionAnalytics = exports.submitAssessmentAuthoritative = exports.getPublishedAssessmentsAuthoritative = exports.calculateAuthoritativeOpportunityMatch = exports.scheduleInterviewAuthoritative = exports.updateApplicationStatusAuthoritative = exports.withdrawApplicationAuthoritative = exports.createApplicationAuthoritative = exports.verifyStudentCredential = exports.publishPublicPassport = exports.syncUserRoleClaim = exports.adminApproveOrganizationAccount = exports.adminSetUserAccountStatus = exports.setUserRoleClaim = exports.AUTHORIZED_ADMIN_UID = void 0;
exports.getAuthoritativeRole = getAuthoritativeRole;
exports.requireRole = requireRole;
exports.checkIsAdmin = checkIsAdmin;
exports.requireAdmin = requireAdmin;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const firestore_1 = require("firebase-admin/firestore");
__exportStar(require("./aiFunctions"), exports);
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();
const auth = admin.auth();
async function getAuthoritativeRole(uid) {
    const doc = await db.collection('users').doc(uid).get();
    if (!doc.exists)
        return null;
    return doc.data();
}
async function requireRole(uid, requiredRole) {
    const userData = await getAuthoritativeRole(uid);
    if (!userData)
        throw new functions.https.HttpsError('permission-denied', 'User not found');
    const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    if (!roles.includes(userData.role) || userData.approvalStatus !== 'APPROVED') {
        throw new functions.https.HttpsError('permission-denied', 'Missing or insufficient authoritative permissions.');
    }
    return userData;
}
exports.AUTHORIZED_ADMIN_UID = 'vSqv8j3sima1LUvFSsaphAiwdKe2';
async function checkIsAdmin(context) {
    if (!context.auth || context.auth.uid !== exports.AUTHORIZED_ADMIN_UID)
        return false;
    const token = context.auth.token || {};
    return Boolean(token.admin === true ||
        token.platformAdmin === true ||
        token.role === 'ADMIN');
}
async function requireAdmin(context) {
    const isAdmin = await checkIsAdmin(context);
    if (!isAdmin) {
        throw new functions.https.HttpsError('permission-denied', 'Administrative authorization required: Caller does not match the authorized platform administrator UID.');
    }
}
/**
 * 1. Trusted Role Assignment (Custom Claims)
 * Assigns Custom Claims to Firebase Authentication user.
 * Guarantees role enforcement at security rule layer:
 * request.auth.token.role in ['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN']
 */
exports.setUserRoleClaim = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const { targetUid, role } = data;
    const validRoles = ['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN'];
    if (!targetUid || !validRoles.includes(role)) {
        throw new functions.https.HttpsError('invalid-argument', 'A valid targetUid and role are required.');
    }
    const callerClaims = context.auth.token || {};
    const isSelfAssignment = context.auth.uid === targetUid;
    if (isSelfAssignment && role === 'STUDENT') {
        await auth.setCustomUserClaims(targetUid, { role: 'STUDENT' });
        return { success: true, role: 'STUDENT' };
    }
    const isCallerAdmin = await checkIsAdmin(context);
    if (callerClaims.role !== 'INSTITUTION' && !isCallerAdmin) {
        throw new functions.https.HttpsError('permission-denied', 'Only institutional or platform authorities can grant elevated claims.');
    }
    if (role === 'ADMIN') {
        if (!isCallerAdmin || targetUid !== exports.AUTHORIZED_ADMIN_UID) {
            throw new functions.https.HttpsError('permission-denied', 'Only the explicitly authorized UID can be granted platform-admin privileges.');
        }
        await auth.setCustomUserClaims(targetUid, { role: 'ADMIN', admin: true, platformAdmin: true });
    }
    else {
        await auth.setCustomUserClaims(targetUid, { role });
    }
    // Record audit log
    await db.collection('auditLogs').add({
        action: 'SET_USER_ROLE_CLAIM',
        targetUid,
        role,
        performedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true, role };
});
/**
 * 1.1 Admin Account Status Management
 */
exports.adminSetUserAccountStatus = functions.https.onCall(async (data, context) => {
    await requireAdmin(context);
    const { targetUid, status, reason } = data;
    if (!targetUid || !['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].includes(status)) {
        throw new functions.https.HttpsError('invalid-argument', 'Valid targetUid and status (ACTIVE/SUSPENDED/DEACTIVATED) are required.');
    }
    const userRef = db.collection('users').doc(targetUid);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'Target user does not exist.');
    }
    const previousStatus = userDoc.data()?.status || 'UNKNOWN';
    await userRef.update({
        status,
        approvalStatus: status === 'ACTIVE' ? 'APPROVED' : status,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
        statusChangeReason: reason || null,
    });
    // Sync Firebase Auth disabled state
    try {
        await auth.updateUser(targetUid, {
            disabled: status === 'SUSPENDED',
        });
    }
    catch (authErr) {
        console.warn('[Admin] Failed to update auth disabled state for user:', targetUid, authErr);
    }
    await db.collection('auditLogs').add({
        action: 'USER_STATUS_CHANGE',
        targetUid,
        previousStatus,
        newStatus: status,
        reason: reason || null,
        performedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true, status };
});
/**
 * 1.2 Admin Approve Organization Account (Institution or Industry)
 */
exports.adminApproveOrganizationAccount = functions.https.onCall(async (data, context) => {
    await requireAdmin(context);
    const { targetUid, role, organizationRecordId, decision, reason } = data;
    if (!targetUid || !['INSTITUTION', 'INDUSTRY'].includes(role) || !['APPROVED', 'REJECTED'].includes(decision)) {
        throw new functions.https.HttpsError('invalid-argument', 'Invalid parameters for organization approval.');
    }
    const userRef = db.collection('users').doc(targetUid);
    await userRef.update({
        approvalStatus: decision,
        status: decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED',
        organizationRecordId: organizationRecordId || null,
        reviewedBy: context.auth.uid,
        reviewedAt: firestore_1.FieldValue.serverTimestamp(),
        rejectionReason: decision === 'REJECTED' ? reason || 'Application rejected by platform administrator.' : null,
    });
    const profileCol = role === 'INSTITUTION' ? 'institutions' : 'industries';
    const profileRef = db.collection(profileCol).doc(targetUid);
    await profileRef.set({
        status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        verified: decision === 'APPROVED',
        reviewedBy: context.auth.uid,
        reviewedAt: firestore_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    if (decision === 'APPROVED') {
        const claimsPayload = { role };
        if (role === 'INSTITUTION')
            claimsPayload.institutionId = organizationRecordId || targetUid;
        if (role === 'INDUSTRY')
            claimsPayload.industryId = organizationRecordId || targetUid;
        await auth.setCustomUserClaims(targetUid, claimsPayload);
    }
    await db.collection('auditLogs').add({
        action: `ORG_${decision}`,
        targetUid,
        role,
        organizationRecordId: organizationRecordId || targetUid,
        reason: reason || null,
        performedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true, decision };
});
/**
 * 1.5 Trusted Role Synchronization (Recovery)
 * Synchronizes the user's custom claim based on their authoritative Firestore profile.
 * Provides a secure recovery path if a user successfully registered but failed claim assignment.
 */
exports.syncUserRoleClaim = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const uid = context.auth.uid;
    // Check authoritative collections in order of likelihood
    const studentDoc = await db.collection('students').doc(uid).get();
    if (studentDoc.exists) {
        await auth.setCustomUserClaims(uid, { role: 'STUDENT' });
        return { success: true, role: 'STUDENT' };
    }
    const industryDoc = await db.collection('industries').doc(uid).get();
    if (industryDoc.exists) {
        await auth.setCustomUserClaims(uid, { role: 'INDUSTRY' });
        return { success: true, role: 'INDUSTRY' };
    }
    const institutionDoc = await db.collection('institutions').doc(uid).get();
    if (institutionDoc.exists) {
        await auth.setCustomUserClaims(uid, { role: 'INSTITUTION' });
        return { success: true, role: 'INSTITUTION' };
    }
    throw new functions.https.HttpsError('not-found', 'User profile not found in any authoritative collection.');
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
    const isPublic = data?.isPublic !== undefined ? Boolean(data.isPublic) : true;
    const studentDoc = await db.collection('students').doc(studentUid).get();
    if (!studentDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'Student profile does not exist.');
    }
    const raw = studentDoc.data() || {};
    // Fetch verified certifications only
    const certsSnap = await db
        .collection('certifications')
        .where('studentId', '==', studentUid)
        .where('status', '==', 'VERIFIED')
        .get();
    const certDocs = certsSnap.docs.map((d) => d.data());
    const combinedCerts = [...certDocs];
    if (Array.isArray(raw.certifications)) {
        for (const sc of raw.certifications) {
            if (sc.status === 'VERIFIED' && !combinedCerts.some((c) => c.id === sc.id)) {
                combinedCerts.push(sc);
            }
        }
    }
    // Fetch assessment results for assessed skills and evidence
    const resultsSnap = await db
        .collection('assessmentResults')
        .where('studentId', '==', studentUid)
        .get();
    const assessmentResults = resultsSnap.docs.map((d) => d.data());
    const assessedSkillMap = new Map();
    assessmentResults.forEach((r) => {
        if (Array.isArray(r.skillScores)) {
            r.skillScores.forEach((ss) => {
                const norm = (ss.skillName || '').trim().toLowerCase();
                if (norm && (!assessedSkillMap.has(norm) || ss.score > (assessedSkillMap.get(norm)?.score || 0))) {
                    assessedSkillMap.set(norm, {
                        assessmentTitle: r.assessmentTitle || 'Proctored Assessment',
                        score: ss.score,
                        completedAt: r.submittedAt || '',
                    });
                }
            });
        }
    });
    // Skills with strict 3-tier verification semantics: VERIFIED | ASSESSED | SELF_DECLARED
    const skills = (raw.skills || []).map((s) => {
        const norm = (s.name || '').trim().toLowerCase();
        const assessmentInfo = assessedSkillMap.get(norm);
        let status = 'SELF_DECLARED';
        if (s.verified) {
            status = 'VERIFIED';
        }
        else if (assessmentInfo) {
            status = 'ASSESSED';
        }
        return {
            name: s.name,
            score: s.score || 0,
            category: s.category || 'General',
            status,
            verified: Boolean(s.verified),
            lastTested: s.lastTested || assessmentInfo?.completedAt || null,
            assessmentEvidence: assessmentInfo || null,
        };
    });
    // Canonical projects
    const projectsSnap = await db
        .collection('projects')
        .where('studentId', '==', studentUid)
        .get();
    let projects = projectsSnap.docs.map((d) => d.data());
    if (projects.length === 0 && Array.isArray(raw.projects)) {
        projects = raw.projects.map((p, idx) => ({
            id: `proj-std-${studentUid}-${idx}`,
            studentId: studentUid,
            title: p.title,
            description: p.description,
            technologies: p.technologies || [],
            githubUrl: p.githubUrl || null,
            liveUrl: p.liveUrl || null,
            verified: false,
        }));
    }
    // Sanitized assessment evidence (high-level summaries only, no raw exam questions/answers)
    const assessmentEvidence = assessmentResults.map((r) => ({
        id: r.id || `eval-${Math.random().toString(36).substring(2, 8)}`,
        assessmentId: r.assessmentId,
        assessmentTitle: r.assessmentTitle || 'Proctored Assessment',
        overallScore: r.overallScore,
        submittedAt: r.submittedAt || new Date().toISOString(),
        attemptNumber: r.attemptNumber || 1,
        skillScores: (r.skillScores || []).map((ss) => ({
            skillName: ss.skillName,
            score: ss.score,
        })),
    }));
    // Learning evidence (completed courses - strictly evidence only, isVerifiedSkill: false)
    const progressSnap = await db
        .collection('learningProgress')
        .where('studentId', '==', studentUid)
        .where('status', '==', 'COMPLETED')
        .get();
    const learningEvidence = progressSnap.docs.map((d) => {
        const p = d.data();
        return {
            id: `ev-lr-${p.id || d.id}`,
            resourceId: p.resourceId,
            resourceTitle: p.resourceTitle || 'Industry Competency Learning Module',
            skillName: p.skillName || 'Technical Competency',
            provider: p.provider || 'SkillBridge Academy',
            completedAt: p.completedAt || new Date().toISOString(),
            isVerifiedSkill: false,
        };
    });
    const ledgerHash = `SB-LEDGER-${studentUid.slice(0, 8).toUpperCase()}-${Date.now().toString(16).toUpperCase()}`;
    const sanitizedPassport = {
        id: studentUid,
        studentId: studentUid,
        fullName: raw.fullName || raw.name || 'Verified Scholar',
        headline: raw.bio || `${raw.degree || 'B.Tech'} candidate in ${raw.branch || 'Engineering'}`,
        bio: raw.bio || '',
        institutionName: raw.institutionName || raw.institution || 'Accredited Institution',
        degree: raw.degree || 'Bachelor of Technology',
        branch: raw.branch || '',
        graduationYear: raw.graduationYear || null,
        profilePhotoUrl: raw.profilePhotoUrl || null,
        isPublic,
        skills,
        verifiedCertifications: combinedCerts.map((c) => ({
            id: c.id,
            name: c.name,
            issuingOrganization: c.issuingOrganization || c.issuer,
            credentialId: c.credentialId || null,
            issueDate: c.issueDate || null,
            expiryDate: c.expiryDate || null,
            credentialUrl: c.credentialUrl || null,
            verifiedAt: c.verifiedAt || null,
            status: 'VERIFIED',
        })),
        projects,
        assessmentEvidence,
        learningEvidence,
        readinessScore: raw.readinessScore || 0,
        ledgerHash,
        publishedAt: firestore_1.FieldValue.serverTimestamp(),
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    };
    await db.collection('publicPassports').doc(studentUid).set(sanitizedPassport, { merge: true });
    return { success: true, passportId: studentUid, passport: sanitizedPassport };
});
/**
 * 3. Institutional Credential Verification
 * Server-authoritative status mutation preventing candidate self-verification.
 */
exports.verifyStudentCredential = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'INSTITUTION');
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
            verifiedAt: firestore_1.FieldValue.serverTimestamp(),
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
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
    }
    // Audit trail
    await db.collection('auditLogs').add({
        action: 'VERIFY_STUDENT_CREDENTIAL',
        studentUid,
        certificationId: certificationId || null,
        skillId: skillId || null,
        verifiedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true };
});
/**
 * 4. Server-Authoritative Application Creation (Phase 5 Canonical Implementation)
 * Validates student authentication, prevents duplicate applications with deterministic key in transaction,
 * enforces PUBLISHED opportunity status, checks server-side deadline, rejects client-spoofed statuses/IDs,
 * and sets initial status strictly to 'APPLIED'.
 */
exports.createApplicationAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to apply.');
    }
    // 2. Verify role: Only students may submit applications
    await requireRole(context.auth.uid, 'STUDENT');
    // Authoritative studentId derived strictly from auth.uid
    const studentId = context.auth.uid;
    const { opportunityId, coverLetter, resumeUrl, projectUrl } = data || {};
    if (!opportunityId || typeof opportunityId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'opportunityId is required.');
    }
    let projectLink;
    if (projectUrl != null && projectUrl !== '') {
        try {
            if (typeof projectUrl !== 'string' || projectUrl.length > 2048)
                throw new Error();
            const link = new URL(projectUrl);
            if (!['http:', 'https:'].includes(link.protocol) || link.username || link.password)
                throw new Error();
            projectLink = link.href;
        }
        catch {
            throw new functions.https.HttpsError('invalid-argument', 'Enter a valid http or https project link.');
        }
    }
    // Deterministic application document ID to guarantee race-condition safe duplicate prevention
    const deterministicAppId = `${studentId}_${opportunityId}`;
    const appRef = db.collection('applications').doc(deterministicAppId);
    const oppRef = db.collection('opportunities').doc(opportunityId);
    // Fetch student profile snapshot
    let studentData = {};
    try {
        const studentDoc = await db.collection('students').doc(studentId).get();
        if (studentDoc.exists) {
            studentData = studentDoc.data() || {};
        }
    }
    catch (err) {
        console.warn('[createApplicationAuthoritative] Error loading student profile:', err);
    }
    let createdAppRecord = null;
    await db.runTransaction(async (transaction) => {
        // 1. Check if application already exists (deterministic key check)
        const existingAppSnap = await transaction.get(appRef);
        if (existingAppSnap.exists) {
            throw new functions.https.HttpsError('already-exists', 'You have already applied to this opportunity.');
        }
        // Secondary duplicate query check for legacy document IDs
        const duplicateQuerySnap = await db.collection('applications')
            .where('studentId', '==', studentId)
            .where('opportunityId', '==', opportunityId)
            .limit(1)
            .get();
        if (!duplicateQuerySnap.empty) {
            throw new functions.https.HttpsError('already-exists', 'You have already applied to this opportunity.');
        }
        // 2. Fetch and validate opportunity
        const oppSnap = await transaction.get(oppRef);
        if (!oppSnap.exists) {
            throw new functions.https.HttpsError('not-found', 'Opportunity does not exist.');
        }
        const oppData = oppSnap.data() || {};
        // 3. Validate opportunity status (reject DRAFT, CLOSED, ARCHIVED)
        if (oppData.status !== 'PUBLISHED') {
            throw new functions.https.HttpsError('failed-precondition', `Cannot apply to an opportunity with status "${oppData.status}". Opportunity must be PUBLISHED.`);
        }
        // 4. Validate application deadline using server-side time
        const deadlineStr = oppData.applicationDeadline || oppData.deadline;
        if (deadlineStr) {
            const deadlineTime = deadlineStr.length === 10
                ? new Date(`${deadlineStr}T23:59:59.999Z`).getTime()
                : new Date(deadlineStr).getTime();
            if (!isNaN(deadlineTime) && deadlineTime < Date.now()) {
                throw new functions.https.HttpsError('failed-precondition', 'The application deadline for this opportunity has passed.');
            }
        }
        // 5. Derive canonical industryId strictly from opportunity record
        const authoritativeIndustryId = oppData.industryId || '';
        if (!authoritativeIndustryId) {
            throw new functions.https.HttpsError('failed-precondition', 'Opportunity does not have an associated enterprise industry partner.');
        }
        // 6. Build canonical application record with strictly LOCKED initial status: 'APPLIED'
        const nowIso = new Date().toISOString();
        const match = scoreOpportunity(studentData, oppData, studentId, opportunityId);
        const resume = typeof resumeUrl === 'string' ? resumeUrl.trim() : studentData.resumeUrl;
        createdAppRecord = {
            id: deterministicAppId,
            opportunityId,
            studentId,
            industryId: authoritativeIndustryId,
            status: 'APPLIED', // Locked initial status: client cannot supply any other status
            appliedAt: nowIso,
            updatedAt: nowIso,
            ...(typeof coverLetter === 'string' && coverLetter.trim() && { coverLetter: coverLetter.trim().slice(0, 5000) }),
            ...(resume && { resumeUrl: resume }),
            ...(projectLink && { projectUrl: projectLink }),
            matchScore: match.overallScore, matchBreakdown: match.breakdown, skillMatchItems: match.skillBreakdown,
            strengths: match.strengths, gaps: match.gaps,
            statusHistory: [{ status: 'APPLIED', changedAt: nowIso, changedBy: studentId }],
            // Server-derived convenience snapshots
            opportunityTitle: oppData.title || '',
            companyName: oppData.companyName || '',
            opportunityType: oppData.type || 'INTERNSHIP',
            studentName: studentData.fullName || studentData.name || 'Student Candidate',
            studentEmail: studentData.email || context.auth.token?.email || '',
            studentBranch: studentData.branch || '',
            studentDegree: studentData.degree || '',
            studentLocation: studentData.location || '',
            studentReadinessScore: studentData.readinessScore || 0,
        };
        // 7. Write application and increment applied count atomically
        transaction.set(appRef, createdAppRecord);
        transaction.update(oppRef, {
            appliedCount: firestore_1.FieldValue.increment(1),
            updatedAt: nowIso,
        });
    });
    // Send notification to industry recruiter
    if (createdAppRecord && createdAppRecord.industryId) {
        try {
            await db.collection('notifications').add({
                userId: createdAppRecord.industryId,
                title: 'New Applicant Received',
                message: `A candidate has submitted an application for ${createdAppRecord.opportunityTitle || 'your opportunity'}.`,
                type: 'APPLICATION',
                read: false,
                createdAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
        catch (notifErr) {
            console.warn('[createApplicationAuthoritative] Notification dispatch notice:', notifErr);
        }
    }
    return { success: true, applicationId: deterministicAppId, application: createdAppRecord };
});
/**
 * Server-Authoritative Application Withdrawal (Phase 5 Limited Scope)
 * Allows students to withdraw their own application strictly when in 'APPLIED' status (APPLIED -> WITHDRAWN).
 */
exports.withdrawApplicationAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to withdraw an application.');
    }
    const { applicationId } = data || {};
    if (!applicationId || typeof applicationId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'applicationId is required.');
    }
    const callerUid = context.auth.uid;
    const appRef = db.collection('applications').doc(applicationId);
    return await db.runTransaction(async (transaction) => {
        const appSnap = await transaction.get(appRef);
        if (!appSnap.exists) {
            throw new functions.https.HttpsError('not-found', 'Application does not exist.');
        }
        const appData = appSnap.data() || {};
        // 1. Verify student ownership
        if (appData.studentId !== callerUid) {
            throw new functions.https.HttpsError('permission-denied', 'You can only withdraw your own applications.');
        }
        // 2. Verify state transition: Only APPLIED -> WITHDRAWN is allowed
        if (appData.status !== 'APPLIED') {
            throw new functions.https.HttpsError('failed-precondition', `Only applications with status "APPLIED" can be withdrawn. Current status is "${appData.status}".`);
        }
        const nowIso = new Date().toISOString();
        transaction.update(appRef, {
            status: 'WITHDRAWN',
            updatedAt: nowIso,
        });
        // Log audit trail
        const auditRef = db.collection('auditLogs').doc();
        transaction.set(auditRef, {
            action: 'WITHDRAW_APPLICATION',
            applicationId,
            studentId: callerUid,
            previousStatus: 'APPLIED',
            newStatus: 'WITHDRAWN',
            timestamp: firestore_1.FieldValue.serverTimestamp(),
        });
        return { success: true, applicationId, status: 'WITHDRAWN' };
    });
});
/**
 * 5. Server-Authoritative Application Status Change
 * Enforces state machine transitions, industry opportunity ownership, and logs to audit trail.
 */
exports.updateApplicationStatusAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const callerUid = context.auth.uid;
    // 1. Role verification: Only INDUSTRY users can execute recruitment transitions
    await requireRole(callerUid, 'INDUSTRY');
    const { applicationId, feedbackNotes } = data || {};
    const targetStatus = (data?.requestedStatus || data?.newStatus || '').trim().toUpperCase();
    if (!applicationId || typeof applicationId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'Valid applicationId is required.');
    }
    if (!targetStatus) {
        throw new functions.https.HttpsError('invalid-argument', 'Valid requestedStatus is required.');
    }
    const appRef = db.collection('applications').doc(applicationId);
    await db.runTransaction(async (transaction) => {
        const appSnap = await transaction.get(appRef);
        if (!appSnap.exists) {
            throw new functions.https.HttpsError('not-found', 'Application does not exist.');
        }
        const appData = appSnap.data() || {};
        const currentStatus = appData.status || 'APPLIED';
        // 2. Industry opportunity ownership verification:
        // Check application.industryId == callerUid OR verify via opportunity.industryId == callerUid
        let isOwner = appData.industryId === callerUid;
        if (!isOwner && appData.opportunityId) {
            const oppSnap = await transaction.get(db.collection('opportunities').doc(appData.opportunityId));
            if (oppSnap.exists) {
                const oppData = oppSnap.data() || {};
                if (oppData.industryId === callerUid) {
                    isOwner = true;
                }
            }
        }
        if (!isOwner) {
            throw new functions.https.HttpsError('permission-denied', 'Access denied: You can only update applications for your own enterprise opportunities.');
        }
        // 3. Status transition validity checks
        // Industry cannot withdraw applications
        if (targetStatus === 'WITHDRAWN') {
            throw new functions.https.HttpsError('permission-denied', 'Industry recruiters cannot withdraw applications. Application withdrawal is student-controlled.');
        }
        // Terminal state check
        if (currentStatus === 'SELECTED' || currentStatus === 'REJECTED' || currentStatus === 'WITHDRAWN') {
            throw new functions.https.HttpsError('failed-precondition', `Application is in terminal state "${currentStatus}". No further status transitions are permitted.`);
        }
        const VALID_INDUSTRY_TRANSITIONS = {
            APPLIED: ['UNDER_REVIEW', 'REJECTED'],
            UNDER_REVIEW: ['SHORTLISTED', 'REJECTED'],
            SHORTLISTED: ['INTERVIEW', 'REJECTED'],
            INTERVIEW: ['SELECTED', 'REJECTED', 'SHORTLISTED'],
        };
        const allowedNext = VALID_INDUSTRY_TRANSITIONS[currentStatus] || [];
        if (!allowedNext.includes(targetStatus)) {
            throw new functions.https.HttpsError('failed-precondition', `Illegal recruitment status transition from ${currentStatus} to ${targetStatus}. Allowed transitions: ${allowedNext.join(', ') || 'None'}.`);
        }
        const nowIso = new Date().toISOString();
        const historyEntry = {
            status: targetStatus,
            changedAt: nowIso,
            changedBy: callerUid,
            notes: feedbackNotes || `Recruitment status advanced to ${targetStatus}`,
        };
        const updatedHistory = [...(appData.statusHistory || []), historyEntry];
        transaction.update(appRef, {
            status: targetStatus,
            statusHistory: updatedHistory,
            feedbackNotes: feedbackNotes || appData.feedbackNotes || '',
            updatedAt: nowIso,
        });
        // Notify student
        if (appData.studentId) {
            transaction.set(db.collection('notifications').doc(), {
                userId: appData.studentId,
                title: 'Application Status Update',
                message: `Your application for "${appData.opportunityTitle || 'Opportunity'}" has been updated to: ${targetStatus}.`,
                type: 'APPLICATION_STATUS',
                read: false,
                createdAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
        // Audit log
        transaction.set(db.collection('auditLogs').doc(), {
            action: 'UPDATE_APPLICATION_STATUS',
            applicationId,
            opportunityId: appData.opportunityId,
            studentId: appData.studentId,
            industryId: callerUid,
            previousStatus: currentStatus,
            newStatus: targetStatus,
            updatedBy: callerUid,
            timestamp: firestore_1.FieldValue.serverTimestamp(),
        });
    });
    return { success: true, status: targetStatus, applicationId };
});
/**
 * 6. Server-Authoritative Interview Scheduler
 * Confirms opportunity ownership and schedules interview.
 */
exports.scheduleInterviewAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'INDUSTRY');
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
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
    // Notify student
    await db.collection('notifications').add({
        userId: studentId,
        title: 'Interview Scheduled',
        message: `An interview for ${round || 'Technical Interview'} has been scheduled on ${scheduledAt}.`,
        type: 'INTERVIEW',
        read: false,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true, interviewId };
});
/**
 * 7. Server-Authoritative Opportunity Matching Calculation
 * Strictly enforces 50/15/15/10/5/5 deterministic weighting formula.
 * Gemini is NEVER used for this calculation.
 *
 * Enforcements:
 * - Requires authenticated user with STUDENT role (or candidate context)
 * - Derives studentId strictly from auth.uid (prevents cross-student matching)
 * - Validates opportunity status is PUBLISHED (or OPEN) - rejects DRAFT/CLOSED/ARCHIVED
 * - Loads canonical student profile and opportunity from database
 * - Applies exact locked mathematical formula
 * - Returns structured breakdown, skill details, strengths, gaps, and factual explanation
 */
exports.calculateAuthoritativeOpportunityMatch = functions.https.onCall(async (data, context) => {
    // 1. Verify authentication
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    // 2. Verify role: Only students may calculate matching for themselves
    // 2. Verify role: Only students may calculate matching for themselves
    await requireRole(context.auth.uid, 'STUDENT');
    // 3. Authoritative studentId derived strictly from auth.uid - never trust client input
    const studentId = context.auth.uid;
    if (data?.studentId && data.studentId !== studentId) {
        throw new functions.https.HttpsError('permission-denied', 'A student may calculate matching only for themselves.');
    }
    const { opportunityId } = data || {};
    if (!opportunityId || typeof opportunityId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'Valid opportunityId is required.');
    }
    // 4. Load canonical student profile
    const studentDoc = await db.collection('students').doc(studentId).get();
    if (!studentDoc.exists) {
        throw new functions.https.HttpsError('not-found', 'Student profile does not exist.');
    }
    const student = studentDoc.data() || {};
    // 5. Load requested opportunity
    const oppDoc = await db.collection('opportunities').doc(opportunityId).get();
    if (!oppDoc.exists) {
        throw new functions.https.HttpsError('not-found', `Opportunity "${opportunityId}" does not exist.`);
    }
    const opportunity = oppDoc.data() || {};
    // 6. Verify opportunity is PUBLISHED (reject DRAFT, CLOSED, ARCHIVED)
    const oppStatus = opportunity.status;
    if (oppStatus !== 'PUBLISHED' && oppStatus !== 'OPEN') {
        throw new functions.https.HttpsError('failed-precondition', `Cannot calculate match for an unpublished, draft, closed, or archived opportunity (current status: ${oppStatus}). Opportunity must be PUBLISHED.`);
    }
    return scoreOpportunity(student, opportunity, studentId, opportunityId);
});
function scoreOpportunity(student, opportunity, studentId, opportunityId) {
    // Helper: Normalize strings
    const normalize = (str) => (str || '').trim().toLowerCase();
    // ----------------------------------------------------
    // 1. Skill Score (Max 50 points)
    // ----------------------------------------------------
    const studentSkillMap = {};
    (student.skills || []).forEach((s) => {
        const key = normalize(s.name);
        studentSkillMap[key] = Math.max(studentSkillMap[key] || 0, Number(s.score) || 0);
    });
    const reqSkills = opportunity.requiredSkills || [];
    let totalSkillFulfillmentRatio = 0;
    const skillBreakdown = [];
    const strengths = [];
    const gaps = [];
    let skillScoreRaw = 0;
    if (reqSkills.length === 0) {
        // Rule: If required skills are empty: skillScore = 0
        skillScoreRaw = 0;
    }
    else {
        reqSkills.forEach((req) => {
            const normKey = normalize(req.name);
            const studentScore = studentSkillMap[normKey] || 0;
            const reqScore = Number(req.score) <= 0 ? 0 : Number(req.score);
            const gap = Math.max(reqScore - studentScore, 0);
            let status = 'Major Gap';
            let classification = 'Major Gap';
            if (studentScore >= reqScore || reqScore === 0) {
                status = 'Strong Match';
                classification = 'Strong';
                strengths.push(req.name);
            }
            else if (gap <= 15) {
                status = 'Needs Improvement';
                classification = 'Needs Improvement';
            }
            else {
                status = 'Major Gap';
                classification = 'Major Gap';
                gaps.push(req.name);
            }
            const ratio = reqScore === 0 ? 1.0 : Math.min(studentScore / reqScore, 1.0);
            const contribution = (ratio / reqSkills.length) * 50;
            totalSkillFulfillmentRatio += ratio;
            const weightedContribution = Number(contribution.toFixed(2));
            skillBreakdown.push({
                name: req.name,
                requiredSkill: req.name,
                studentScore,
                requiredScore: reqScore,
                gap,
                status,
                classification,
                contribution: weightedContribution,
                weightedContribution,
            });
        });
        skillScoreRaw = (totalSkillFulfillmentRatio / reqSkills.length) * 50;
    }
    const skillScore = Number(Math.min(Math.max(skillScoreRaw, 0), 50).toFixed(2));
    // ----------------------------------------------------
    // 2. Qualification Score (Max 15 points)
    // ----------------------------------------------------
    let qualificationScore = 0;
    const elig = opportunity.eligibility || {};
    const hasDegreeReq = !!elig.minDegree && elig.minDegree.trim().length > 0;
    const hasBranchReq = !!elig.branches && elig.branches.length > 0;
    if (!hasDegreeReq && !hasBranchReq) {
        // Rule: no qualification requirement = 15
        qualificationScore = 15;
    }
    else {
        let degreeMatched = true;
        let branchMatched = true;
        if (hasDegreeReq) {
            if (!student.degree) {
                degreeMatched = false;
            }
            else {
                const sDeg = normalize(student.degree);
                const reqDeg = normalize(elig.minDegree || '');
                degreeMatched = sDeg.includes(reqDeg) || reqDeg.includes(sDeg);
            }
        }
        if (hasBranchReq) {
            if (!student.branch) {
                branchMatched = false;
            }
            else {
                const sBranch = normalize(student.branch);
                branchMatched = (elig.branches || []).some((b) => {
                    const normB = normalize(b);
                    return sBranch.includes(normB) || normB.includes(sBranch);
                });
            }
        }
        // Rule: degree match = 15, mismatch = 0
        qualificationScore = degreeMatched && branchMatched ? 15 : 0;
    }
    // ----------------------------------------------------
    // 3. Interest Score (Max 15 points)
    // ----------------------------------------------------
    let interestScore = 0;
    const preferredInterests = opportunity.preferredInterests || [];
    if (preferredInterests.length === 0) {
        // Rule: no preferred interests = 15
        interestScore = 15;
    }
    else {
        const studentInterests = (student.interests || []).map((i) => normalize(i));
        const hasOverlap = preferredInterests.some((pi) => {
            const normPi = normalize(pi);
            return studentInterests.some((si) => si.includes(normPi) || normPi.includes(si));
        });
        // Rule: overlap = 15, no overlap = 0
        interestScore = hasOverlap ? 15 : 0;
    }
    // ----------------------------------------------------
    // 4. Experience Score (Max 10 points)
    // ----------------------------------------------------
    let experienceScore = 0;
    const minExp = elig.minExperienceYears;
    const hasExpReq = minExp !== undefined && minExp !== null && minExp > 0;
    if (!hasExpReq) {
        // Rule: no requirement = 10
        experienceScore = 10;
    }
    else {
        let totalYears = 0;
        (student.experience || []).forEach((exp) => {
            const dur = (exp.duration || '').toLowerCase();
            const yrMatch = dur.match(/(\d+(?:\.\d+)?)\s*year/);
            const moMatch = dur.match(/(\d+(?:\.\d+)?)\s*month/);
            if (yrMatch) {
                totalYears += parseFloat(yrMatch[1]);
            }
            else if (moMatch) {
                totalYears += parseFloat(moMatch[1]) / 12;
            }
            else {
                totalYears += 0.25;
            }
        });
        // Rule: meets minimum = 10, below minimum = 0
        experienceScore = totalYears >= (minExp || 0) ? 10 : 0;
    }
    // ----------------------------------------------------
    // 5. Location Score (Max 5 points)
    // ----------------------------------------------------
    let locationScore = 0;
    const isRemote = opportunity.workplaceType === 'REMOTE' ||
        normalize(opportunity.location).includes('remote') ||
        !opportunity.location ||
        normalize(opportunity.location) === 'any';
    if (isRemote) {
        // Rule: no requirement = 5
        locationScore = 5;
    }
    else {
        const sLoc = normalize(student.location || '');
        const oLoc = normalize(opportunity.location || '');
        const locReq = normalize(elig.locationRequirement || '');
        const matchesCity = sLoc.length > 0 && (sLoc.includes(oLoc) || oLoc.includes(sLoc));
        const matchesReq = locReq.length > 0 && sLoc.length > 0 && (sLoc.includes(locReq) || locReq.includes(sLoc));
        // Rule: match = 5, mismatch = 0
        locationScore = matchesCity || matchesReq ? 5 : 0;
    }
    // ----------------------------------------------------
    // 6. Certification Score (Max 5 points)
    // ----------------------------------------------------
    let certificationScore = 0;
    const reqCerts = elig.requiredCertifications || [];
    const minCerts = Number(elig.minCerts) || 0;
    const hasCertReq = reqCerts.length > 0 || minCerts > 0;
    if (!hasCertReq) {
        // Rule: no required certifications = 5
        certificationScore = 5;
    }
    else {
        // Only VERIFIED certifications count
        const verifiedCerts = (student.certifications || []).filter((c) => c.status === 'VERIFIED');
        let allMatched = true;
        if (reqCerts.length > 0) {
            allMatched = reqCerts.every((rc) => {
                const normRc = normalize(rc);
                return verifiedCerts.some((vc) => {
                    const normVc = normalize(vc.name);
                    return normVc.includes(normRc) || normRc.includes(normVc);
                });
            });
        }
        if (minCerts > 0 && verifiedCerts.length < minCerts) {
            allMatched = false;
        }
        // Rule: required certifications matched = 5, missing = 0
        certificationScore = allMatched ? 5 : 0;
    }
    // ----------------------------------------------------
    // 7. Overall Calculation & Rounding (0 - 100, 2 decimals)
    // ----------------------------------------------------
    const rawOverall = skillScore +
        qualificationScore +
        interestScore +
        experienceScore +
        locationScore +
        certificationScore;
    const overallScore = Number(Math.min(Math.max(rawOverall, 0), 100).toFixed(2));
    const breakdown = {
        skillScore,
        qualificationScore,
        interestScore,
        experienceScore,
        locationScore,
        certificationScore,
        skill: skillScore,
        qualification: qualificationScore,
        interest: interestScore,
        experience: experienceScore,
        location: locationScore,
        certification: certificationScore,
    };
    // Skill gaps classification
    const studentMap = (student.skills || []).reduce((acc, s) => {
        acc[normalize(s.name)] = Math.max(acc[normalize(s.name)] || 0, Number(s.score) || 0);
        return acc;
    }, {});
    const skillGaps = reqSkills.map((req) => {
        const normName = normalize(req.name);
        const sScore = studentMap[normName] || 0;
        const effectiveRequired = Number(req.score) <= 0 ? 0 : Number(req.score);
        const gap = Math.max(effectiveRequired - sScore, 0);
        const classification = gap <= 0 ? 'Strong' : gap <= 15 ? 'Needs Improvement' : 'Major Gap';
        return {
            skillName: req.name,
            studentScore: sScore,
            requiredScore: effectiveRequired,
            gap,
            classification,
        };
    });
    const strengthText = strengths.length > 0
        ? `Strong alignment in ${strengths.slice(0, 3).join(', ')}.`
        : 'Basic criteria satisfied.';
    const gapText = gaps.length > 0
        ? `Identified gaps in ${gaps.slice(0, 3).join(', ')}.`
        : 'Meets or exceeds all required skill thresholds.';
    const explanation = `${overallScore}% Match. ${strengthText} ${gapText}`;
    return {
        overallScore,
        breakdown,
        skillBreakdown,
        skillDetails: skillBreakdown,
        strengths,
        gaps,
        explanation,
        skillGaps,
        calculatedAt: new Date().toISOString(),
        opportunityId,
        studentId,
    };
}
/**
 * 8. Server-Authoritative Assessment Query
 * Retrieves published assessments while strictly stripping all answer keys (correctAnswer/correctOptionIndex).
 * Students can NEVER view answer keys prior to evaluation.
 */
exports.getPublishedAssessmentsAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const snap = await db.collection('assessments').where('status', '==', 'PUBLISHED').get();
    const sanitizedAssessments = snap.docs.map((doc) => {
        const raw = doc.data() || {};
        const sanitizedQuestions = (raw.questions || []).map((q) => ({
            id: q.id,
            question: q.question,
            options: q.options || [],
            skillName: q.skillName,
            points: Math.max(0, Number(q.points) || 1),
        }));
        return {
            id: doc.id,
            title: raw.title,
            description: raw.description,
            instructions: raw.instructions || '',
            category: raw.category || 'General',
            skills: raw.skills || [],
            durationMinutes: raw.durationMinutes || 30,
            status: raw.status,
            questions: sanitizedQuestions,
            createdAt: raw.createdAt || new Date().toISOString(),
            updatedAt: raw.updatedAt || new Date().toISOString(),
        };
    });
    return { assessments: sanitizedAssessments };
});
/**
 * 9. Server-Authoritative Assessment Submission & Deterministic Scoring
 * Strictly validates candidate answers against server-side answer keys.
 * Authoritative studentId derived solely from auth.uid.
 * Never auto-verifies skills or modifies student isVerified flag.
 */
exports.submitAssessmentAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated to submit assessments.');
    }
    await requireRole(context.auth.uid, 'STUDENT');
    // Authoritatively derive studentId from auth.uid - browser is never trusted!
    const studentId = context.auth.uid;
    const { assessmentId, answers } = data || {};
    if (!assessmentId || typeof assessmentId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'Valid assessmentId is required.');
    }
    if (!Array.isArray(answers)) {
        throw new functions.https.HttpsError('invalid-argument', 'Answers array is required.');
    }
    // 1. Fetch authoritative assessment document
    const assessmentDoc = await db.collection('assessments').doc(assessmentId).get();
    if (!assessmentDoc.exists) {
        throw new functions.https.HttpsError('not-found', `Assessment "${assessmentId}" does not exist.`);
    }
    const assessment = assessmentDoc.data() || {};
    if (assessment.status !== 'PUBLISHED') {
        throw new functions.https.HttpsError('failed-precondition', 'Cannot submit answers for an unpublished, draft, or archived assessment.');
    }
    const questions = assessment.questions || [];
    if (questions.length === 0) {
        throw new functions.https.HttpsError('failed-precondition', 'Assessment has no questions configured.');
    }
    // 2. Fetch student name for audit & display
    const studentDoc = await db.collection('students').doc(studentId).get();
    const studentData = studentDoc.exists ? studentDoc.data() || {} : {};
    const studentName = studentData.fullName || studentData.name || context.auth.token.name || 'Candidate';
    // 3. Count prior attempts for this student on this assessment
    const priorAttemptsSnap = await db
        .collection('assessmentResults')
        .where('studentId', '==', studentId)
        .where('assessmentId', '==', assessmentId)
        .get();
    const attemptNumber = priorAttemptsSnap.size + 1;
    // 4. Map user submissions
    const answerMap = new Map();
    for (const item of answers) {
        if (item && typeof item.questionId === 'string') {
            const optIdx = item.selectedAnswer !== undefined ? item.selectedAnswer : item.selectedOptionIndex;
            if (typeof optIdx === 'number' && !Number.isNaN(optIdx)) {
                answerMap.set(item.questionId, optIdx);
            }
        }
    }
    // 5. Deterministic evaluation
    const skillPointsMap = new Map();
    const questionResults = [];
    let totalEarned = 0;
    let totalPossible = 0;
    let correctCount = 0;
    let attemptedCount = 0;
    for (const q of questions) {
        const pts = Math.max(0, Number(q.points) || 1);
        totalPossible += pts;
        const skillName = (q.skillName || 'General').trim();
        if (!skillPointsMap.has(skillName)) {
            skillPointsMap.set(skillName, { skillName, earned: 0, total: 0 });
        }
        skillPointsMap.get(skillName).total += pts;
        const authoritativeAnswer = q.correctAnswer !== undefined ? q.correctAnswer : q.correctOptionIndex;
        const selectedAnswer = answerMap.has(q.id) ? answerMap.get(q.id) : -1;
        const isAttempted = selectedAnswer >= 0 && selectedAnswer < (q.options?.length || 0);
        if (isAttempted) {
            attemptedCount++;
        }
        const isCorrect = isAttempted && selectedAnswer === authoritativeAnswer;
        const earned = isCorrect ? pts : 0;
        if (isCorrect) {
            correctCount++;
            totalEarned += earned;
            skillPointsMap.get(skillName).earned += earned;
        }
        questionResults.push({
            questionId: q.id,
            skillName,
            selectedAnswer,
            isCorrect,
            pointsEarned: earned,
            pointsPossible: pts,
        });
    }
    // Calculate skill scores
    const weightMap = new Map();
    if (Array.isArray(assessment.skills)) {
        for (const sw of assessment.skills) {
            if (sw && sw.skillName && typeof sw.weight === 'number' && sw.weight > 0) {
                weightMap.set(sw.skillName.trim().toLowerCase(), sw.weight);
            }
        }
    }
    const skillScores = Array.from(skillPointsMap.values()).map((data) => {
        const rawScore = data.total > 0 ? (data.earned / data.total) * 100 : 0;
        const score = Number(Math.min(100, Math.max(0, rawScore)).toFixed(2));
        const weight = weightMap.get(data.skillName.toLowerCase());
        return {
            skillName: data.skillName,
            score,
            earnedPoints: data.earned,
            totalPoints: data.total,
            weight,
            skillId: data.skillName.toLowerCase().replace(/\s+/g, '-'),
        };
    });
    // Calculate weighted or unweighted overall score
    let overallScore = 0;
    let totalValidWeight = 0;
    let weightedScoreSum = 0;
    for (const s of skillScores) {
        if (s.weight && s.weight > 0) {
            totalValidWeight += s.weight;
            weightedScoreSum += s.score * s.weight;
        }
    }
    if (totalValidWeight > 0) {
        overallScore = Number((weightedScoreSum / totalValidWeight).toFixed(2));
    }
    else if (totalPossible > 0) {
        overallScore = Number(((totalEarned / totalPossible) * 100).toFixed(2));
    }
    overallScore = Math.min(100, Math.max(0, overallScore));
    const resultId = `res_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const nowIso = new Date().toISOString();
    const authoritativeResult = {
        id: resultId,
        assessmentId,
        assessmentTitle: assessment.title || 'Skill Assessment',
        studentId,
        studentName,
        overallScore,
        totalScore: overallScore, // backwards compatibility
        skillScores,
        questionResults,
        attemptNumber,
        totalQuestions: questions.length,
        attemptedQuestions: attemptedCount,
        correctAnswersCount: correctCount,
        submittedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
        serverAuthoritative: true,
    };
    // Authoritative write to assessmentResults/{resultId}
    // Clients cannot directly write to this collection per security rules!
    await db.collection('assessmentResults').doc(resultId).set(authoritativeResult);
    // Send student notification
    await db.collection('notifications').add({
        userId: studentId,
        title: 'Assessment Graded',
        message: `You completed "${assessment.title}". Score: ${overallScore}% (Attempt #${attemptNumber}).`,
        type: 'ASSESSMENT_RESULT',
        read: false,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    });
    // Audit log
    await db.collection('auditLogs').add({
        action: 'SUBMIT_ASSESSMENT',
        studentId,
        assessmentId,
        resultId,
        overallScore,
        attemptNumber,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true, result: authoritativeResult };
});
/**
 * 11. Institution Analytics Engine (Server-Authoritative)
 * Aggregates cohort intelligence server-side without streaming private student PII to browser.
 * Strictly restricted to users with INSTITUTION role claim.
 */
exports.getInstitutionAnalytics = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const token = context.auth.token || {};
    if (!token.admin) {
        await requireRole(context.auth.uid, 'INSTITUTION');
    }
    const institutionId = data?.institutionId || token.institutionId || '';
    // 1. Fetch Students
    let studentsQuery = db.collection('students');
    if (institutionId) {
        studentsQuery = studentsQuery.where('institutionId', '==', institutionId);
    }
    const studentsSnap = await studentsQuery.get();
    const students = studentsSnap.docs.map((d) => d.data());
    // 2. Fetch Published Opportunities Only (Strictly exclude DRAFT, CLOSED, ARCHIVED)
    const oppsSnap = await db.collection('opportunities').where('status', '==', 'PUBLISHED').get();
    const publishedOpps = oppsSnap.docs.map((d) => d.data());
    // 3. Fetch Applications
    const appsSnap = await db.collection('applications').get();
    const applications = appsSnap.docs.map((d) => d.data());
    // 4. Fetch Certifications
    const certsSnap = await db.collection('certifications').get();
    const certifications = certsSnap.docs.map((d) => d.data());
    // Overview metrics
    const totalStudents = students.length;
    const studentsWithCompletedProfiles = students.filter((s) => (s.profileCompletion || 0) >= 80).length;
    const studentsWithAssessedSkills = students.filter((s) => (s.skills || []).some((sk) => sk.verified || sk.score > 0)).length;
    const totalPublishedOpportunities = publishedOpps.length;
    const internshipOpportunities = publishedOpps.filter((o) => o.type === 'INTERNSHIP').length;
    const totalApplications = applications.length;
    const selectedCandidates = applications.filter((a) => a.status === 'SELECTED').length;
    const verifiedCertifications = certifications.filter((c) => c.status === 'VERIFIED').length;
    const overview = {
        totalStudents,
        studentsWithCompletedProfiles,
        studentsWithAssessedSkills,
        totalPublishedOpportunities,
        internshipOpportunities,
        totalApplications,
        selectedCandidates,
        verifiedCertifications,
    };
    // Skill distribution
    const skillAggregates = new Map();
    students.forEach((student) => {
        const studentHandled = new Set();
        (student.skills || []).forEach((sk) => {
            const norm = (sk.name || '').trim().toLowerCase();
            if (!norm)
                return;
            if (!skillAggregates.has(norm)) {
                skillAggregates.set(norm, {
                    displayName: sk.name.trim(),
                    scores: [],
                    verifiedCount: 0,
                    studentCount: 0,
                });
            }
            const entry = skillAggregates.get(norm);
            if (!studentHandled.has(norm)) {
                studentHandled.add(norm);
                entry.studentCount += 1;
                entry.scores.push(sk.score || 0);
                if (sk.verified)
                    entry.verifiedCount += 1;
            }
        });
    });
    const skills = Array.from(skillAggregates.values()).map((v) => ({
        skill: v.displayName,
        studentCount: v.studentCount,
        averageScore: v.scores.length > 0 ? Math.round(v.scores.reduce((a, b) => a + b, 0) / v.scores.length) : 0,
        verifiedCount: v.verifiedCount,
    })).sort((a, b) => b.studentCount - a.studentCount);
    // Skill gaps from published opportunities
    const reqSkillsMap = new Map();
    publishedOpps.forEach((opp) => {
        (opp.requiredSkills || []).forEach((req) => {
            const norm = (req.name || '').trim().toLowerCase();
            if (!norm)
                return;
            if (!reqSkillsMap.has(norm)) {
                reqSkillsMap.set(norm, {
                    displayName: req.name.trim(),
                    requiredScores: [],
                    oppCount: 0,
                });
            }
            const entry = reqSkillsMap.get(norm);
            entry.requiredScores.push(req.score || 70);
            entry.oppCount += 1;
        });
    });
    const skillGaps = Array.from(reqSkillsMap.entries()).map(([norm, entry]) => {
        const requiredLevel = Math.round(entry.requiredScores.reduce((a, b) => a + b, 0) / entry.requiredScores.length);
        let totalScore = 0;
        let studentsWithGap = 0;
        let totalGap = 0;
        const gapDistribution = { strong: 0, needsImprovement: 0, majorGap: 0 };
        students.forEach((st) => {
            const matchedSkill = (st.skills || []).find((s) => (s.name || '').trim().toLowerCase() === norm);
            const studentScore = matchedSkill?.score || 0;
            const gap = Math.max(requiredLevel - studentScore, 0);
            totalScore += studentScore;
            totalGap += gap;
            if (gap > 0)
                studentsWithGap += 1;
            if (gap <= 0)
                gapDistribution.strong += 1;
            else if (gap <= 15)
                gapDistribution.needsImprovement += 1;
            else
                gapDistribution.majorGap += 1;
        });
        const studentCount = students.length || 1;
        return {
            skillName: entry.displayName,
            requiredLevel,
            averageStudentLevel: Math.round(totalScore / studentCount),
            averageGap: Math.round(totalGap / studentCount),
            studentsWithGap,
            gapDistribution,
            opportunityCount: entry.oppCount,
        };
    }).sort((a, b) => b.opportunityCount - a.opportunityCount);
    // Industry Demand
    const demandMap = new Map();
    const typeCounts = {};
    const modeCounts = {};
    publishedOpps.forEach((opp) => {
        typeCounts[opp.type] = (typeCounts[opp.type] || 0) + 1;
        const mode = opp.workplaceType || 'HYBRID';
        modeCounts[mode] = (modeCounts[mode] || 0) + 1;
        (opp.requiredSkills || []).forEach((req) => {
            const norm = (req.name || '').trim().toLowerCase();
            if (!norm)
                return;
            if (!demandMap.has(norm)) {
                demandMap.set(norm, { displayName: req.name.trim(), count: 0, scores: [] });
            }
            const entry = demandMap.get(norm);
            entry.count += 1;
            entry.scores.push(req.score || 70);
        });
    });
    const industryDemand = {
        skills: Array.from(demandMap.values()).map((v) => ({
            skillName: v.displayName,
            opportunityCount: v.count,
            averageRequiredScore: Math.round(v.scores.reduce((a, b) => a + b, 0) / (v.scores.length || 1)),
        })).sort((a, b) => b.opportunityCount - a.opportunityCount),
        opportunityTypes: Object.entries(typeCounts).map(([type, count]) => ({ type: type, count })),
        workModes: Object.entries(modeCounts).map(([workMode, count]) => ({ workMode: workMode, count })),
    };
    // Supply vs Demand
    const supplyMap = new Map();
    skills.forEach((s) => supplyMap.set(s.skill.toLowerCase(), s.studentCount));
    const allSkillKeys = new Set([...supplyMap.keys(), ...demandMap.keys()]);
    const supplyVsDemand = Array.from(allSkillKeys).map((k) => {
        const supply = supplyMap.get(k) || 0;
        const demand = demandMap.get(k)?.count || 0;
        let status = 'BALANCED';
        if (demand > 0 && supply === 0)
            status = 'UNADDRESSED';
        else if (demand > supply)
            status = 'DEFICIT';
        else if (supply > demand * 2)
            status = 'SURPLUS';
        return {
            skill: demandMap.get(k)?.displayName || k.toUpperCase(),
            studentSupplyCount: supply,
            industryDemandCount: demand,
            status,
        };
    }).sort((a, b) => b.industryDemandCount - a.industryDemandCount);
    // Internships
    const internships = publishedOpps.filter((o) => o.type === 'INTERNSHIP');
    const internshipIds = new Set(internships.map((i) => i.id));
    const internshipApps = applications.filter((a) => internshipIds.has(a.opportunityId) || a.opportunityType === 'INTERNSHIP');
    const appStatusCounts = {
        APPLIED: 0,
        UNDER_REVIEW: 0,
        SHORTLISTED: 0,
        INTERVIEW: 0,
        SELECTED: 0,
        REJECTED: 0,
        WITHDRAWN: 0,
    };
    internshipApps.forEach((a) => {
        if (appStatusCounts[a.status] !== undefined)
            appStatusCounts[a.status] += 1;
    });
    const locCounts = {};
    internships.forEach((i) => {
        const loc = (i.location || 'Remote').trim();
        locCounts[loc] = (locCounts[loc] || 0) + 1;
    });
    const internshipAnalytics = {
        publishedInternships: internships.length,
        totalInternshipApplications: internshipApps.length,
        applicationsByStatus: appStatusCounts,
        internshipsByLocation: Object.entries(locCounts).map(([location, count]) => ({ location, count })),
        internshipsByWorkMode: industryDemand.workModes,
    };
    // Applications pipeline
    const pipeCounts = {
        APPLIED: 0,
        UNDER_REVIEW: 0,
        SHORTLISTED: 0,
        INTERVIEW: 0,
        SELECTED: 0,
        REJECTED: 0,
        WITHDRAWN: 0,
    };
    const appTypes = {};
    applications.forEach((a) => {
        if (pipeCounts[a.status] !== undefined)
            pipeCounts[a.status] += 1;
        const t = a.opportunityType || 'INTERNSHIP';
        appTypes[t] = (appTypes[t] || 0) + 1;
    });
    const applicationsPipeline = {
        totalApplications: applications.length,
        statusDistribution: pipeCounts,
        applicationsByOpportunityType: Object.entries(appTypes).map(([type, count]) => ({ type, count })),
    };
    // Recruitment
    const selectedApps = applications.filter((a) => a.status === 'SELECTED');
    const totalApps = applications.length;
    const selTypes = {};
    selectedApps.forEach((a) => {
        const t = a.opportunityType || 'INTERNSHIP';
        selTypes[t] = (selTypes[t] || 0) + 1;
    });
    const recruitment = {
        selectedCandidates: selectedApps.length,
        totalApplications: totalApps,
        selectionRate: totalApps > 0 ? Number(((selectedApps.length / totalApps) * 100).toFixed(1)) : 0,
        selectionDistributionByOpportunityType: Object.entries(selTypes).map(([type, count]) => ({ type, count })),
    };
    // Certifications
    let verifiedCerts = 0;
    let pendingCerts = 0;
    let rejectedCerts = 0;
    let expiredCerts = 0;
    let selfDeclaredCerts = 0;
    certifications.forEach((c) => {
        if (c.status === 'VERIFIED')
            verifiedCerts += 1;
        else if (c.status === 'PENDING_VERIFICATION')
            pendingCerts += 1;
        else if (c.status === 'REJECTED')
            rejectedCerts += 1;
        else if (c.status === 'EXPIRED')
            expiredCerts += 1;
        else if (c.status === 'SELF_DECLARED')
            selfDeclaredCerts += 1;
    });
    const certificationAnalytics = {
        totalCertifications: certifications.length,
        verifiedCertifications: verifiedCerts,
        pendingVerification: pendingCerts,
        rejected: rejectedCerts,
        expired: expiredCerts,
        selfDeclared: selfDeclaredCerts,
    };
    return {
        success: true,
        data: {
            institutionId,
            institutionName: 'Accredited Institution',
            generatedAt: new Date().toISOString(),
            overview,
            skills,
            skillGaps,
            industryDemand,
            supplyVsDemand,
            internships: internshipAnalytics,
            applications: applicationsPipeline,
            recruitment,
            certifications: certificationAnalytics,
            learningNotice: 'Learning analytics will become available when learning resources and progress tracking are implemented.',
        },
    };
});
// ---------------------------------------------------------------------------
// Phase 21: Secure Real-Time Collaboration & Messaging
// ---------------------------------------------------------------------------
var conversationFunctions_1 = require("./conversationFunctions");
Object.defineProperty(exports, "startConversation", { enumerable: true, get: function () { return conversationFunctions_1.startConversation; } });
Object.defineProperty(exports, "sendMessage", { enumerable: true, get: function () { return conversationFunctions_1.sendMessage; } });
Object.defineProperty(exports, "markConversationRead", { enumerable: true, get: function () { return conversationFunctions_1.markConversationRead; } });
Object.defineProperty(exports, "listConversations", { enumerable: true, get: function () { return conversationFunctions_1.listConversations; } });
Object.defineProperty(exports, "getMessages", { enumerable: true, get: function () { return conversationFunctions_1.getMessages; } });
Object.defineProperty(exports, "reportMessage", { enumerable: true, get: function () { return conversationFunctions_1.reportMessage; } });
var searchFunctions_1 = require("./searchFunctions");
Object.defineProperty(exports, "searchOpportunities", { enumerable: true, get: function () { return searchFunctions_1.searchOpportunities; } });
Object.defineProperty(exports, "searchSkills", { enumerable: true, get: function () { return searchFunctions_1.searchSkills; } });
Object.defineProperty(exports, "searchMentors", { enumerable: true, get: function () { return searchFunctions_1.searchMentors; } });
var directoryProjection_1 = require("./directoryProjection");
Object.defineProperty(exports, "syncInstitutionDirectoryOnWrite", { enumerable: true, get: function () { return directoryProjection_1.syncInstitutionDirectoryOnWrite; } });
Object.defineProperty(exports, "syncIndustryDirectoryOnWrite", { enumerable: true, get: function () { return directoryProjection_1.syncIndustryDirectoryOnWrite; } });
// ---------------------------------------------------------------------------
// Gamification Backend (Restored)
// ---------------------------------------------------------------------------
__exportStar(require("./seasons"), exports);
__exportStar(require("./tournaments"), exports);
//# sourceMappingURL=index.js.map
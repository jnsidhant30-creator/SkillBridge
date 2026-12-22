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
exports.syncStorageAccessGrantOnApplicationWrite = exports.syncIndustryDirectoryOnWrite = exports.syncInstitutionDirectoryOnWrite = exports.searchMentors = exports.searchSkills = exports.searchOpportunities = exports.reportMessage = exports.getMessages = exports.listConversations = exports.markConversationRead = exports.sendMessage = exports.startConversation = exports.getInstitutionAnalytics = exports.submitAssessmentAuthoritative = exports.getPublishedAssessmentsAuthoritative = exports.calculateAuthoritativeOpportunityMatch = exports.updatePlacementStatusAuthoritative = exports.respondToPlacementOfferAuthoritative = exports.createPlacementOfferAuthoritative = exports.updateInterviewAuthoritative = exports.scheduleInterviewAuthoritative = exports.updateApplicationStatusAuthoritative = exports.withdrawApplicationAuthoritative = exports.createApplicationAuthoritative = exports.reviewAffiliationRequestAuthoritative = exports.submitAffiliationRequestAuthoritative = exports.verifyStudentCredential = exports.publishPublicPassport = exports.syncUserRoleClaim = exports.adminExportDatasetAuthoritative = exports.adminApproveOrganizationAccount = exports.adminSetUserAccountStatus = exports.setUserRoleClaim = exports.AUTHORIZED_ADMIN_UID = void 0;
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
    if (!roles.includes(userData.role) ||
        userData.approvalStatus !== 'APPROVED' ||
        userData.status === 'SUSPENDED' ||
        userData.status === 'DEACTIVATED') {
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
function sanitizeHttpUrl(raw) {
    if (typeof raw !== 'string')
        return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 2048)
        return null;
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
            return null;
        if (parsed.username || parsed.password)
            return null;
        return parsed.href;
    }
    catch {
        return null;
    }
}
function isDisallowedAccountStatus(status) {
    const normalized = String(status || 'ACTIVE').toUpperCase();
    return normalized === 'SUSPENDED' || normalized === 'DEACTIVATED' || normalized === 'REJECTED';
}
function validateExternalResumeUrl(raw) {
    if (raw == null || raw === '')
        return undefined;
    const safe = sanitizeHttpUrl(raw);
    if (!safe) {
        throw new functions.https.HttpsError('invalid-argument', 'Enter a valid http or https resume URL.');
    }
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const isStorageHost = host === 'firebasestorage.googleapis.com' ||
        host.endsWith('.firebasestorage.app') ||
        host === 'storage.googleapis.com';
    if (isStorageHost && parsed.searchParams.has('token')) {
        throw new functions.https.HttpsError('invalid-argument', 'Tokenized Cloud Storage resume URLs are not allowed. Submit resumeStoragePath instead.');
    }
    if (isStorageHost) {
        throw new functions.https.HttpsError('invalid-argument', 'Private Cloud Storage files must be referenced via resumeStoragePath, not external resumeUrl.');
    }
    return safe;
}
const ACTIVE_APPLICATION_GRANT_STATUSES = new Set([
    'APPLIED',
    'UNDER_REVIEW',
    'SHORTLISTED',
    'INTERVIEW',
    'SELECTED',
]);
function getTrustedInstitutionId(userData, token, fallbackUid) {
    const candidates = [
        userData?.institutionId,
        userData?.organizationRecordId,
        token?.institutionId,
        fallbackUid,
    ];
    for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate.trim()) {
            return candidate.trim();
        }
    }
    return '';
}
function getTrustedIndustryId(userData, token, fallbackUid) {
    const candidates = [
        userData?.industryId,
        userData?.organizationRecordId,
        token?.industryId,
        fallbackUid,
    ];
    for (const candidate of candidates) {
        if (typeof candidate === 'string' && candidate.trim()) {
            return candidate.trim();
        }
    }
    return '';
}
async function syncApplicationStorageGrant(studentId, industryId) {
    if (!studentId || !industryId)
        return;
    const grantRef = db.collection('storageAccessGrants').doc(`${studentId}_${industryId}`);
    const appsSnap = await db
        .collection('applications')
        .where('studentId', '==', studentId)
        .where('industryId', '==', industryId)
        .get();
    const activeDoc = appsSnap.docs.find((d) => ACTIVE_APPLICATION_GRANT_STATUSES.has(String(d.data()?.status || '').toUpperCase()));
    if (activeDoc) {
        await grantRef.set({
            studentId,
            industryId,
            active: true,
            allowedFileTypes: ['resumes', 'certificates', 'portfolio'],
            applicationId: activeDoc.id,
            updatedAt: new Date().toISOString(),
        }, { merge: true });
    }
    else {
        const existingGrant = await grantRef.get();
        if (existingGrant.exists) {
            await grantRef.delete();
        }
    }
}
async function queryCollectionByStudentIds(collectionName, studentIds) {
    if (studentIds.length === 0)
        return [];
    const results = [];
    const chunkSize = 30;
    for (let i = 0; i < studentIds.length; i += chunkSize) {
        const chunk = studentIds.slice(i, i + chunkSize);
        const snap = await db.collection(collectionName).where('studentId', 'in', chunk).get();
        snap.docs.forEach((docSnap) => results.push(docSnap.data()));
    }
    return results;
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
    const { targetUid, role, organizationRecordId } = data || {};
    const validRoles = ['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN'];
    if (!targetUid || typeof targetUid !== 'string' || !validRoles.includes(role)) {
        throw new functions.https.HttpsError('invalid-argument', 'A valid targetUid and role are required.');
    }
    const targetUserSnap = await db.collection('users').doc(targetUid).get();
    const targetUserData = targetUserSnap.exists ? (targetUserSnap.data() || {}) : {};
    const isSelfAssignment = context.auth.uid === targetUid;
    if (isSelfAssignment && role === 'STUDENT') {
        if (!targetUserSnap.exists) {
            throw new functions.https.HttpsError('failed-precondition', 'Authoritative user record must exist before assigning a role claim.');
        }
        if (targetUserData.role !== 'STUDENT' ||
            targetUserData.approvalStatus !== 'APPROVED' ||
            isDisallowedAccountStatus(targetUserData.status)) {
            throw new functions.https.HttpsError('permission-denied', 'Only active, approved student accounts may synchronize a STUDENT claim.');
        }
        await auth.setCustomUserClaims(targetUid, { role: 'STUDENT' });
        return { success: true, role: 'STUDENT' };
    }
    // Strictly only authorized platform admins can grant elevated claims or set claims on other accounts.
    await requireAdmin(context);
    if (role === 'ADMIN') {
        if (targetUid !== exports.AUTHORIZED_ADMIN_UID) {
            throw new functions.https.HttpsError('permission-denied', 'Only the explicitly authorized UID can be granted platform-admin privileges.');
        }
        await auth.setCustomUserClaims(targetUid, { role: 'ADMIN', admin: true, platformAdmin: true });
    }
    else if (role === 'INSTITUTION' || role === 'INDUSTRY') {
        if (!targetUserSnap.exists ||
            targetUserData.role !== role ||
            targetUserData.approvalStatus !== 'APPROVED' ||
            isDisallowedAccountStatus(targetUserData.status)) {
            throw new functions.https.HttpsError('failed-precondition', 'Organization account must exist with matching role, approved status, and active state before granting organization role claims.');
        }
        const claimsPayload = { role };
        if (role === 'INSTITUTION') {
            claimsPayload.institutionId =
                (typeof organizationRecordId === 'string' && organizationRecordId.trim()) ||
                    getTrustedInstitutionId(targetUserData, {}, targetUid);
        }
        else {
            claimsPayload.industryId =
                (typeof organizationRecordId === 'string' && organizationRecordId.trim()) ||
                    getTrustedIndustryId(targetUserData, {}, targetUid);
        }
        await auth.setCustomUserClaims(targetUid, claimsPayload);
    }
    else {
        if (!targetUserSnap.exists) {
            throw new functions.https.HttpsError('not-found', 'Target user record does not exist.');
        }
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
async function resolveOrganizationProfile(profileCol, cleanUid, requestedOrgId, userData) {
    const userLinkedOrgId = (profileCol === 'institutions' ? userData.institutionId : userData.industryId) ||
        userData.organizationRecordId ||
        '';
    if (requestedOrgId && requestedOrgId !== cleanUid) {
        const requestedRef = db.collection(profileCol).doc(requestedOrgId);
        const requestedSnap = await requestedRef.get();
        if (!requestedSnap.exists) {
            throw new functions.https.HttpsError('not-found', `Organization record "${requestedOrgId}" not found in ${profileCol}.`);
        }
        const existingData = requestedSnap.data() || {};
        const ownerUid = (typeof existingData.userId === 'string' && existingData.userId.trim()) ||
            (typeof existingData.uid === 'string' && existingData.uid.trim()) ||
            '';
        if (ownerUid && ownerUid !== cleanUid) {
            throw new functions.https.HttpsError('permission-denied', 'Organization record belongs to a different user account.');
        }
        if (userLinkedOrgId && userLinkedOrgId !== requestedOrgId && ownerUid !== cleanUid) {
            throw new functions.https.HttpsError('failed-precondition', 'User organization linkage conflicts with requested organizationRecordId.');
        }
        return { profileRef: requestedRef, profileSnap: requestedSnap, resolvedOrgId: requestedRef.id };
    }
    const candidateIds = Array.from(new Set([requestedOrgId, userLinkedOrgId, cleanUid]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean)));
    for (const cid of candidateIds) {
        const ref = db.collection(profileCol).doc(cid);
        const snap = await ref.get();
        if (snap.exists) {
            const existingData = snap.data() || {};
            const ownerUid = (typeof existingData.userId === 'string' && existingData.userId.trim()) ||
                (typeof existingData.uid === 'string' && existingData.uid.trim()) ||
                '';
            if (ownerUid && ownerUid !== cleanUid) {
                throw new functions.https.HttpsError('permission-denied', 'Organization record belongs to a different user account.');
            }
            return { profileRef: ref, profileSnap: snap, resolvedOrgId: ref.id };
        }
    }
    const byOwnerSnap = await db.collection(profileCol).where('userId', '==', cleanUid).limit(1).get();
    if (!byOwnerSnap.empty) {
        const docSnap = byOwnerSnap.docs[0];
        return { profileRef: docSnap.ref, profileSnap: docSnap, resolvedOrgId: docSnap.id };
    }
    const fallbackId = requestedOrgId || userLinkedOrgId || cleanUid;
    return {
        profileRef: db.collection(profileCol).doc(fallbackId),
        profileSnap: null,
        resolvedOrgId: fallbackId,
    };
}
exports.adminSetUserAccountStatus = functions.https.onCall(async (data, context) => {
    await requireAdmin(context);
    const { targetUid, status, reason, organizationType, organizationRecordId } = data || {};
    if (!targetUid || typeof targetUid !== 'string' || !['ACTIVE', 'SUSPENDED', 'DEACTIVATED'].includes(status)) {
        throw new functions.https.HttpsError('invalid-argument', 'Valid targetUid and status (ACTIVE/SUSPENDED/DEACTIVATED) are required.');
    }
    const cleanUid = targetUid.trim();
    if (cleanUid === context.auth.uid && status !== 'ACTIVE') {
        throw new functions.https.HttpsError('failed-precondition', 'Self-suspension of administrator accounts is disallowed.');
    }
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 1000) : null;
    if (status === 'SUSPENDED' && !cleanReason) {
        throw new functions.https.HttpsError('invalid-argument', 'A suspension reason is required.');
    }
    const userRef = db.collection('users').doc(cleanUid);
    const userDoc = await userRef.get();
    const orgColFromInput = organizationType === 'INSTITUTION'
        ? 'institutions'
        : organizationType === 'INDUSTRY'
            ? 'industries'
            : null;
    const userData = userDoc.exists ? (userDoc.data() || {}) : {};
    const previousStatus = userData.status || 'UNKNOWN';
    const effectiveOrgCol = orgColFromInput ||
        (userData.role === 'INSTITUTION'
            ? 'institutions'
            : userData.role === 'INDUSTRY'
                ? 'industries'
                : null);
    const requestedOrgId = typeof organizationRecordId === 'string' ? organizationRecordId.trim() : '';
    const resolvedProfile = effectiveOrgCol
        ? await resolveOrganizationProfile(effectiveOrgCol, cleanUid, requestedOrgId, userData)
        : null;
    if (!userDoc.exists && (!resolvedProfile || !resolvedProfile.profileSnap?.exists)) {
        throw new functions.https.HttpsError('not-found', 'Target user or organization record does not exist.');
    }
    let authSynced = false;
    let authWarning = null;
    const shouldDisableAuth = status === 'SUSPENDED' || status === 'DEACTIVATED';
    if (userDoc.exists) {
        await userRef.update({
            status,
            approvalStatus: status === 'ACTIVE' ? 'APPROVED' : status,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
            statusChangeReason: cleanReason,
        });
    }
    else {
        authWarning = 'USER_RECORD_MISSING';
    }
    if (resolvedProfile && resolvedProfile.profileSnap?.exists) {
        await resolvedProfile.profileRef.set({
            status,
            approvalStatus: status === 'ACTIVE' ? 'APPROVED' : status,
            verificationStatus: status === 'ACTIVE' ? 'VERIFIED' : status,
            verified: status === 'ACTIVE',
            isSuspended: status === 'SUSPENDED',
            suspensionReason: status === 'SUSPENDED' ? cleanReason : null,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        }, { merge: true });
    }
    // Sync Firebase Auth disabled state & revoke active refresh tokens when restricting access
    if (userDoc.exists) {
        try {
            await auth.updateUser(cleanUid, { disabled: shouldDisableAuth });
            if (shouldDisableAuth) {
                await auth.revokeRefreshTokens(cleanUid);
            }
            authSynced = true;
        }
        catch (authErr) {
            authWarning = authErr?.code || authErr?.message || 'AUTH_SYNC_FAILED';
            console.warn('[Admin] Failed to sync auth state for user:', cleanUid, authWarning);
        }
    }
    await db.collection('auditLogs').add({
        action: 'USER_STATUS_CHANGE',
        targetUid: cleanUid,
        targetId: resolvedProfile?.resolvedOrgId || cleanUid,
        targetType: organizationType || userData.role || 'USER',
        organizationRecordId: resolvedProfile?.resolvedOrgId || null,
        previousStatus,
        newStatus: status,
        reason: cleanReason,
        authSynced,
        authWarning,
        performedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return {
        success: true,
        status,
        authSynced,
        organizationRecordId: resolvedProfile?.resolvedOrgId || null,
        ...(authWarning ? { warning: authWarning } : {}),
    };
});
/**
 * 1.2 Admin Approve Organization Account (Institution or Industry)
 */
exports.adminApproveOrganizationAccount = functions.https.onCall(async (data, context) => {
    await requireAdmin(context);
    const { targetUid, role, organizationRecordId, decision, reason } = data || {};
    if (!targetUid || typeof targetUid !== 'string' || !['INSTITUTION', 'INDUSTRY'].includes(role) || !['APPROVED', 'REJECTED'].includes(decision)) {
        throw new functions.https.HttpsError('invalid-argument', 'Invalid parameters for organization approval.');
    }
    const cleanUid = targetUid.trim();
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 1000) : null;
    if (decision === 'REJECTED' && (!cleanReason || cleanReason.length < 5)) {
        throw new functions.https.HttpsError('invalid-argument', 'A specific rejection reason is required (minimum 5 characters).');
    }
    const profileCol = role === 'INSTITUTION' ? 'institutions' : 'industries';
    const userRef = db.collection('users').doc(cleanUid);
    const userSnap = await userRef.get();
    const userData = userSnap.exists ? (userSnap.data() || {}) : {};
    if (userSnap.exists && userData.role && userData.role !== role) {
        throw new functions.https.HttpsError('failed-precondition', `User role mismatch: expected ${role} but found ${userData.role}.`);
    }
    const requestedOrgId = typeof organizationRecordId === 'string' ? organizationRecordId.trim() : '';
    const { profileRef, profileSnap, resolvedOrgId } = await resolveOrganizationProfile(profileCol, cleanUid, requestedOrgId, userData);
    if (!userSnap.exists && !profileSnap?.exists) {
        throw new functions.https.HttpsError('not-found', 'Organization record or user account not found.');
    }
    const previousStatus = userData.approvalStatus || profileSnap?.data()?.approvalStatus || 'PENDING';
    if (userSnap.exists) {
        await userRef.update({
            approvalStatus: decision,
            status: decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED',
            organizationRecordId: decision === 'APPROVED' ? resolvedOrgId : userData.organizationRecordId || null,
            ...(decision === 'APPROVED' && role === 'INSTITUTION' ? { institutionId: resolvedOrgId } : {}),
            ...(decision === 'APPROVED' && role === 'INDUSTRY' ? { industryId: resolvedOrgId } : {}),
            reviewedBy: context.auth.uid,
            reviewedAt: firestore_1.FieldValue.serverTimestamp(),
            rejectionReason: decision === 'REJECTED' ? cleanReason : null,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
    }
    await profileRef.set({
        userId: cleanUid,
        status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        approvalStatus: decision,
        verificationStatus: decision === 'APPROVED' ? 'VERIFIED' : 'REJECTED',
        verified: decision === 'APPROVED',
        reviewedBy: context.auth.uid,
        reviewedAt: firestore_1.FieldValue.serverTimestamp(),
        rejectionReason: decision === 'REJECTED' ? cleanReason : null,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    let claimsSynced = false;
    let claimsWarning = null;
    if (userSnap.exists) {
        try {
            if (decision === 'APPROVED') {
                const claimsPayload = { role };
                if (role === 'INSTITUTION')
                    claimsPayload.institutionId = resolvedOrgId;
                if (role === 'INDUSTRY')
                    claimsPayload.industryId = resolvedOrgId;
                await auth.setCustomUserClaims(cleanUid, claimsPayload);
            }
            else {
                await auth.setCustomUserClaims(cleanUid, {});
                await auth.revokeRefreshTokens(cleanUid);
            }
            claimsSynced = true;
        }
        catch (claimErr) {
            claimsWarning = claimErr?.code || claimErr?.message || 'CLAIMS_SYNC_FAILED';
            console.warn('[Admin] Failed to sync org custom claims:', cleanUid, claimsWarning);
        }
    }
    else {
        claimsWarning = 'USER_RECORD_MISSING';
    }
    await db.collection('auditLogs').add({
        action: `ORG_${decision}`,
        targetUid: cleanUid,
        targetId: resolvedOrgId,
        targetType: role,
        role,
        previousStatus,
        newStatus: decision,
        organizationRecordId: resolvedOrgId,
        profileDocId: profileRef.id,
        reason: cleanReason,
        claimsSynced,
        claimsWarning,
        performedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return {
        success: true,
        decision,
        organizationRecordId: resolvedOrgId,
        profileDocId: profileRef.id,
        claimsSynced,
        ...(claimsWarning ? { warning: claimsWarning } : {}),
    };
});
/**
 * 1.3 Server-Authoritative Admin Bulk Dataset Export
 * Enforces Platform Admin verification, capped query sizes, allowlisted non-secret fields,
 * and immutable audit logging on every export.
 */
exports.adminExportDatasetAuthoritative = functions.https.onCall(async (data, context) => {
    await requireAdmin(context);
    const allowedTypes = ['institutions', 'industries', 'students', 'opportunities', 'audit_logs'];
    const datasetType = String(data?.type || '').trim();
    if (!allowedTypes.includes(datasetType)) {
        throw new functions.https.HttpsError('invalid-argument', `Export type must be one of: ${allowedTypes.join(', ')}.`);
    }
    const maxRows = Math.min(Math.max(Number(data?.limit) || 250, 1), 500);
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    let headers = [];
    let rows = [];
    if (datasetType === 'institutions') {
        const snap = await db.collection('institutions').limit(maxRows).get();
        headers = ['ID', 'Name', 'Type', 'Location', 'Approval Status', 'Verified', 'Created At'];
        rows = snap.docs.map((d) => {
            const r = d.data() || {};
            return [
                escapeCsv(d.id),
                escapeCsv(r.name || ''),
                escapeCsv(r.type || r.category || ''),
                escapeCsv(r.location || r.city || ''),
                escapeCsv(r.approvalStatus || ''),
                escapeCsv(Boolean(r.verified)),
                escapeCsv(r.createdAt || ''),
            ];
        });
    }
    else if (datasetType === 'industries') {
        const snap = await db.collection('industries').limit(maxRows).get();
        headers = ['ID', 'Company Name', 'Sector', 'Location', 'Approval Status', 'Verified', 'Created At'];
        rows = snap.docs.map((d) => {
            const r = d.data() || {};
            return [
                escapeCsv(d.id),
                escapeCsv(r.companyName || r.name || ''),
                escapeCsv(r.industry || r.sector || ''),
                escapeCsv(r.location || ''),
                escapeCsv(r.approvalStatus || ''),
                escapeCsv(Boolean(r.verified)),
                escapeCsv(r.createdAt || ''),
            ];
        });
    }
    else if (datasetType === 'students') {
        const snap = await db.collection('students').limit(maxRows).get();
        headers = ['UID', 'Full Name', 'Department', 'Degree', 'Institution ID', 'Readiness Score', 'Interests Count', 'Created At'];
        rows = snap.docs.map((d) => {
            const r = d.data() || {};
            return [
                escapeCsv(d.id),
                escapeCsv(r.fullName || ''),
                escapeCsv(r.department || ''),
                escapeCsv(r.degree || ''),
                escapeCsv(r.institutionId || ''),
                escapeCsv(Number(r.readinessScore || 0)),
                escapeCsv(Array.isArray(r.interests) ? r.interests.length : 0),
                escapeCsv(r.createdAt || ''),
            ];
        });
    }
    else if (datasetType === 'opportunities') {
        const snap = await db.collection('opportunities').limit(maxRows).get();
        headers = ['ID', 'Title', 'Company', 'Type', 'Location', 'Status', 'Applied Count', 'Created At'];
        rows = snap.docs.map((d) => {
            const r = d.data() || {};
            return [
                escapeCsv(d.id),
                escapeCsv(r.title || ''),
                escapeCsv(r.companyName || ''),
                escapeCsv(r.type || ''),
                escapeCsv(r.location || ''),
                escapeCsv(r.status || ''),
                escapeCsv(Number(r.appliedCount || 0)),
                escapeCsv(r.createdAt || ''),
            ];
        });
    }
    else {
        const snap = await db.collection('auditLogs').orderBy('timestamp', 'desc').limit(maxRows).get();
        headers = ['ID', 'Action', 'Performed By', 'Target ID', 'Target Type', 'Previous Status', 'New Status', 'Reason', 'Timestamp'];
        rows = snap.docs.map((d) => {
            const r = d.data() || {};
            return [
                escapeCsv(d.id),
                escapeCsv(r.action || ''),
                escapeCsv(r.performedBy || ''),
                escapeCsv(r.targetId || ''),
                escapeCsv(r.targetType || ''),
                escapeCsv(r.previousStatus || ''),
                escapeCsv(r.newStatus || ''),
                escapeCsv(r.reason || ''),
                escapeCsv(r.timestamp?.toDate ? r.timestamp.toDate().toISOString() : r.timestamp || ''),
            ];
        });
    }
    await db.collection('auditLogs').add({
        action: 'ADMIN_BULK_EXPORT',
        datasetType,
        recordCount: rows.length,
        limitApplied: maxRows,
        performedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    return {
        success: true,
        type: datasetType,
        limitApplied: maxRows,
        count: rows.length,
        csv,
    };
});
/**
 * 1.5 Trusted Role Synchronization (Recovery)
 * Synchronizes the user's custom claim based on their authoritative Firestore profile.
 * Requires approved, non-suspended organization status before granting org claims.
 */
exports.syncUserRoleClaim = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const uid = context.auth.uid;
    const userSnap = await db.collection('users').doc(uid).get();
    if (userSnap.exists) {
        const userData = userSnap.data() || {};
        if (isDisallowedAccountStatus(userData.status)) {
            throw new functions.https.HttpsError('permission-denied', 'Account is suspended, deactivated, or rejected.');
        }
        if (userData.role === 'ADMIN') {
            if (uid !== exports.AUTHORIZED_ADMIN_UID || userData.approvalStatus !== 'APPROVED') {
                throw new functions.https.HttpsError('permission-denied', 'Admin account is not authorized.');
            }
            await auth.setCustomUserClaims(uid, { role: 'ADMIN', admin: true, platformAdmin: true });
            return { success: true, role: 'ADMIN' };
        }
        if (userData.role === 'INSTITUTION' || userData.role === 'INDUSTRY') {
            if (userData.approvalStatus !== 'APPROVED') {
                throw new functions.https.HttpsError('failed-precondition', 'Organization account must be approved before claims can be synchronized.');
            }
            const orgCol = userData.role === 'INSTITUTION' ? 'institutions' : 'industries';
            const trustedOrgId = userData.role === 'INSTITUTION'
                ? getTrustedInstitutionId(userData, {}, uid)
                : getTrustedIndustryId(userData, {}, uid);
            const resolvedOrg = await resolveOrganizationProfile(orgCol, uid, trustedOrgId, userData);
            const orgDoc = resolvedOrg.profileSnap;
            if (!orgDoc || !orgDoc.exists) {
                throw new functions.https.HttpsError('not-found', 'Organization profile not found.');
            }
            const orgData = orgDoc.data() || {};
            if (isDisallowedAccountStatus(orgData.status)) {
                throw new functions.https.HttpsError('permission-denied', 'Organization profile is not active.');
            }
            if (userData.role === 'INSTITUTION') {
                const institutionId = resolvedOrg.resolvedOrgId;
                await auth.setCustomUserClaims(uid, { role: 'INSTITUTION', institutionId });
                return { success: true, role: 'INSTITUTION', institutionId };
            }
            const industryId = resolvedOrg.resolvedOrgId;
            await auth.setCustomUserClaims(uid, { role: 'INDUSTRY', industryId });
            return { success: true, role: 'INDUSTRY', industryId };
        }
        if (userData.role === 'STUDENT') {
            if (userData.approvalStatus !== 'APPROVED') {
                throw new functions.https.HttpsError('failed-precondition', 'Student account is not active.');
            }
            const studentDoc = await db.collection('students').doc(uid).get();
            if (!studentDoc.exists) {
                throw new functions.https.HttpsError('not-found', 'Student profile not found.');
            }
            await auth.setCustomUserClaims(uid, { role: 'STUDENT' });
            return { success: true, role: 'STUDENT' };
        }
    }
    // Strictly refuse to mint role claims when no authoritative users/{uid} document exists
    throw new functions.https.HttpsError('not-found', 'Authoritative user record not found.');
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
    // Fetch all student certifications to ensure revoked/rejected IDs never leak via stale student profile arrays
    const allCertsSnap = await db
        .collection('certifications')
        .where('studentId', '==', studentUid)
        .get();
    const certStatusById = new Map();
    const combinedCerts = [];
    allCertsSnap.docs.forEach((d) => {
        const c = d.data() || {};
        const cid = String(c.id || d.id);
        const st = String(c.status || 'SELF_DECLARED');
        certStatusById.set(cid, st);
        if (st === 'VERIFIED') {
            combinedCerts.push({ ...c, id: cid });
        }
    });
    if (Array.isArray(raw.certifications)) {
        for (const sc of raw.certifications) {
            const scId = String(sc?.id || '');
            const authoritativeStatus = scId ? certStatusById.get(scId) : undefined;
            if (sc?.status === 'VERIFIED' &&
                (!authoritativeStatus || authoritativeStatus === 'VERIFIED') &&
                !combinedCerts.some((c) => c.id === scId)) {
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
    let projects = projectsSnap.docs.map((d) => {
        const p = d.data() || {};
        return {
            ...p,
            githubUrl: sanitizeHttpUrl(p.githubUrl),
            liveUrl: sanitizeHttpUrl(p.liveUrl),
        };
    });
    if (projects.length === 0 && Array.isArray(raw.projects)) {
        projects = raw.projects.map((p, idx) => ({
            id: `proj-std-${studentUid}-${idx}`,
            studentId: studentUid,
            title: p.title,
            description: p.description,
            technologies: p.technologies || [],
            githubUrl: sanitizeHttpUrl(p.githubUrl),
            liveUrl: sanitizeHttpUrl(p.liveUrl),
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
            credentialUrl: sanitizeHttpUrl(c.credentialUrl),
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
    const callerUser = await requireRole(context.auth.uid, 'INSTITUTION');
    const callerInstitutionId = getTrustedInstitutionId(callerUser, context.auth.token || {}, context.auth.uid);
    const { studentUid, certificationId, skillId, verificationNotes, decision } = data || {};
    const normalizedDecision = typeof decision === 'string' && decision.trim()
        ? decision.trim().toUpperCase()
        : 'VERIFIED';
    if (!['VERIFIED', 'REJECTED', 'REVOKED'].includes(normalizedDecision)) {
        throw new functions.https.HttpsError('invalid-argument', 'decision must be VERIFIED, REJECTED, or REVOKED.');
    }
    if (!studentUid || typeof studentUid !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'studentUid is required.');
    }
    if (!certificationId && !skillId) {
        throw new functions.https.HttpsError('invalid-argument', 'Either certificationId or skillId must be supplied.');
    }
    const studentRef = db.collection('students').doc(studentUid);
    const studentSnap = await studentRef.get();
    if (!studentSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Student not found.');
    }
    const studentData = studentSnap.data() || {};
    const studentInstitutionId = typeof studentData.institutionId === 'string' ? studentData.institutionId.trim() : '';
    if (!callerInstitutionId ||
        !studentInstitutionId ||
        studentInstitutionId !== callerInstitutionId ||
        studentData.institutionAffiliationStatus !== 'VERIFIED') {
        throw new functions.https.HttpsError('permission-denied', 'Access denied: Student does not have a verified affiliation with your institution.');
    }
    const cleanNotes = typeof verificationNotes === 'string' && verificationNotes.trim()
        ? verificationNotes.trim().slice(0, 1000)
        : normalizedDecision === 'VERIFIED'
            ? 'Verified by Institution Coordinator'
            : `Credential marked ${normalizedDecision} by Institution Coordinator`;
    const isVerifying = normalizedDecision === 'VERIFIED';
    const nowIso = new Date().toISOString();
    let updatedCertRecord = null;
    if (certificationId) {
        if (typeof certificationId !== 'string' || !certificationId.trim()) {
            throw new functions.https.HttpsError('invalid-argument', 'Invalid certificationId.');
        }
        const cleanCertId = certificationId.trim();
        const certRef = db.collection('certifications').doc(cleanCertId);
        const certSnap = await certRef.get();
        if (!certSnap.exists) {
            throw new functions.https.HttpsError('not-found', 'Certification not found.');
        }
        const certData = certSnap.data() || {};
        if (certData.studentId !== studentUid) {
            throw new functions.https.HttpsError('permission-denied', 'Certification does not belong to the specified student.');
        }
        await certRef.update({
            status: normalizedDecision,
            verified: isVerifying,
            verifiedByInstitutionId: callerInstitutionId,
            verifiedByUid: context.auth.uid,
            verifiedBy: context.auth.uid,
            verifiedAt: isVerifying ? firestore_1.FieldValue.serverTimestamp() : certData.verifiedAt || null,
            revokedAt: isVerifying ? null : firestore_1.FieldValue.serverTimestamp(),
            revokedBy: isVerifying ? null : context.auth.uid,
            verificationNotes: cleanNotes,
            updatedAt: nowIso,
        });
        updatedCertRecord = {
            ...certData,
            id: cleanCertId,
            status: normalizedDecision,
            verified: isVerifying,
            verifiedByInstitutionId: callerInstitutionId,
            verifiedByUid: context.auth.uid,
            verificationNotes: cleanNotes,
            updatedAt: nowIso,
        };
        // Keep publicPassports projection consistent immediately if published
        const passportRef = db.collection('publicPassports').doc(studentUid);
        const passportSnap = await passportRef.get();
        if (passportSnap.exists) {
            const existingPassCerts = Array.isArray(passportSnap.data()?.verifiedCertifications)
                ? [...passportSnap.data().verifiedCertifications]
                : [];
            const filteredPassCerts = existingPassCerts.filter((c) => c.id !== cleanCertId);
            if (isVerifying) {
                filteredPassCerts.push({
                    id: cleanCertId,
                    name: certData.name,
                    issuingOrganization: certData.issuingOrganization || certData.issuer || 'Accredited Issuer',
                    credentialId: certData.credentialId || null,
                    issueDate: certData.issueDate || null,
                    expiryDate: certData.expiryDate || null,
                    credentialUrl: sanitizeHttpUrl(certData.credentialUrl),
                    verifiedAt: nowIso,
                    status: 'VERIFIED',
                });
            }
            await passportRef.update({
                verifiedCertifications: filteredPassCerts,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
    }
    if (skillId && Array.isArray(studentData.skills)) {
        const updatedSkills = studentData.skills.map((s) => {
            if (s.id === skillId || s.name === skillId) {
                return {
                    ...s,
                    verified: isVerifying,
                    verifiedBy: isVerifying ? callerInstitutionId : null,
                    verifiedAt: isVerifying ? nowIso : null,
                    revokedAt: isVerifying ? null : nowIso,
                };
            }
            return s;
        });
        const existingEvidence = Array.isArray(studentData.verifiedSkillEvidence)
            ? [...studentData.verifiedSkillEvidence]
            : [];
        const matchedSkill = updatedSkills.find((s) => s.id === skillId || s.name === skillId);
        let nextEvidence = existingEvidence;
        if (matchedSkill) {
            if (isVerifying) {
                const idx = existingEvidence.findIndex((e) => String(e.name || '').toLowerCase() === String(matchedSkill.name || '').toLowerCase());
                const evidenceEntry = {
                    name: matchedSkill.name,
                    score: Number(matchedSkill.score) || 0,
                    verified: true,
                    institutionId: callerInstitutionId,
                    verifiedByUid: context.auth.uid,
                    verifiedAt: nowIso,
                };
                if (idx >= 0)
                    nextEvidence[idx] = evidenceEntry;
                else
                    nextEvidence.push(evidenceEntry);
            }
            else {
                nextEvidence = existingEvidence.filter((e) => String(e.name || '').toLowerCase() !== String(matchedSkill.name || '').toLowerCase());
            }
        }
        await studentRef.update({
            skills: updatedSkills,
            verifiedSkillEvidence: nextEvidence,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
    }
    // Audit trail + student notification (non-blocking for notification)
    const auditAction = normalizedDecision === 'VERIFIED'
        ? 'VERIFY_STUDENT_CREDENTIAL'
        : normalizedDecision === 'REJECTED'
            ? 'REJECT_STUDENT_CREDENTIAL'
            : 'REVOKE_STUDENT_CREDENTIAL';
    await db.collection('auditLogs').add({
        action: auditAction,
        decision: normalizedDecision,
        studentUid,
        institutionId: callerInstitutionId,
        certificationId: certificationId || null,
        skillId: skillId || null,
        verificationNotes: cleanNotes,
        verifiedBy: context.auth.uid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    try {
        await db.collection('notifications').add({
            userId: studentUid,
            recipientId: studentUid,
            title: `Credential ${normalizedDecision === 'VERIFIED' ? 'Verified' : normalizedDecision === 'REJECTED' ? 'Rejected' : 'Revoked'}`,
            message: updatedCertRecord
                ? `Your certificate "${updatedCertRecord.name}" was marked as ${normalizedDecision}.`
                : `A skill verification status was updated to ${normalizedDecision}.`,
            type: 'SYSTEM',
            entityType: 'SYSTEM',
            entityId: certificationId || skillId || studentUid,
            isRead: false,
            read: false,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
    }
    catch (notifErr) {
        console.warn('[verifyStudentCredential] Notification notice:', notifErr);
    }
    return { success: true, decision: normalizedDecision, certification: updatedCertRecord };
});
/**
 * 3b. Authoritative Student-Institution Affiliation Request
 * Students request formal institutional affiliation verification without gaining
 * premature institutional privileges or writing authoritative institutionId links.
 */
exports.submitAffiliationRequestAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'STUDENT');
    const studentUid = context.auth.uid;
    const rawInstitutionId = typeof data?.institutionId === 'string' ? data.institutionId.trim() : '';
    if (!rawInstitutionId || rawInstitutionId.length > 128) {
        throw new functions.https.HttpsError('invalid-argument', 'A valid institutionId is required.');
    }
    const [instSnap, dirSnap, studentSnap] = await Promise.all([
        db.collection('institutions').doc(rawInstitutionId).get(),
        db.collection('institutionDirectory').doc(rawInstitutionId).get(),
        db.collection('students').doc(studentUid).get(),
    ]);
    if (!studentSnap.exists) {
        throw new functions.https.HttpsError('failed-precondition', 'Complete your student profile before requesting verification.');
    }
    if (!instSnap.exists && !dirSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Selected institution was not found in the platform directory.');
    }
    const instData = instSnap.exists ? (instSnap.data() || {}) : {};
    const dirData = dirSnap.exists ? (dirSnap.data() || {}) : {};
    const instStatus = String(instData.status || '').toUpperCase();
    if (['SUSPENDED', 'REJECTED', 'DEACTIVATED'].includes(instStatus)) {
        throw new functions.https.HttpsError('failed-precondition', 'This institution is not currently eligible for affiliation requests.');
    }
    const studentData = studentSnap.data() || {};
    const institutionName = (typeof instData.name === 'string' && instData.name.trim()) ||
        (typeof dirData.name === 'string' && dirData.name.trim()) ||
        (typeof data?.institutionName === 'string' && data.institutionName.trim()) ||
        rawInstitutionId;
    const currentStatus = String(studentData.institutionAffiliationStatus || '').toUpperCase();
    if (currentStatus === 'VERIFIED' && studentData.institutionId === rawInstitutionId) {
        return {
            success: true,
            requestId: `${studentUid}_${rawInstitutionId}`,
            status: 'VERIFIED',
            alreadyVerified: true,
        };
    }
    const requestId = `${studentUid}_${rawInstitutionId}`;
    const nowIso = new Date().toISOString();
    const registrationNumber = typeof data?.registrationNumber === 'string' && data.registrationNumber.trim()
        ? data.registrationNumber.trim().slice(0, 64)
        : String(studentData.registrationNumber || '').trim();
    const department = typeof data?.department === 'string' && data.department.trim()
        ? data.department.trim().slice(0, 128)
        : String(studentData.department || '').trim();
    const notes = typeof data?.notes === 'string' && data.notes.trim()
        ? data.notes.trim().slice(0, 500)
        : '';
    const batch = db.batch();
    batch.set(db.collection('affiliationRequests').doc(requestId), {
        id: requestId,
        studentId: studentUid,
        studentName: String(studentData.name || 'Student'),
        studentEmail: String(studentData.email || ''),
        registrationNumber,
        department,
        institutionId: rawInstitutionId,
        institutionName,
        notes,
        status: 'PENDING',
        submittedAt: nowIso,
        updatedAt: nowIso,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    const studentUpdate = {
        declaredInstitutionId: rawInstitutionId,
        declaredInstitutionName: institutionName,
        institutionAffiliationStatus: 'PENDING_VERIFICATION',
        updatedAt: nowIso,
    };
    if (currentStatus !== 'VERIFIED') {
        studentUpdate.institutionId = '';
    }
    batch.set(db.collection('students').doc(studentUid), studentUpdate, { merge: true });
    batch.set(db.collection('auditLogs').doc(), {
        action: 'SUBMIT_AFFILIATION_REQUEST',
        studentUid,
        institutionId: rawInstitutionId,
        institutionName,
        requestId,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    await batch.commit();
    const notifyUid = typeof instData.userId === 'string' && instData.userId.trim()
        ? instData.userId.trim()
        : rawInstitutionId;
    try {
        await db.collection('notifications').add({
            userId: notifyUid,
            recipientId: notifyUid,
            title: 'New Affiliation Verification Request',
            message: `${String(studentData.name || 'A student')} requested verification for ${institutionName}.`,
            type: 'SYSTEM',
            entityType: 'SYSTEM',
            entityId: requestId,
            isRead: false,
            read: false,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
    }
    catch (notifErr) {
        console.warn('[submitAffiliationRequestAuthoritative] Notification notice:', notifErr);
    }
    return {
        success: true,
        requestId,
        status: 'PENDING',
        institutionAffiliationStatus: 'PENDING_VERIFICATION',
    };
});
/**
 * 3c. Authoritative Affiliation Verification / Rejection / Revocation
 * Only an approved Institution Coordinator for the matching institution (or Platform Admin)
 * may verify, reject, or revoke a student's institutional affiliation.
 */
exports.reviewAffiliationRequestAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const isAdmin = await checkIsAdmin(context);
    let callerInstitutionId = '';
    if (!isAdmin) {
        const callerUser = await requireRole(context.auth.uid, 'INSTITUTION');
        const staffRole = String(callerUser?.staffRole || '').toUpperCase();
        if (['VIEWER', 'READ_ONLY', 'MENTOR'].includes(staffRole)) {
            throw new functions.https.HttpsError('permission-denied', 'Insufficient institutional staff permissions.');
        }
        callerInstitutionId = getTrustedInstitutionId(callerUser, context.auth.token || {}, context.auth.uid);
        if (!callerInstitutionId) {
            throw new functions.https.HttpsError('failed-precondition', 'Caller does not have an assigned institution.');
        }
    }
    const studentUid = typeof data?.studentUid === 'string' ? data.studentUid.trim() : '';
    const requestedInstId = typeof data?.institutionId === 'string' ? data.institutionId.trim() : '';
    const targetInstitutionId = isAdmin ? requestedInstId : (requestedInstId || callerInstitutionId);
    const rawDecision = typeof data?.decision === 'string' ? data.decision.trim().toUpperCase() : '';
    if (!studentUid) {
        throw new functions.https.HttpsError('invalid-argument', 'studentUid is required.');
    }
    if (!targetInstitutionId) {
        throw new functions.https.HttpsError('invalid-argument', 'institutionId is required.');
    }
    if (!isAdmin && targetInstitutionId !== callerInstitutionId) {
        throw new functions.https.HttpsError('permission-denied', 'Cross-institution affiliation review is forbidden.');
    }
    if (!['VERIFIED', 'REJECTED', 'REVOKED'].includes(rawDecision)) {
        throw new functions.https.HttpsError('invalid-argument', 'decision must be VERIFIED, REJECTED, or REVOKED.');
    }
    const studentRef = db.collection('students').doc(studentUid);
    const requestId = `${studentUid}_${targetInstitutionId}`;
    const reqRef = db.collection('affiliationRequests').doc(requestId);
    const [studentSnap, reqSnap, instSnap, dirSnap] = await Promise.all([
        studentRef.get(),
        reqRef.get(),
        db.collection('institutions').doc(targetInstitutionId).get(),
        db.collection('institutionDirectory').doc(targetInstitutionId).get(),
    ]);
    if (!studentSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Student record not found.');
    }
    const studentData = studentSnap.data() || {};
    const reqData = reqSnap.exists ? (reqSnap.data() || {}) : {};
    const instData = instSnap.exists ? (instSnap.data() || {}) : {};
    const dirData = dirSnap.exists ? (dirSnap.data() || {}) : {};
    const institutionName = (typeof instData.name === 'string' && instData.name.trim()) ||
        (typeof dirData.name === 'string' && dirData.name.trim()) ||
        (typeof reqData.institutionName === 'string' && reqData.institutionName.trim()) ||
        (typeof studentData.declaredInstitutionName === 'string' && studentData.declaredInstitutionName.trim()) ||
        targetInstitutionId;
    const reviewNotes = typeof data?.reviewNotes === 'string' && data.reviewNotes.trim()
        ? data.reviewNotes.trim().slice(0, 500)
        : `Affiliation marked ${rawDecision}`;
    const nowIso = new Date().toISOString();
    const batch = db.batch();
    batch.set(reqRef, {
        id: requestId,
        studentId: studentUid,
        studentName: String(studentData.name || reqData.studentName || 'Student'),
        studentEmail: String(studentData.email || reqData.studentEmail || ''),
        institutionId: targetInstitutionId,
        institutionName,
        status: rawDecision,
        reviewNotes,
        reviewedBy: context.auth.uid,
        reviewedAt: firestore_1.FieldValue.serverTimestamp(),
        updatedAt: nowIso,
        createdAt: reqData.createdAt || firestore_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    if (rawDecision === 'VERIFIED') {
        batch.set(studentRef, {
            institutionId: targetInstitutionId,
            institutionName,
            declaredInstitutionId: targetInstitutionId,
            declaredInstitutionName: institutionName,
            institutionAffiliationStatus: 'VERIFIED',
            institutionVerifiedAt: nowIso,
            institutionVerifiedBy: context.auth.uid,
            updatedAt: nowIso,
        }, { merge: true });
    }
    else {
        const revokeUpdate = {
            institutionAffiliationStatus: rawDecision,
            institutionVerifiedAt: null,
            institutionVerifiedBy: context.auth.uid,
            updatedAt: nowIso,
        };
        if (studentData.institutionId === targetInstitutionId || !studentData.institutionId) {
            revokeUpdate.institutionId = '';
        }
        batch.set(studentRef, revokeUpdate, { merge: true });
    }
    batch.set(db.collection('auditLogs').doc(), {
        action: `AFFILIATION_${rawDecision}`,
        studentUid,
        institutionId: targetInstitutionId,
        institutionName,
        requestId,
        reviewNotes,
        actorUid: context.auth.uid,
        actorRole: isAdmin ? 'ADMIN' : 'INSTITUTION',
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    await batch.commit();
    try {
        await db.collection('notifications').add({
            userId: studentUid,
            recipientId: studentUid,
            title: `Institutional Affiliation ${rawDecision === 'VERIFIED' ? 'Verified' : rawDecision === 'REJECTED' ? 'Rejected' : 'Revoked'}`,
            message: rawDecision === 'VERIFIED'
                ? `Your affiliation with ${institutionName} has been verified.`
                : `Your affiliation status for ${institutionName} was updated to ${rawDecision}.`,
            type: 'SYSTEM',
            entityType: 'SYSTEM',
            entityId: requestId,
            isRead: false,
            read: false,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
    }
    catch (notifErr) {
        console.warn('[reviewAffiliationRequestAuthoritative] Notification notice:', notifErr);
    }
    return {
        success: true,
        requestId,
        studentUid,
        institutionId: targetInstitutionId,
        decision: rawDecision,
    };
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
    const { opportunityId, coverLetter, resumeUrl, resumeStoragePath, projectUrl } = data || {};
    if (!opportunityId || typeof opportunityId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'opportunityId is required.');
    }
    let validatedResumeStoragePath;
    if (resumeStoragePath != null && resumeStoragePath !== '') {
        if (typeof resumeStoragePath !== 'string' ||
            !resumeStoragePath.startsWith(`resumes/${studentId}/`) ||
            resumeStoragePath.includes('..')) {
            throw new functions.https.HttpsError('invalid-argument', 'Invalid resumeStoragePath.');
        }
        validatedResumeStoragePath = resumeStoragePath.trim();
    }
    const validatedExternalResumeUrl = validateExternalResumeUrl(resumeUrl);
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
        const resume = validatedExternalResumeUrl || sanitizeHttpUrl(studentData.resumeUrl) || undefined;
        const effectiveResumeStoragePath = validatedResumeStoragePath || studentData.resumeStoragePath;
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
            ...(effectiveResumeStoragePath && { resumeStoragePath: effectiveResumeStoragePath }),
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
        // 7. Write application, increment applied count, and create server-authoritative storage access grant atomically
        transaction.set(appRef, createdAppRecord);
        transaction.update(oppRef, {
            appliedCount: firestore_1.FieldValue.increment(1),
            updatedAt: nowIso,
        });
        transaction.set(db.collection('storageAccessGrants').doc(`${studentId}_${authoritativeIndustryId}`), {
            studentId,
            industryId: authoritativeIndustryId,
            active: true,
            allowedFileTypes: ['resumes', 'certificates', 'portfolio'],
            applicationId: deterministicAppId,
            updatedAt: nowIso,
        }, { merge: true });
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
    let withdrawnStudentId = '';
    let withdrawnIndustryId = '';
    const result = await db.runTransaction(async (transaction) => {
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
        withdrawnStudentId = appData.studentId || '';
        withdrawnIndustryId = appData.industryId || '';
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
    await syncApplicationStorageGrant(withdrawnStudentId, withdrawnIndustryId);
    return result;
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
    let updatedStudentId = '';
    let updatedIndustryId = '';
    const appRef = db.collection('applications').doc(applicationId);
    await db.runTransaction(async (transaction) => {
        const appSnap = await transaction.get(appRef);
        if (!appSnap.exists) {
            throw new functions.https.HttpsError('not-found', 'Application does not exist.');
        }
        const appData = appSnap.data() || {};
        updatedStudentId = appData.studentId || '';
        updatedIndustryId = appData.industryId || '';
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
        // Notify student (idempotent/normalized)
        if (appData.studentId) {
            transaction.set(db.collection('notifications').doc(), {
                userId: appData.studentId,
                recipientId: appData.studentId,
                title: 'Application Status Update',
                message: `Your application for "${appData.opportunityTitle || 'Opportunity'}" has been updated to: ${targetStatus}.`,
                type: 'APPLICATION_UPDATE',
                entityType: 'APPLICATION',
                entityId: applicationId,
                actionUrl: '/student/applications',
                isRead: false,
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
    await syncApplicationStorageGrant(updatedStudentId, updatedIndustryId);
    return { success: true, status: targetStatus, applicationId };
});
async function emitDomainNotification(params) {
    try {
        if (!params.recipientId)
            return;
        const payload = {
            userId: params.recipientId,
            recipientId: params.recipientId,
            type: params.type,
            title: params.title,
            message: params.message,
            entityType: params.entityType || 'SYSTEM',
            entityId: params.entityId || '',
            actionUrl: params.actionUrl || '',
            isRead: false,
            read: false,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        };
        if (params.eventKey) {
            const safeId = `notif_${params.eventKey.toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 140)}`;
            const ref = db.collection('notifications').doc(safeId);
            const existing = await ref.get();
            if (!existing.exists) {
                await ref.set(payload);
            }
        }
        else {
            await db.collection('notifications').add(payload);
        }
    }
    catch (err) {
        console.warn('[Notification] Non-blocking notification error:', err);
    }
}
/**
 * 6. Server-Authoritative Interview Scheduler
 * Confirms opportunity ownership, validates timezone & links, prevents duplicate active interviews
 * with idempotent retry support, keeps internal recruiter notes private in recruiterNotes, and
 * advances eligible parent applications to INTERVIEW.
 */
exports.scheduleInterviewAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'INDUSTRY');
    const { applicationId, studentId, scheduledAt, meetingLink, meetingUrl, round, mode, location, timezone, notes, idempotencyKey, } = data || {};
    const industryId = context.auth.uid;
    if (!applicationId || typeof applicationId !== 'string' || !applicationId.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'applicationId is required.');
    }
    if (!scheduledAt || typeof scheduledAt !== 'string' || !scheduledAt.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'scheduledAt is required.');
    }
    const parsedDateMs = Date.parse(scheduledAt.trim());
    if (Number.isNaN(parsedDateMs)) {
        throw new functions.https.HttpsError('invalid-argument', 'scheduledAt must be a valid ISO date-time string.');
    }
    const normalizedScheduledAt = new Date(parsedDateMs).toISOString();
    const normalizedMode = String(mode || 'ONLINE').trim().toUpperCase();
    if (!['ONLINE', 'OFFLINE'].includes(normalizedMode)) {
        throw new functions.https.HttpsError('invalid-argument', 'Interview mode must be ONLINE or OFFLINE.');
    }
    const normalizedTimezone = typeof timezone === 'string' && timezone.trim() ? timezone.trim().slice(0, 80) : 'UTC';
    const cleanIdempotencyKey = typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim().slice(0, 120)
        : undefined;
    const rawLink = meetingUrl ?? meetingLink;
    let validatedMeetingLink = '';
    if (rawLink != null && rawLink !== '') {
        const sanitized = sanitizeHttpUrl(rawLink);
        if (!sanitized) {
            throw new functions.https.HttpsError('invalid-argument', 'Enter a valid http or https meeting link.');
        }
        validatedMeetingLink = sanitized;
    }
    const cleanApplicationId = applicationId.trim();
    const appRef = db.collection('applications').doc(cleanApplicationId);
    const appSnap = await appRef.get();
    if (!appSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Application does not exist.');
    }
    const appData = appSnap.data() || {};
    let isOwner = appData.industryId === industryId;
    if (!isOwner && appData.opportunityId) {
        const oppSnap = await db.collection('opportunities').doc(appData.opportunityId).get();
        if (oppSnap.exists && oppSnap.data()?.industryId === industryId) {
            isOwner = true;
        }
    }
    if (!isOwner) {
        throw new functions.https.HttpsError('permission-denied', 'Access denied: You can only schedule interviews for applications to your own opportunities.');
    }
    const appStatus = String(appData.status || '').toUpperCase();
    if (appStatus === 'WITHDRAWN' || appStatus === 'REJECTED') {
        throw new functions.https.HttpsError('failed-precondition', `Cannot schedule an interview for an application with status "${appStatus}".`);
    }
    const authoritativeStudentId = typeof appData.studentId === 'string' ? appData.studentId.trim() : '';
    if (!authoritativeStudentId) {
        throw new functions.https.HttpsError('failed-precondition', 'Application does not reference a valid student.');
    }
    if (typeof studentId === 'string' && studentId.trim() && studentId.trim() !== authoritativeStudentId) {
        throw new functions.https.HttpsError('permission-denied', 'Supplied studentId does not match the application record.');
    }
    // Idempotency & duplicate active interview check
    const existingInterviewsSnap = await db
        .collection('interviews')
        .where('applicationId', '==', cleanApplicationId)
        .get();
    const existingDocs = existingInterviewsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const idempotentMatch = existingDocs.find((item) => (cleanIdempotencyKey && item.idempotencyKey === cleanIdempotencyKey) ||
        ((item.status === 'SCHEDULED' || item.status === 'RESCHEDULED') &&
            item.scheduledAt === normalizedScheduledAt &&
            item.mode === normalizedMode));
    if (idempotentMatch) {
        return {
            success: true,
            interviewId: idempotentMatch.id,
            studentId: authoritativeStudentId,
            idempotentReplay: true,
            interview: idempotentMatch,
        };
    }
    const hasActiveInterview = existingDocs.some((item) => item.status === 'SCHEDULED' || item.status === 'RESCHEDULED');
    if (hasActiveInterview) {
        throw new functions.https.HttpsError('already-exists', 'Duplicate interview rejected: An active interview is already scheduled for this application.');
    }
    const nowIso = new Date().toISOString();
    const interviewId = `int_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const interviewRecord = {
        id: interviewId,
        applicationId: cleanApplicationId,
        opportunityId: appData.opportunityId || '',
        studentId: authoritativeStudentId,
        industryId,
        studentName: appData.studentName || '',
        opportunityTitle: appData.opportunityTitle || '',
        companyName: appData.companyName || '',
        round: typeof round === 'string' && round.trim() ? round.trim().slice(0, 120) : 'Technical Interview',
        mode: normalizedMode,
        scheduledAt: normalizedScheduledAt,
        timezone: normalizedTimezone,
        ...(normalizedMode === 'OFFLINE' && typeof location === 'string' && location.trim()
            ? { location: location.trim().slice(0, 300) }
            : {}),
        ...(validatedMeetingLink
            ? { meetingUrl: validatedMeetingLink, meetingLink: validatedMeetingLink }
            : {}),
        ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
        status: 'SCHEDULED',
        createdAt: nowIso,
        updatedAt: nowIso,
    };
    await db.collection('interviews').doc(interviewId).set(interviewRecord);
    // Store recruiter-private interview notes strictly in recruiterNotes (never on student-readable interviews doc)
    if (typeof notes === 'string' && notes.trim()) {
        await db.collection('recruiterNotes').doc(`int_${interviewId}`).set({
            interviewId,
            applicationId: cleanApplicationId,
            industryId,
            notes: notes.trim().slice(0, 2000),
            updatedAt: nowIso,
        });
    }
    // Advance UNDER_REVIEW / SHORTLISTED parent applications to INTERVIEW authoritatively
    if (appStatus === 'UNDER_REVIEW' || appStatus === 'SHORTLISTED') {
        const updatedHistory = [
            ...(appData.statusHistory || []),
            {
                status: 'INTERVIEW',
                changedAt: nowIso,
                changedBy: industryId,
                notes: `Interview scheduled (${normalizedMode}) for ${normalizedScheduledAt} (${normalizedTimezone})`,
            },
        ];
        await appRef.update({
            status: 'INTERVIEW',
            statusHistory: updatedHistory,
            updatedAt: nowIso,
        });
    }
    await db.collection('auditLogs').add({
        action: 'SCHEDULE_INTERVIEW',
        interviewId,
        applicationId: cleanApplicationId,
        studentId: authoritativeStudentId,
        industryId,
        mode: normalizedMode,
        scheduledAt: normalizedScheduledAt,
        timezone: normalizedTimezone,
        performedBy: industryId,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    await emitDomainNotification({
        recipientId: authoritativeStudentId,
        type: 'INTERVIEW_UPDATE',
        title: 'Interview Scheduled',
        message: `An interview (${normalizedMode}) for "${appData.opportunityTitle || 'your application'}" is scheduled on ${normalizedScheduledAt} (${normalizedTimezone}).`,
        entityType: 'INTERVIEW',
        entityId: interviewId,
        actionUrl: '/student/placements',
        eventKey: `interview_scheduled_${interviewId}`,
    });
    return {
        success: true,
        interviewId,
        studentId: authoritativeStudentId,
        interview: interviewRecord,
    };
});
/**
 * 6.1 Authoritative Interview Reschedule, Completion & Cancellation
 */
exports.updateInterviewAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'INDUSTRY');
    const industryId = context.auth.uid;
    const { interviewId, status, scheduledAt, timezone, mode, location, meetingUrl, meetingLink, notes, cancellationReason, } = data || {};
    if (!interviewId || typeof interviewId !== 'string' || !interviewId.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'interviewId is required.');
    }
    const cleanInterviewId = interviewId.trim();
    const intRef = db.collection('interviews').doc(cleanInterviewId);
    const intSnap = await intRef.get();
    if (!intSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Interview does not exist.');
    }
    const current = intSnap.data() || {};
    if (current.industryId !== industryId) {
        throw new functions.https.HttpsError('permission-denied', 'Access denied: You can only update interviews belonging to your company.');
    }
    const currentStatus = String(current.status || 'SCHEDULED').toUpperCase();
    const requestedStatus = typeof status === 'string' && status.trim() ? status.trim().toUpperCase() : currentStatus;
    const VALID_TRANSITIONS = {
        SCHEDULED: ['SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED'],
        RESCHEDULED: ['RESCHEDULED', 'SCHEDULED', 'COMPLETED', 'CANCELLED'],
        COMPLETED: ['COMPLETED'],
        CANCELLED: ['CANCELLED'],
    };
    if ((currentStatus === 'COMPLETED' || currentStatus === 'CANCELLED') &&
        requestedStatus !== currentStatus) {
        throw new functions.https.HttpsError('failed-precondition', `Interview is in terminal state "${currentStatus}" and cannot be modified.`);
    }
    const allowedNext = VALID_TRANSITIONS[currentStatus] || [];
    if (!allowedNext.includes(requestedStatus)) {
        throw new functions.https.HttpsError('failed-precondition', `Illegal interview transition from "${currentStatus}" to "${requestedStatus}".`);
    }
    let nextScheduledAt = current.scheduledAt;
    if (scheduledAt !== undefined && scheduledAt !== null && scheduledAt !== '') {
        const ms = Date.parse(String(scheduledAt));
        if (Number.isNaN(ms)) {
            throw new functions.https.HttpsError('invalid-argument', 'scheduledAt must be valid ISO date-time.');
        }
        nextScheduledAt = new Date(ms).toISOString();
    }
    const rawLink = meetingUrl ?? meetingLink;
    let nextMeetingLink = current.meetingUrl || current.meetingLink || '';
    if (rawLink !== undefined) {
        if (rawLink === '' || rawLink === null) {
            nextMeetingLink = '';
        }
        else {
            const sanitized = sanitizeHttpUrl(rawLink);
            if (!sanitized) {
                throw new functions.https.HttpsError('invalid-argument', 'Enter a valid http or https meeting link.');
            }
            nextMeetingLink = sanitized;
        }
    }
    const nextMode = typeof mode === 'string' && ['ONLINE', 'OFFLINE'].includes(mode.trim().toUpperCase())
        ? mode.trim().toUpperCase()
        : current.mode || 'ONLINE';
    const nowIso = new Date().toISOString();
    const updates = {
        status: requestedStatus,
        mode: nextMode,
        scheduledAt: nextScheduledAt,
        timezone: typeof timezone === 'string' && timezone.trim()
            ? timezone.trim().slice(0, 80)
            : current.timezone || 'UTC',
        location: location !== undefined
            ? String(location || '').trim().slice(0, 300)
            : current.location || '',
        meetingUrl: nextMeetingLink,
        meetingLink: nextMeetingLink,
        ...(typeof cancellationReason === 'string' && cancellationReason.trim()
            ? { cancellationReason: cancellationReason.trim().slice(0, 500) }
            : {}),
        updatedAt: nowIso,
    };
    await intRef.update(updates);
    if (typeof notes === 'string' && notes.trim()) {
        await db.collection('recruiterNotes').doc(`int_${cleanInterviewId}`).set({
            interviewId: cleanInterviewId,
            applicationId: current.applicationId,
            industryId,
            notes: notes.trim().slice(0, 2000),
            updatedAt: nowIso,
        }, { merge: true });
    }
    await db.collection('auditLogs').add({
        action: 'UPDATE_INTERVIEW',
        interviewId: cleanInterviewId,
        applicationId: current.applicationId,
        studentId: current.studentId,
        industryId,
        previousStatus: currentStatus,
        newStatus: requestedStatus,
        performedBy: industryId,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    if (requestedStatus !== currentStatus || nextScheduledAt !== current.scheduledAt) {
        await emitDomainNotification({
            recipientId: current.studentId,
            type: 'INTERVIEW_UPDATE',
            title: `Interview ${requestedStatus}`,
            message: `Your interview for "${current.opportunityTitle || 'Opportunity'}" is now ${requestedStatus}${requestedStatus === 'RESCHEDULED' || requestedStatus === 'SCHEDULED'
                ? ` (${nextScheduledAt})`
                : ''}.`,
            entityType: 'INTERVIEW',
            entityId: cleanInterviewId,
            actionUrl: '/student/placements',
            eventKey: `interview_update_${cleanInterviewId}_${requestedStatus}_${nowIso}`,
        });
    }
    return { success: true, interview: { ...current, ...updates, id: cleanInterviewId } };
});
/**
 * 6.2 Authoritative Placement Management Callables (Stage 8)
 * - createPlacementOfferAuthoritative (INDUSTRY on SELECTED application)
 * - respondToPlacementOfferAuthoritative (STUDENT on own OFFERED placement)
 * - updatePlacementStatusAuthoritative (INDUSTRY lifecycle: OFFERED->CANCELLED, ACCEPTED->JOINED|CANCELLED, JOINED->COMPLETED)
 */
exports.createPlacementOfferAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'INDUSTRY');
    const industryId = context.auth.uid;
    const { applicationId, placementType, offerDate, joiningDate, packageOrStipend, terms, idempotencyKey } = data || {};
    if (!applicationId || typeof applicationId !== 'string' || !applicationId.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'applicationId is required.');
    }
    const cleanAppId = applicationId.trim();
    const cleanKey = typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim().slice(0, 120)
        : undefined;
    const appSnap = await db.collection('applications').doc(cleanAppId).get();
    if (!appSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Application does not exist.');
    }
    const appData = appSnap.data() || {};
    let isOwner = appData.industryId === industryId;
    if (!isOwner && appData.opportunityId) {
        const oppSnap = await db.collection('opportunities').doc(appData.opportunityId).get();
        if (oppSnap.exists && oppSnap.data()?.industryId === industryId) {
            isOwner = true;
        }
    }
    if (!isOwner) {
        throw new functions.https.HttpsError('permission-denied', 'Forbidden: Industry cannot create placement offers for another company.');
    }
    if (appData.status !== 'SELECTED') {
        throw new functions.https.HttpsError('failed-precondition', `Application must be in "SELECTED" status to extend a placement offer (current: "${appData.status}").`);
    }
    const deterministicPlacementId = `plc_${cleanAppId}`;
    const placementRef = db.collection('placements').doc(deterministicPlacementId);
    let createdPlacement = {};
    let idempotentReplay = false;
    await db.runTransaction(async (tx) => {
        const existingSnap = await tx.get(placementRef);
        if (existingSnap.exists) {
            const existingData = existingSnap.data() || {};
            if (cleanKey && existingData.idempotencyKey === cleanKey) {
                createdPlacement = { id: existingSnap.id, ...existingData };
                idempotentReplay = true;
                return;
            }
            throw new functions.https.HttpsError('already-exists', 'A placement record already exists for this application.');
        }
        const legacyDupSnap = await db
            .collection('placements')
            .where('applicationId', '==', cleanAppId)
            .limit(1)
            .get();
        if (!legacyDupSnap.empty) {
            throw new functions.https.HttpsError('already-exists', 'A placement record already exists for this application.');
        }
        const validTypes = ['INTERNSHIP', 'FULL_TIME', 'PART_TIME', 'APPRENTICESHIP'];
        const requestedType = typeof placementType === 'string' && validTypes.includes(placementType.trim().toUpperCase())
            ? placementType.trim().toUpperCase()
            : appData.opportunityType === 'JOB'
                ? 'FULL_TIME'
                : 'INTERNSHIP';
        const nowIso = new Date().toISOString();
        createdPlacement = {
            id: deterministicPlacementId,
            applicationId: cleanAppId,
            studentId: appData.studentId,
            opportunityId: appData.opportunityId || '',
            industryId,
            companyName: appData.companyName || '',
            opportunityTitle: appData.opportunityTitle || '',
            studentName: appData.studentName || '',
            placementType: requestedType,
            status: 'OFFERED',
            offerDate: typeof offerDate === 'string' && offerDate.trim() ? offerDate.trim() : nowIso,
            ...(typeof joiningDate === 'string' && joiningDate.trim() ? { joiningDate: joiningDate.trim() } : {}),
            ...(typeof packageOrStipend === 'string' && packageOrStipend.trim()
                ? { packageOrStipend: packageOrStipend.trim().slice(0, 200) }
                : {}),
            ...(typeof terms === 'string' && terms.trim() ? { terms: terms.trim().slice(0, 2000) } : {}),
            ...(cleanKey ? { idempotencyKey: cleanKey } : {}),
            createdAt: nowIso,
            updatedAt: nowIso,
        };
        tx.set(placementRef, createdPlacement);
        tx.set(db.collection('auditLogs').doc(), {
            action: 'CREATE_PLACEMENT_OFFER',
            placementId: deterministicPlacementId,
            applicationId: cleanAppId,
            studentId: appData.studentId,
            industryId,
            placementType: requestedType,
            performedBy: industryId,
            timestamp: firestore_1.FieldValue.serverTimestamp(),
        });
    });
    if (!idempotentReplay) {
        await emitDomainNotification({
            recipientId: appData.studentId,
            type: 'PLACEMENT_UPDATE',
            title: 'Placement Offer Extended',
            message: `${appData.companyName || 'Employer'} extended a placement offer for "${appData.opportunityTitle || 'Role'}".`,
            entityType: 'PLACEMENT',
            entityId: deterministicPlacementId,
            actionUrl: '/student/placements',
            eventKey: `placement_offered_${deterministicPlacementId}`,
        });
    }
    return { success: true, idempotentReplay, placement: createdPlacement };
});
exports.respondToPlacementOfferAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'STUDENT');
    const studentId = context.auth.uid;
    const { placementId, response } = data || {};
    const decision = typeof response === 'string' ? response.trim().toUpperCase() : '';
    if (!placementId || typeof placementId !== 'string' || !placementId.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'placementId is required.');
    }
    if (!['ACCEPTED', 'DECLINED'].includes(decision)) {
        throw new functions.https.HttpsError('invalid-argument', 'response must be ACCEPTED or DECLINED.');
    }
    const cleanPlacementId = placementId.trim();
    const placementRef = db.collection('placements').doc(cleanPlacementId);
    let updatedPlacement = {};
    let industryToNotify = '';
    let changed = false;
    await db.runTransaction(async (tx) => {
        const snap = await tx.get(placementRef);
        if (!snap.exists) {
            throw new functions.https.HttpsError('not-found', 'Placement offer not found.');
        }
        const current = snap.data() || {};
        if (current.studentId !== studentId) {
            throw new functions.https.HttpsError('permission-denied', 'Forbidden: You can only respond to your own placement offers.');
        }
        if (current.status === decision) {
            updatedPlacement = { id: snap.id, ...current };
            return;
        }
        if (current.status !== 'OFFERED') {
            throw new functions.https.HttpsError('failed-precondition', `Cannot transition placement from "${current.status}" to "${decision}".`);
        }
        const nowIso = new Date().toISOString();
        updatedPlacement = { ...current, id: snap.id, status: decision, updatedAt: nowIso };
        industryToNotify = current.industryId || '';
        changed = true;
        tx.update(placementRef, { status: decision, updatedAt: nowIso });
        tx.set(db.collection('auditLogs').doc(), {
            action: `PLACEMENT_${decision}`,
            placementId: cleanPlacementId,
            applicationId: current.applicationId,
            studentId,
            industryId: industryToNotify,
            previousStatus: 'OFFERED',
            newStatus: decision,
            performedBy: studentId,
            timestamp: firestore_1.FieldValue.serverTimestamp(),
        });
    });
    if (changed && industryToNotify) {
        await emitDomainNotification({
            recipientId: industryToNotify,
            type: 'PLACEMENT_UPDATE',
            title: `Placement Offer ${decision === 'ACCEPTED' ? 'Accepted' : 'Declined'}`,
            message: `${updatedPlacement.studentName || 'Candidate'} has ${decision.toLowerCase()} your offer for "${updatedPlacement.opportunityTitle || 'Role'}".`,
            entityType: 'PLACEMENT',
            entityId: cleanPlacementId,
            actionUrl: '/industry/recruitment',
            eventKey: `placement_response_${cleanPlacementId}_${decision}`,
        });
    }
    return { success: true, placement: updatedPlacement };
});
exports.updatePlacementStatusAuthoritative = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    await requireRole(context.auth.uid, 'INDUSTRY');
    const industryId = context.auth.uid;
    const { placementId, nextStatus, joiningDate } = data || {};
    const targetStatus = typeof nextStatus === 'string' ? nextStatus.trim().toUpperCase() : '';
    if (!placementId || typeof placementId !== 'string' || !placementId.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'placementId is required.');
    }
    if (!['JOINED', 'COMPLETED', 'CANCELLED'].includes(targetStatus)) {
        throw new functions.https.HttpsError('invalid-argument', 'Employer can only transition placements to JOINED, COMPLETED, or CANCELLED.');
    }
    const ALLOWED_EMPLOYER_NEXT = {
        OFFERED: ['CANCELLED'],
        ACCEPTED: ['JOINED', 'CANCELLED'],
        JOINED: ['COMPLETED'],
    };
    const cleanPlacementId = placementId.trim();
    const placementRef = db.collection('placements').doc(cleanPlacementId);
    let updatedPlacement = {};
    let studentToNotify = '';
    let changed = false;
    await db.runTransaction(async (tx) => {
        const snap = await tx.get(placementRef);
        if (!snap.exists) {
            throw new functions.https.HttpsError('not-found', 'Placement record not found.');
        }
        const current = snap.data() || {};
        if (current.industryId !== industryId) {
            throw new functions.https.HttpsError('permission-denied', 'Forbidden: Industry cannot modify placement records belonging to another employer.');
        }
        if (current.status === targetStatus) {
            updatedPlacement = { id: snap.id, ...current };
            return;
        }
        const allowed = ALLOWED_EMPLOYER_NEXT[String(current.status || '')] || [];
        if (!allowed.includes(targetStatus)) {
            throw new functions.https.HttpsError('failed-precondition', `Invalid placement transition from "${current.status}" to "${targetStatus}".`);
        }
        const nowIso = new Date().toISOString();
        const updates = {
            status: targetStatus,
            ...(typeof joiningDate === 'string' && joiningDate.trim()
                ? { joiningDate: joiningDate.trim() }
                : targetStatus === 'JOINED' && !current.joiningDate
                    ? { joiningDate: nowIso }
                    : {}),
            ...(targetStatus === 'COMPLETED' ? { completionDate: nowIso } : {}),
            updatedAt: nowIso,
        };
        updatedPlacement = { ...current, ...updates, id: snap.id };
        studentToNotify = current.studentId || '';
        changed = true;
        tx.update(placementRef, updates);
        tx.set(db.collection('auditLogs').doc(), {
            action: `PLACEMENT_${targetStatus}`,
            placementId: cleanPlacementId,
            applicationId: current.applicationId,
            studentId: studentToNotify,
            industryId,
            previousStatus: current.status,
            newStatus: targetStatus,
            performedBy: industryId,
            timestamp: firestore_1.FieldValue.serverTimestamp(),
        });
    });
    if (changed && studentToNotify) {
        await emitDomainNotification({
            recipientId: studentToNotify,
            type: 'PLACEMENT_UPDATE',
            title: `Placement Status: ${targetStatus}`,
            message: `Your placement with ${updatedPlacement.companyName || 'Employer'} was updated to ${targetStatus}.`,
            entityType: 'PLACEMENT',
            entityId: cleanPlacementId,
            actionUrl: '/student/placements',
            eventKey: `placement_status_${cleanPlacementId}_${targetStatus}`,
        });
    }
    return { success: true, placement: updatedPlacement };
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
    // Authoritatively prefers server-written assessedSkills / verifiedSkillEvidence over self-declared entries.
    // ----------------------------------------------------
    const studentSkillMap = {};
    (student.skills || []).forEach((s) => {
        const key = normalize(s.name);
        if (!key)
            return;
        // Do not treat unverified self-declared scores as verified; cap self-declared baseline at 60 if no trusted evidence exists
        const rawScore = Math.min(Math.max(Number(s.score) || 0, 0), 100);
        studentSkillMap[key] = Math.max(studentSkillMap[key] || 0, Math.min(rawScore, 60));
    });
    (student.assessedSkills || []).forEach((s) => {
        const key = normalize(s.skillName || s.name);
        if (!key)
            return;
        const assessedScore = Math.min(Math.max(Number(s.score) || 0, 0), 100);
        studentSkillMap[key] = Math.max(studentSkillMap[key] || 0, assessedScore);
    });
    (student.verifiedSkillEvidence || []).forEach((s) => {
        const key = normalize(s.name || s.skillName);
        if (!key)
            return;
        const verifiedScore = Math.min(Math.max(Number(s.score) || 0, 0), 100);
        studentSkillMap[key] = Math.max(studentSkillMap[key] || 0, verifiedScore);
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
    // Persist server-authoritative assessedSkills summary onto students/{studentId}
    try {
        const currentAssessed = Array.isArray(studentData.assessedSkills)
            ? [...studentData.assessedSkills]
            : [];
        for (const ss of skillScores) {
            const idx = currentAssessed.findIndex((existing) => String(existing.skillName || '').toLowerCase() === ss.skillName.toLowerCase());
            const entry = {
                skillName: ss.skillName,
                score: ss.score,
                assessmentId,
                resultId,
                assessedAt: nowIso,
                serverAuthoritative: true,
            };
            if (idx >= 0) {
                if ((Number(currentAssessed[idx].score) || 0) <= ss.score) {
                    currentAssessed[idx] = entry;
                }
            }
            else {
                currentAssessed.push(entry);
            }
        }
        if (studentDoc.exists) {
            await db.collection('students').doc(studentId).update({
                assessedSkills: currentAssessed,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
    }
    catch (skillSyncErr) {
        console.warn('[submitAssessmentAuthoritative] Assessed skill evidence sync notice:', skillSyncErr);
    }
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
const INSTITUTION_ANALYTICS_STUDENT_CAP = 1000;
const INSTITUTION_ANALYTICS_OPP_CAP = 500;
function filterDocsByDateRange(items, getDate, filters) {
    const range = filters?.timeRange;
    if (!range || range === 'ALL')
        return items;
    const now = Date.now();
    let minTs = 0;
    let maxTs = Infinity;
    if (range === '7D')
        minTs = now - 7 * 86400000;
    else if (range === '30D')
        minTs = now - 30 * 86400000;
    else if (range === '90D')
        minTs = now - 90 * 86400000;
    else if (range === 'YEAR')
        minTs = new Date(new Date().getFullYear(), 0, 1).getTime();
    else if (range === 'CUSTOM') {
        if (filters.customStartDate)
            minTs = new Date(filters.customStartDate).getTime();
        if (filters.customEndDate)
            maxTs = new Date(filters.customEndDate).getTime() + 86400000;
    }
    return items.filter((item) => {
        const rawDate = getDate(item);
        if (!rawDate)
            return true;
        const ts = typeof rawDate?.toMillis === 'function'
            ? rawDate.toMillis()
            : new Date(rawDate).getTime();
        if (Number.isNaN(ts))
            return true;
        return ts >= minTs && ts <= maxTs;
    });
}
async function queryCollectionByDocumentIds(collectionName, docIds) {
    if (docIds.length === 0)
        return [];
    const results = [];
    const chunkSize = 30;
    for (let i = 0; i < docIds.length; i += chunkSize) {
        const chunk = docIds.slice(i, i + chunkSize);
        const snap = await db
            .collection(collectionName)
            .where(firestore_1.FieldPath.documentId(), 'in', chunk)
            .get();
        snap.docs.forEach((d) => results.push({ id: d.id, ...d.data() }));
    }
    return results;
}
exports.getInstitutionAnalytics = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const token = context.auth.token || {};
    const isCallerAdmin = await checkIsAdmin(context);
    let institutionId = '';
    if (isCallerAdmin) {
        institutionId = typeof data?.institutionId === 'string' ? data.institutionId.trim() : '';
    }
    else {
        const callerUser = await requireRole(context.auth.uid, 'INSTITUTION');
        const trustedInstitutionId = getTrustedInstitutionId(callerUser, token, context.auth.uid);
        if (!trustedInstitutionId) {
            throw new functions.https.HttpsError('failed-precondition', 'Institution affiliation is not configured.');
        }
        const requestedInstitutionId = typeof data?.institutionId === 'string' ? data.institutionId.trim() : '';
        if (requestedInstitutionId && requestedInstitutionId !== trustedInstitutionId) {
            throw new functions.https.HttpsError('permission-denied', 'Access denied: Cannot request analytics for another institution.');
        }
        institutionId = trustedInstitutionId;
    }
    const filters = data?.filters && typeof data.filters === 'object' ? data.filters : {};
    // Resolve real institution name when scoped
    let institutionName = 'Platform Overview';
    if (institutionId) {
        const instDoc = await db.collection('institutions').doc(institutionId).get();
        institutionName = instDoc.exists
            ? String(instDoc.data()?.name || 'Accredited Institution')
            : 'Accredited Institution';
    }
    // 1. Fetch Students strictly scoped by verified institutionId affiliation (bounded)
    let studentsQuery = db.collection('students');
    if (institutionId) {
        studentsQuery = studentsQuery
            .where('institutionId', '==', institutionId)
            .where('institutionAffiliationStatus', '==', 'VERIFIED');
    }
    const studentsSnap = await studentsQuery.limit(INSTITUTION_ANALYTICS_STUDENT_CAP).get();
    const studentsTruncated = studentsSnap.size >= INSTITUTION_ANALYTICS_STUDENT_CAP;
    const verifiedDocs = institutionId
        ? studentsSnap.docs.filter((d) => d.data()?.institutionAffiliationStatus === 'VERIFIED')
        : studentsSnap.docs;
    let students = verifiedDocs.map((d) => ({ ...d.data(), uid: d.data()?.uid || d.id }));
    if (filters.graduationYear && filters.graduationYear !== 'ALL') {
        const targetYear = Number(filters.graduationYear);
        students = students.filter((s) => Number(s.graduationYear) === targetYear);
    }
    if (filters.branch && filters.branch !== 'ALL') {
        const bLower = String(filters.branch).toLowerCase();
        students = students.filter((s) => String(s.branch || '').toLowerCase() === bLower);
    }
    else if (filters.department && filters.department !== 'ALL') {
        const dLower = String(filters.department).toLowerCase();
        students = students.filter((s) => String(s.branch || s.department || '').toLowerCase().includes(dLower));
    }
    if (filters.degree && filters.degree !== 'ALL') {
        const degLower = String(filters.degree).toLowerCase();
        students = students.filter((s) => String(s.degree || '').toLowerCase() === degLower);
    }
    const affiliatedStudentIds = Array.from(new Set(students
        .map((s) => s.uid)
        .filter((id) => typeof id === 'string' && id.trim().length > 0)));
    // 2. Fetch Published Opportunities Only (Strictly exclude DRAFT, CLOSED, ARCHIVED; bounded)
    const oppsSnap = await db
        .collection('opportunities')
        .where('status', '==', 'PUBLISHED')
        .limit(INSTITUTION_ANALYTICS_OPP_CAP)
        .get();
    const opportunitiesTruncated = oppsSnap.size >= INSTITUTION_ANALYTICS_OPP_CAP;
    const publishedOpps = oppsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    // 3. Fetch Applications, Certifications, Placements, LearningProgress, CareerPreferences scoped strictly to affiliated students
    let applications = [];
    let certifications = [];
    let placements = [];
    let learningProgressList = [];
    let careerPreferences = [];
    if (institutionId) {
        [applications, certifications, placements, learningProgressList, careerPreferences] =
            await Promise.all([
                queryCollectionByStudentIds('applications', affiliatedStudentIds),
                queryCollectionByStudentIds('certifications', affiliatedStudentIds),
                queryCollectionByStudentIds('placements', affiliatedStudentIds),
                queryCollectionByStudentIds('learningProgress', affiliatedStudentIds),
                queryCollectionByDocumentIds('studentCareerTargets', affiliatedStudentIds),
            ]);
    }
    else {
        const [appsSnap, certsSnap, plcSnap, lpSnap, ctSnap] = await Promise.all([
            db.collection('applications').limit(1000).get(),
            db.collection('certifications').limit(1000).get(),
            db.collection('placements').limit(1000).get(),
            db.collection('learningProgress').limit(1000).get(),
            db.collection('studentCareerTargets').limit(1000).get(),
        ]);
        applications = appsSnap.docs.map((d) => d.data());
        certifications = certsSnap.docs.map((d) => d.data());
        placements = plcSnap.docs.map((d) => d.data());
        learningProgressList = lpSnap.docs.map((d) => d.data());
        careerPreferences = ctSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    applications = filterDocsByDateRange(applications, (a) => a.appliedAt || a.createdAt, filters);
    certifications = filterDocsByDateRange(certifications, (c) => c.issueDate || c.createdAt, filters);
    placements = filterDocsByDateRange(placements, (p) => p.offerDate || p.createdAt, filters);
    const [resourcesSnap, careerTargetsSnap] = await Promise.all([
        db.collection('learningResources').limit(250).get(),
        db.collection('careerTargets').limit(250).get(),
    ]);
    const resourceMap = new Map(resourcesSnap.docs.map((d) => [d.id, d.data()]));
    const careerTargetMap = new Map(careerTargetsSnap.docs.map((d) => [d.id, d.data()]));
    // Merge student embedded certs cleanly without duplicating by ID
    const combinedCerts = [...certifications];
    students.forEach((st) => {
        (st.certifications || []).forEach((c) => {
            if (c && !combinedCerts.some((existing) => existing.id && existing.id === c.id)) {
                combinedCerts.push(c);
            }
        });
    });
    // Placements analytics (authoritative records only)
    const plcStatusCounts = {
        OFFERED: 0,
        ACCEPTED: 0,
        DECLINED: 0,
        JOINED: 0,
        COMPLETED: 0,
        CANCELLED: 0,
    };
    let acceptedOffers = 0;
    let declinedOffers = 0;
    let joinedPlacements = 0;
    let completedPlacements = 0;
    let cancelledPlacements = 0;
    const plcTypeCounts = {};
    const plcIndustryCounts = {};
    placements.forEach((p) => {
        if (plcStatusCounts[p.status] !== undefined)
            plcStatusCounts[p.status] += 1;
        if (p.status === 'ACCEPTED' || p.status === 'JOINED' || p.status === 'COMPLETED')
            acceptedOffers += 1;
        if (p.status === 'DECLINED')
            declinedOffers += 1;
        if (p.status === 'JOINED' || p.status === 'COMPLETED')
            joinedPlacements += 1;
        if (p.status === 'COMPLETED')
            completedPlacements += 1;
        if (p.status === 'CANCELLED')
            cancelledPlacements += 1;
        const pType = p.placementType || 'INTERNSHIP';
        plcTypeCounts[pType] = (plcTypeCounts[pType] || 0) + 1;
        const comp = p.companyName || 'Verified Employer';
        plcIndustryCounts[comp] = (plcIndustryCounts[comp] || 0) + 1;
    });
    const placementAnalytics = {
        totalOffers: placements.length,
        acceptedOffers,
        declinedOffers,
        joinedPlacements,
        completedPlacements,
        cancelledPlacements,
        acceptanceRate: placements.length > 0 ? Number(((acceptedOffers / placements.length) * 100).toFixed(1)) : 0,
        placementsByType: Object.entries(plcTypeCounts).map(([type, count]) => ({ type, count })),
        placementsByStatus: plcStatusCounts,
        placementsByIndustry: Object.entries(plcIndustryCounts)
            .map(([industryName, count]) => ({ industryName, count }))
            .sort((a, b) => b.count - a.count),
    };
    // Overview metrics
    const totalStudents = students.length;
    const studentsWithCompletedProfiles = students.filter((s) => (s.profileCompletion || 0) >= 80).length;
    const studentsWithAssessedSkills = students.filter((s) => (s.skills || []).some((sk) => sk.verified || sk.score > 0) ||
        (Array.isArray(s.assessedSkills) && s.assessedSkills.length > 0)).length;
    const totalPublishedOpportunities = publishedOpps.length;
    const internshipOpportunities = publishedOpps.filter((o) => o.type === 'INTERNSHIP').length;
    const totalApplications = applications.length;
    const selectedCandidates = applications.filter((a) => a.status === 'SELECTED').length;
    const verifiedCertifications = combinedCerts.filter((c) => c.status === 'VERIFIED').length;
    const overview = {
        totalStudents,
        studentsWithCompletedProfiles,
        studentsWithAssessedSkills,
        totalPublishedOpportunities,
        internshipOpportunities,
        totalApplications,
        selectedCandidates,
        verifiedCertifications,
        totalPlacementOffers: placements.length,
        totalAcceptedPlacements: acceptedOffers,
        totalJoinedPlacements: joinedPlacements,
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
    combinedCerts.forEach((c) => {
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
        totalCertifications: combinedCerts.length,
        verifiedCertifications: verifiedCerts,
        pendingVerification: pendingCerts,
        rejected: rejectedCerts,
        expired: expiredCerts,
        selfDeclared: selfDeclaredCerts,
    };
    // Learning Progress Aggregation
    const engagedStudentSet = new Set(learningProgressList.map((p) => p.studentId).filter(Boolean));
    const completedModules = learningProgressList.filter((p) => p.status === 'COMPLETED').length;
    const inProgressModules = learningProgressList.filter((p) => p.status === 'IN_PROGRESS').length;
    const totalTimeSpentMinutes = learningProgressList.reduce((acc, p) => {
        if (p.status !== 'COMPLETED')
            return acc;
        const hours = Number(resourceMap.get(p.resourceId)?.estimatedHours) || 1;
        return acc + hours * 60;
    }, 0);
    const learningSkillMap = {};
    learningProgressList.forEach((p) => {
        const skill = String(resourceMap.get(p.resourceId)?.skillName || p.skillName || 'General');
        if (!learningSkillMap[skill])
            learningSkillMap[skill] = { completions: 0, learners: new Set() };
        if (p.studentId)
            learningSkillMap[skill].learners.add(p.studentId);
        if (p.status === 'COMPLETED')
            learningSkillMap[skill].completions += 1;
    });
    const learningAnalytics = {
        totalEngagedStudents: engagedStudentSet.size,
        completedModules,
        inProgressModules,
        totalTimeSpentMinutes,
        popularSkills: Object.entries(learningSkillMap)
            .map(([skill, item]) => ({ skill, completions: item.completions, learners: item.learners.size }))
            .sort((a, b) => b.learners - a.learners)
            .slice(0, 10),
    };
    // Career Target Trends Aggregation (zero PII)
    const studentByUid = new Map(students.map((s) => [s.uid, s]));
    const careerMap = {};
    let studentsWithTarget = 0;
    careerPreferences.forEach((pref) => {
        const sid = pref.studentId || pref.id;
        const st = studentByUid.get(sid);
        if (!st)
            return;
        const targetId = Array.isArray(pref.selectedTargetIds) ? pref.selectedTargetIds[0] : null;
        if (!targetId)
            return;
        studentsWithTarget += 1;
        const target = careerTargetMap.get(targetId);
        const title = String(target?.title || 'Selected Career Track');
        if (!careerMap[title])
            careerMap[title] = { title, count: 0, totalReadiness: 0 };
        careerMap[title].count += 1;
        careerMap[title].totalReadiness += Number(st.readinessScore) || 0;
    });
    const careerTrends = {
        studentsWithTarget,
        topTargets: Object.values(careerMap)
            .map((item) => ({
            title: item.title,
            count: item.count,
            averageReadiness: item.count > 0 ? Math.round(item.totalReadiness / item.count) : 0,
        }))
            .sort((a, b) => b.count - a.count),
    };
    return {
        success: true,
        data: {
            institutionId,
            institutionName,
            generatedAt: new Date().toISOString(),
            overview,
            skills,
            skillGaps,
            industryDemand,
            supplyVsDemand,
            internships: internshipAnalytics,
            applications: applicationsPipeline,
            recruitment,
            placements: placementAnalytics,
            certifications: certificationAnalytics,
            learning: learningAnalytics,
            careerTrends,
            appliedFilters: Object.keys(filters).length
                ? {
                    graduationYear: filters.graduationYear,
                    department: filters.department || filters.branch,
                    degree: filters.degree,
                    timeRange: filters.timeRange || 'ALL',
                }
                : undefined,
            dataAvailability: {
                hasStudents: totalStudents > 0,
                hasApplications: applications.length > 0,
                hasCertifications: combinedCerts.length > 0,
                hasPlacements: placements.length > 0,
                hasLearningActivity: learningProgressList.length > 0,
                hasCareerTargets: studentsWithTarget > 0,
                studentsTruncated,
                opportunitiesTruncated,
            },
            learningNotice: learningProgressList.length === 0
                ? 'No verified cohort learning activity recorded yet.'
                : undefined,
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
exports.syncStorageAccessGrantOnApplicationWrite = functions.firestore
    .document('applications/{applicationId}')
    .onWrite(async (change) => {
    const afterData = change.after.exists ? change.after.data() || {} : {};
    const beforeData = change.before.exists ? change.before.data() || {} : {};
    const pairs = new Map();
    for (const rec of [beforeData, afterData]) {
        const studentId = typeof rec.studentId === 'string' ? rec.studentId.trim() : '';
        const industryId = typeof rec.industryId === 'string' ? rec.industryId.trim() : '';
        if (studentId && industryId) {
            pairs.set(`${studentId}_${industryId}`, { studentId, industryId });
        }
    }
    await Promise.all(Array.from(pairs.values()).map(({ studentId, industryId }) => syncApplicationStorageGrant(studentId, industryId)));
});
// Legacy gamification exports (seasons, tournaments) removed from active callable surface in P0 remediation (SEC-CRIT-01).
// Previously deployed production endpoints must be deleted manually during an approved deployment using firebase functions:delete.
//# sourceMappingURL=index.js.map
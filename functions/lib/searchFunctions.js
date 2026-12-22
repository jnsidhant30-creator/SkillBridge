"use strict";
// src/searchFunctions.ts
// Firebase Callable functions for Phase 22 search & discovery.
// All functions enforce authentication and role-based access.
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchMentors = exports.searchSkills = exports.searchOpportunities = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const db = admin.firestore();
/** Helper to verify auth, authoritative role, and APPROVED non-suspended account status. */
async function assertAuth(context, allowedRoles) {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const uid = context.auth.uid;
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
        throw new functions.https.HttpsError('permission-denied', 'Authoritative user profile not found.');
    }
    const userData = userSnap.data() || {};
    const authoritativeRole = userData.role;
    if (!allowedRoles.includes(authoritativeRole)) {
        throw new functions.https.HttpsError('permission-denied', `Role ${authoritativeRole || 'UNKNOWN'} not allowed for this operation.`);
    }
    if (userData.approvalStatus !== 'APPROVED' ||
        userData.status === 'SUSPENDED' ||
        userData.status === 'DEACTIVATED') {
        throw new functions.https.HttpsError('permission-denied', 'Account must be approved and active before accessing search endpoints.');
    }
    return uid;
}
function sanitizeMentorProjection(docSnap) {
    const raw = docSnap.data() || {};
    const displayName = String(raw.displayName || raw.fullName || raw.name || 'Mentor');
    const name = String(raw.name || raw.displayName || raw.fullName || 'Mentor');
    const projection = {
        id: docSnap.id,
        name,
        displayName,
        isMentor: true,
    };
    if (typeof raw.title === 'string' && raw.title.trim())
        projection.title = raw.title.trim();
    if (typeof raw.bio === 'string' && raw.bio.trim())
        projection.bio = raw.bio.trim();
    if (typeof raw.rating === 'number' && !Number.isNaN(raw.rating))
        projection.rating = raw.rating;
    if (typeof raw.sessionsCompleted === 'number' && !Number.isNaN(raw.sessionsCompleted)) {
        projection.sessionsCompleted = raw.sessionsCompleted;
    }
    if (typeof raw.industryName === 'string' && raw.industryName.trim()) {
        projection.industryName = raw.industryName.trim();
    }
    if (Array.isArray(raw.skillTags)) {
        projection.skillTags = raw.skillTags.filter((tag) => typeof tag === 'string');
    }
    if (typeof raw.profilePhotoUrl === 'string' && /^https?:\/\//i.test(raw.profilePhotoUrl)) {
        projection.profilePhotoUrl = raw.profilePhotoUrl;
    }
    return projection;
}
function isMentorEligibleAndOptedIn(raw) {
    if (raw.isMentor !== true)
        return false;
    const accountStatus = String(raw.status || 'ACTIVE').toUpperCase();
    if (accountStatus === 'SUSPENDED' || accountStatus === 'DEACTIVATED' || accountStatus === 'REJECTED') {
        return false;
    }
    return (raw.mentorOptIn === true ||
        raw.shareWithRecruiters === true ||
        raw.isPublicMentor === true);
}
async function enforceSearchRateLimit(uid, scope, maxCallsPerMin = 30) {
    const rateRef = db.collection('searchRateLimits').doc(`${scope}_${uid}`);
    await db.runTransaction(async (tx) => {
        const doc = await tx.get(rateRef);
        const now = Date.now();
        const minute = Math.floor(now / 60000);
        const data = doc.exists ? doc.data() : {};
        const count = (data[minute] || 0) + 1;
        if (count > maxCallsPerMin) {
            throw new functions.https.HttpsError('resource-exhausted', `Search rate limit exceeded (${maxCallsPerMin} calls/min).`);
        }
        tx.set(rateRef, { [minute]: count }, { merge: true });
    });
}
/** Search Opportunities – enforces rate limit before query; available to approved authenticated users. */
exports.searchOpportunities = functions.https.onCall(async (data, context) => {
    const uid = await assertAuth(context, ['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN']);
    await enforceSearchRateLimit(uid, 'opportunities', 30);
    const pageSize = Math.min(Number(data.pageSize) || 20, 50);
    const pageToken = data.pageToken;
    let query = db.collection('opportunities').where('status', '==', 'PUBLISHED');
    if (data.industryId)
        query = query.where('industryId', '==', data.industryId);
    if (data.role)
        query = query.where('type', '==', data.role);
    if (data.skillTags && Array.isArray(data.skillTags))
        query = query.where('skillTags', 'array-contains-any', data.skillTags.slice(0, 10));
    if (data.remote !== undefined)
        query = query.where('remote', '==', !!data.remote);
    if (pageToken) {
        const lastDoc = await db.collection('opportunities').doc(pageToken).get();
        if (lastDoc.exists)
            query = query.startAfter(lastDoc);
    }
    const snap = await query.limit(pageSize).get();
    const results = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    const nextPageToken = snap.size === pageSize ? snap.docs[snap.docs.length - 1].id : undefined;
    return { results, nextPageToken };
});
/** Search Skills – enforces rate limit before query; returns skill catalog entries. */
exports.searchSkills = functions.https.onCall(async (data, context) => {
    const uid = await assertAuth(context, ['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN']);
    await enforceSearchRateLimit(uid, 'skills', 30);
    const pageSize = Math.min(Number(data.pageSize) || 20, 50);
    const pageToken = data.pageToken;
    let query = db.collection('skillCatalog');
    if (data.name) {
        const prefix = data.name.toLowerCase();
        query = query.where('name_lower', '>=', prefix).where('name_lower', '<=', prefix + '\uf8ff');
    }
    if (data.tags && Array.isArray(data.tags))
        query = query.where('tags', 'array-contains-any', data.tags.slice(0, 10));
    if (pageToken) {
        const lastDoc = await db.collection('skillCatalog').doc(pageToken).get();
        if (lastDoc.exists)
            query = query.startAfter(lastDoc);
    }
    const snap = await query.limit(pageSize).get();
    const results = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const nextPageToken = snap.size === pageSize ? snap.docs[snap.docs.length - 1].id : undefined;
    return { results, nextPageToken };
});
/** Search Mentors – enforces rate limit before query, requires active opt-in, and returns allowlisted fields only. */
exports.searchMentors = functions.https.onCall(async (data, context) => {
    const uid = await assertAuth(context, ['STUDENT', 'INDUSTRY', 'INSTITUTION', 'ADMIN']);
    await enforceSearchRateLimit(uid, 'mentors', 30);
    const pageSize = Math.min(Number(data.pageSize) || 20, 50);
    const pageToken = data.pageToken;
    let query = db.collection('students').where('isMentor', '==', true);
    if (data.industryId)
        query = query.where('industryId', '==', data.industryId);
    if (data.skillTags && Array.isArray(data.skillTags))
        query = query.where('skillTags', 'array-contains-any', data.skillTags.slice(0, 10));
    if (pageToken) {
        const lastDoc = await db.collection('students').doc(pageToken).get();
        if (lastDoc.exists)
            query = query.startAfter(lastDoc);
    }
    const snap = await query.limit(pageSize).get();
    const eligibleDocs = snap.docs.filter((d) => isMentorEligibleAndOptedIn(d.data() || {}));
    const results = eligibleDocs.map((d) => sanitizeMentorProjection(d));
    const nextPageToken = snap.size === pageSize ? snap.docs[snap.docs.length - 1].id : undefined;
    return { results, nextPageToken };
});
//# sourceMappingURL=searchFunctions.js.map
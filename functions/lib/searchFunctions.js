"use strict";
// src/searchFunctions.ts
// Firebase Callable functions for Phase 22 search & discovery.
// All functions enforce authentication and role-based access.
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchMentors = exports.searchSkills = exports.searchOpportunities = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const db = admin.firestore();
/** Helper to verify auth and role. */
function assertAuth(context, allowedRoles) {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }
    const role = context.auth.token?.role;
    if (!allowedRoles.includes(role)) {
        throw new functions.https.HttpsError('permission-denied', `Role ${role} not allowed for this operation.`);
    }
    return context.auth.uid;
}
/** Search Opportunities – available to all authenticated users. */
exports.searchOpportunities = functions.https.onCall(async (data, context) => {
    const uid = assertAuth(context, ['STUDENT', 'INDUSTRY', 'INSTITUTION']);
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
    const rateRef = db.collection('searchRateLimits').doc(uid);
    await db.runTransaction(async (tx) => {
        const doc = await tx.get(rateRef);
        const now = Date.now();
        const minute = Math.floor(now / 60000);
        const data = doc.exists ? doc.data() : {};
        const count = (data[minute] || 0) + 1;
        if (count > 30) {
            throw new functions.https.HttpsError('resource-exhausted', 'Search rate limit exceeded (30 calls/min).');
        }
        tx.set(rateRef, { [minute]: count }, { merge: true });
    });
    return { results, nextPageToken };
});
/** Search Skills – returns skill catalog entries. */
exports.searchSkills = functions.https.onCall(async (data, context) => {
    assertAuth(context, ['STUDENT', 'INDUSTRY', 'INSTITUTION']);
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
/** Search Mentors – returns student profiles flagged as mentors. */
exports.searchMentors = functions.https.onCall(async (data, context) => {
    assertAuth(context, ['STUDENT', 'INDUSTRY', 'INSTITUTION']);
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
    const results = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const nextPageToken = snap.size === pageSize ? snap.docs[snap.docs.length - 1].id : undefined;
    return { results, nextPageToken };
});
//# sourceMappingURL=searchFunctions.js.map
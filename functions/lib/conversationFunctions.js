"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reportMessage = exports.getMessages = exports.listConversations = exports.markConversationRead = exports.sendMessage = exports.startConversation = void 0;
/**
 * Phase 21 — Secure Real-Time Collaboration & Messaging Cloud Functions
 *
 * Server-authoritative conversation and message management.
 * All conversation creation requires a legitimate existing relationship.
 * Supported types: MENTORSHIP | APPLICATION | RECRUITMENT | FACULTY_COLLABORATION
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const firestore_1 = require("firebase-admin/firestore");
const db = admin.firestore();
const VALID_CONVERSATION_TYPES = [
    'MENTORSHIP', 'APPLICATION', 'RECRUITMENT', 'FACULTY_COLLABORATION',
];
const ALLOWED_ATTACHMENT_TYPES = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpg',
    'image/jpeg',
];
const MAX_MESSAGE_LENGTH = 5000;
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024; // 10 MB
const ATTACHMENT_PATH_RE = /^messageAttachments\/([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)$/;
async function assertApprovedMessagingUser(uid) {
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
        throw new functions.https.HttpsError('permission-denied', 'Authoritative user record not found.');
    }
    const userData = userSnap.data() || {};
    const status = String(userData.status || 'ACTIVE').toUpperCase();
    if (userData.approvalStatus !== 'APPROVED' ||
        status === 'SUSPENDED' ||
        status === 'DEACTIVATED' ||
        status === 'REJECTED') {
        throw new functions.https.HttpsError('permission-denied', 'Account must be approved and active to access messaging.');
    }
}
function getDefaultStorageBucket() {
    const bucketName = process.env.FIREBASE_STORAGE_BUCKET ||
        (process.env.GCLOUD_PROJECT ? `${process.env.GCLOUD_PROJECT}.appspot.com` : undefined);
    return bucketName ? admin.storage().bucket(bucketName) : admin.storage().bucket();
}
// ---------------------------------------------------------------------------
// Bounded Rate Limiter (server-side, per-function, bounded Map)
// ---------------------------------------------------------------------------
const rateLimitMaps = {};
const RATE_LIMIT_MAX_ENTRIES = 10000;
function checkRateLimit(functionName, uid, maxCalls, windowMs) {
    if (!rateLimitMaps[functionName]) {
        rateLimitMaps[functionName] = new Map();
    }
    const limiter = rateLimitMaps[functionName];
    const now = Date.now();
    const entry = limiter.get(uid);
    if (entry && (now - entry.windowStart) < windowMs) {
        if (entry.count >= maxCalls) {
            throw new functions.https.HttpsError('resource-exhausted', 'Rate limit exceeded. Please wait before trying again.');
        }
        entry.count++;
    }
    else {
        // Bound the map size to prevent unbounded growth
        if (limiter.size >= RATE_LIMIT_MAX_ENTRIES) {
            // Evict oldest entries
            const keysIter = limiter.keys();
            for (let i = 0; i < 1000; i++) {
                const k = keysIter.next();
                if (k.done)
                    break;
                limiter.delete(k.value);
            }
        }
        limiter.set(uid, { count: 1, windowStart: now });
    }
}
// ---------------------------------------------------------------------------
// Relationship Validators
// ---------------------------------------------------------------------------
/**
 * Validates a MENTORSHIP relationship between student and industry.
 * Checks the mentorshipRequests collection for an ACCEPTED request.
 */
async function validateMentorshipRelationship(callerUid, participantUid, relationshipId) {
    const reqRef = db.collection('mentorshipRequests').doc(relationshipId);
    const reqSnap = await reqRef.get();
    if (!reqSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Mentorship relationship not found.');
    }
    const data = reqSnap.data() || {};
    if (data.status !== 'ACCEPTED' && data.status !== 'COMPLETED') {
        throw new functions.https.HttpsError('failed-precondition', 'Mentorship must be in ACCEPTED or COMPLETED status to start a conversation.');
    }
    const participants = [callerUid, participantUid].sort();
    const mentorshipParticipants = [data.studentId, data.industryId].sort();
    if (participants[0] !== mentorshipParticipants[0] || participants[1] !== mentorshipParticipants[1]) {
        throw new functions.https.HttpsError('permission-denied', 'Participants do not match the mentorship relationship.');
    }
    return { studentId: data.studentId, industryId: data.industryId };
}
/**
 * Validates an APPLICATION relationship between student and industry.
 */
async function validateApplicationRelationship(callerUid, participantUid, relationshipId) {
    const appRef = db.collection('applications').doc(relationshipId);
    const appSnap = await appRef.get();
    if (!appSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Application not found.');
    }
    const data = appSnap.data() || {};
    const participants = [callerUid, participantUid].sort();
    const appParticipants = [data.studentId, data.industryId].sort();
    if (participants[0] !== appParticipants[0] || participants[1] !== appParticipants[1]) {
        throw new functions.https.HttpsError('permission-denied', 'Participants do not match the application relationship.');
    }
    return { studentId: data.studentId, industryId: data.industryId };
}
/**
 * Validates a RECRUITMENT relationship (industry owns the opportunity/application).
 */
async function validateRecruitmentRelationship(callerUid, participantUid, relationshipId) {
    // Recruitment uses the same application document
    return validateApplicationRelationship(callerUid, participantUid, relationshipId);
}
/**
 * Validates a FACULTY_COLLABORATION relationship between institution and industry.
 */
async function validateFacultyCollaborationRelationship(callerUid, participantUid, relationshipId) {
    const collabRef = db.collection('facultyCollaborations').doc(relationshipId);
    const collabSnap = await collabRef.get();
    if (!collabSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Faculty collaboration not found.');
    }
    const data = collabSnap.data() || {};
    const participants = [callerUid, participantUid].sort();
    const collabParticipants = [data.institutionId, data.industryId || ''].sort();
    if (!data.industryId) {
        throw new functions.https.HttpsError('failed-precondition', 'Faculty collaboration does not have an associated industry partner.');
    }
    if (participants[0] !== collabParticipants[0] || participants[1] !== collabParticipants[1]) {
        throw new functions.https.HttpsError('permission-denied', 'Participants do not match the faculty collaboration relationship.');
    }
    return { institutionId: data.institutionId, industryId: data.industryId };
}
// ---------------------------------------------------------------------------
// 1. startConversation — Server-Authoritative Conversation Creation
// ---------------------------------------------------------------------------
exports.startConversation = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
    }
    const callerUid = context.auth.uid;
    await assertApprovedMessagingUser(callerUid);
    checkRateLimit('startConversation', callerUid, 10, 60000);
    const { participantUid, type, relationshipId } = data ?? {};
    if (!participantUid || typeof participantUid !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'participantUid is required.');
    }
    if (participantUid === callerUid) {
        throw new functions.https.HttpsError('invalid-argument', 'Cannot create a conversation with yourself.');
    }
    if (!type || !VALID_CONVERSATION_TYPES.includes(type)) {
        throw new functions.https.HttpsError('invalid-argument', `type must be one of: ${VALID_CONVERSATION_TYPES.join(', ')}.`);
    }
    if (!relationshipId || typeof relationshipId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'relationshipId is required.');
    }
    // Validate relationship based on conversation type
    let title = '';
    if (type === 'MENTORSHIP') {
        const rel = await validateMentorshipRelationship(callerUid, participantUid, relationshipId);
        title = 'Mentorship Conversation';
    }
    else if (type === 'APPLICATION') {
        const rel = await validateApplicationRelationship(callerUid, participantUid, relationshipId);
        title = 'Application Discussion';
    }
    else if (type === 'RECRUITMENT') {
        const rel = await validateRecruitmentRelationship(callerUid, participantUid, relationshipId);
        title = 'Recruitment Discussion';
    }
    else if (type === 'FACULTY_COLLABORATION') {
        const rel = await validateFacultyCollaborationRelationship(callerUid, participantUid, relationshipId);
        title = 'Faculty Collaboration';
    }
    // Deterministic conversation ID: type + sorted participants
    const sortedParticipants = [callerUid, participantUid].sort();
    const convoId = `${type}_${sortedParticipants.join('_')}`;
    const convoRef = db.collection('conversations').doc(convoId);
    // Check if conversation already exists — return it
    const existingSnap = await convoRef.get();
    if (existingSnap.exists) {
        return { success: true, conversationId: convoId, existing: true };
    }
    const now = firestore_1.FieldValue.serverTimestamp();
    const participantIds = sortedParticipants;
    await convoRef.set({
        id: convoId,
        type,
        participantIds,
        relationshipId,
        title: (data.title && typeof data.title === 'string') ? data.title.trim().slice(0, 200) : title,
        createdAt: now,
        updatedAt: now,
        lastMessageAt: null,
        lastMessagePreview: null,
        createdBy: callerUid,
        // Per-participant read state: last read timestamp
        readState: {
            [participantIds[0]]: null,
            [participantIds[1]]: null,
        },
    });
    // Audit log
    await db.collection('auditLogs').add({
        action: 'CREATE_CONVERSATION',
        conversationId: convoId,
        type,
        relationshipId,
        participants: participantIds,
        createdBy: callerUid,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true, conversationId: convoId, existing: false };
});
// ---------------------------------------------------------------------------
// 2. sendMessage — Server-Authoritative Message Sending
// ---------------------------------------------------------------------------
exports.sendMessage = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
    }
    const senderId = context.auth.uid;
    await assertApprovedMessagingUser(senderId);
    checkRateLimit('sendMessage', senderId, 30, 60000);
    const { conversationId, text, attachment } = data ?? {};
    if (!conversationId || typeof conversationId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'conversationId is required.');
    }
    // Validate text
    const trimmedText = (typeof text === 'string') ? text.trim() : '';
    if (!trimmedText && !attachment) {
        throw new functions.https.HttpsError('invalid-argument', 'Message must contain text or an attachment.');
    }
    if (trimmedText.length > MAX_MESSAGE_LENGTH) {
        throw new functions.https.HttpsError('invalid-argument', `Message text exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters.`);
    }
    // Validate attachment metadata if provided
    let validatedAttachment = null;
    if (attachment) {
        if (typeof attachment !== 'object') {
            throw new functions.https.HttpsError('invalid-argument', 'Attachment must be an object.');
        }
        const { name, storagePath, contentType, size } = attachment;
        if (!name || typeof name !== 'string') {
            throw new functions.https.HttpsError('invalid-argument', 'Attachment name is required.');
        }
        if (!storagePath || typeof storagePath !== 'string') {
            throw new functions.https.HttpsError('invalid-argument', 'Attachment storagePath is required.');
        }
        if (!contentType || !ALLOWED_ATTACHMENT_TYPES.includes(contentType)) {
            throw new functions.https.HttpsError('invalid-argument', `Attachment type "${contentType}" is not allowed. Allowed: ${ALLOWED_ATTACHMENT_TYPES.join(', ')}.`);
        }
        if (typeof size !== 'number' || size <= 0 || size > MAX_ATTACHMENT_SIZE) {
            throw new functions.https.HttpsError('invalid-argument', `Attachment size must be between 1 byte and ${MAX_ATTACHMENT_SIZE / (1024 * 1024)} MB.`);
        }
        const cleanStoragePath = storagePath.trim();
        const pathMatch = cleanStoragePath.match(ATTACHMENT_PATH_RE);
        if (!pathMatch || cleanStoragePath.includes('..') || pathMatch[1] !== conversationId) {
            throw new functions.https.HttpsError('invalid-argument', 'Attachment storagePath must match messageAttachments/{conversationId}/{messageId}/{fileName}.');
        }
        // Verify attachment object exists in Storage with authorized metadata
        const bucket = getDefaultStorageBucket();
        const file = bucket.file(cleanStoragePath);
        const [exists] = await file.exists();
        if (!exists) {
            throw new functions.https.HttpsError('not-found', 'Attachment object does not exist in Storage for this conversation.');
        }
        const [objectMeta] = await file.getMetadata();
        const storedContentType = String(objectMeta?.contentType || '');
        const storedSize = Number(objectMeta?.size || 0);
        if (!ALLOWED_ATTACHMENT_TYPES.includes(storedContentType)) {
            throw new functions.https.HttpsError('invalid-argument', `Stored attachment contentType "${storedContentType}" is not allowed.`);
        }
        if (!Number.isFinite(storedSize) || storedSize <= 0 || storedSize > MAX_ATTACHMENT_SIZE) {
            throw new functions.https.HttpsError('invalid-argument', 'Stored attachment size exceeds allowed limits.');
        }
        validatedAttachment = {
            name: name.trim().slice(0, 255),
            storagePath: cleanStoragePath,
            contentType: storedContentType,
            size: storedSize,
        };
    }
    // Verify conversation exists and sender is a participant
    const convoRef = db.collection('conversations').doc(conversationId);
    const convoSnap = await convoRef.get();
    if (!convoSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Conversation does not exist.');
    }
    const convoData = convoSnap.data() || {};
    const participantIds = convoData.participantIds || [];
    if (!participantIds.includes(senderId)) {
        throw new functions.https.HttpsError('permission-denied', 'You are not a participant in this conversation.');
    }
    // Create message
    const messageId = db.collection('_ids').doc().id;
    const now = firestore_1.FieldValue.serverTimestamp();
    const messageDoc = {
        id: messageId,
        senderId,
        text: trimmedText || null,
        attachment: validatedAttachment,
        createdAt: now,
        updatedAt: now,
    };
    const msgRef = convoRef.collection('messages').doc(messageId);
    const preview = trimmedText
        ? trimmedText.slice(0, 100)
        : (validatedAttachment ? `📎 ${validatedAttachment.name}` : '');
    // Batch: write message + update conversation metadata
    const batch = db.batch();
    batch.set(msgRef, messageDoc);
    batch.update(convoRef, {
        lastMessageAt: now,
        lastMessagePreview: preview,
        updatedAt: now,
    });
    await batch.commit();
    // Server-authoritative notification for other participant(s)
    const recipientIds = participantIds.filter((pid) => pid !== senderId);
    for (const recipientId of recipientIds) {
        try {
            // Deterministic notification ID to prevent duplicates on retry
            const notifId = `notif_msg_${messageId}_${recipientId}`;
            await db.collection('notifications').doc(notifId).set({
                id: notifId,
                recipientId,
                userId: recipientId,
                type: 'MESSAGE',
                title: 'New Message',
                message: preview ? `New message: "${preview}"` : 'You have a new message.',
                entityType: 'CONVERSATION',
                entityId: conversationId,
                actionUrl: '',
                isRead: false,
                read: false,
                createdAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true });
        }
        catch (notifErr) {
            console.warn('[sendMessage] Notification dispatch notice:', notifErr);
        }
    }
    return { success: true, messageId };
});
// ---------------------------------------------------------------------------
// 3. markConversationRead — Participant-Specific Read State
// ---------------------------------------------------------------------------
exports.markConversationRead = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
    }
    const uid = context.auth.uid;
    await assertApprovedMessagingUser(uid);
    const { conversationId } = data ?? {};
    if (!conversationId || typeof conversationId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'conversationId is required.');
    }
    const convoRef = db.collection('conversations').doc(conversationId);
    const convoSnap = await convoRef.get();
    if (!convoSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Conversation not found.');
    }
    const convoData = convoSnap.data() || {};
    if (!convoData.participantIds?.includes(uid)) {
        throw new functions.https.HttpsError('permission-denied', 'You are not a participant in this conversation.');
    }
    // Update per-participant read state timestamp
    await convoRef.update({
        [`readState.${uid}`]: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true };
});
// ---------------------------------------------------------------------------
// 4. listConversations — Paginated Conversation List for Caller
// ---------------------------------------------------------------------------
exports.listConversations = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
    }
    const uid = context.auth.uid;
    await assertApprovedMessagingUser(uid);
    const { limit: reqLimit = 20, startAfter } = data ?? {};
    const pageLimit = Math.min(Math.max(Number(reqLimit) || 20, 1), 50);
    let q = db.collection('conversations')
        .where('participantIds', 'array-contains', uid)
        .orderBy('updatedAt', 'desc')
        .limit(pageLimit);
    if (startAfter && typeof startAfter === 'string') {
        const startDoc = await db.collection('conversations').doc(startAfter).get();
        if (startDoc.exists) {
            q = q.startAfter(startDoc);
        }
    }
    const snap = await q.get();
    const conversations = snap.docs.map((d) => {
        const cData = d.data();
        return {
            id: d.id,
            type: cData.type,
            participantIds: cData.participantIds,
            relationshipId: cData.relationshipId,
            title: cData.title,
            lastMessageAt: cData.lastMessageAt,
            lastMessagePreview: cData.lastMessagePreview,
            updatedAt: cData.updatedAt,
            createdAt: cData.createdAt,
            readState: cData.readState || {},
        };
    });
    return { conversations };
});
// ---------------------------------------------------------------------------
// 5. getMessages — Paginated Messages for a Conversation
// ---------------------------------------------------------------------------
exports.getMessages = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
    }
    const uid = context.auth.uid;
    await assertApprovedMessagingUser(uid);
    const { conversationId, limit: reqLimit = 50, beforeMessageId } = data ?? {};
    if (!conversationId || typeof conversationId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'conversationId is required.');
    }
    const convoRef = db.collection('conversations').doc(conversationId);
    const convoSnap = await convoRef.get();
    if (!convoSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Conversation not found.');
    }
    if (!convoSnap.data()?.participantIds?.includes(uid)) {
        throw new functions.https.HttpsError('permission-denied', 'You are not a participant in this conversation.');
    }
    const pageLimit = Math.min(Math.max(Number(reqLimit) || 50, 1), 100);
    let q = convoRef.collection('messages')
        .orderBy('createdAt', 'desc')
        .limit(pageLimit);
    if (beforeMessageId && typeof beforeMessageId === 'string') {
        const cursorDoc = await convoRef.collection('messages').doc(beforeMessageId).get();
        if (cursorDoc.exists) {
            q = q.startAfter(cursorDoc);
        }
    }
    const msgsSnap = await q.get();
    // Return in chronological order (oldest first)
    const messages = msgsSnap.docs.map((d) => d.data()).reverse();
    return { messages };
});
// ---------------------------------------------------------------------------
// 6. reportMessage — Moderation Report for a Message
// ---------------------------------------------------------------------------
exports.reportMessage = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
    }
    const reporterId = context.auth.uid;
    await assertApprovedMessagingUser(reporterId);
    checkRateLimit('reportMessage', reporterId, 5, 300000); // 5 reports per 5 min
    const { conversationId, messageId, reason } = data ?? {};
    if (!conversationId || typeof conversationId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'conversationId is required.');
    }
    if (!messageId || typeof messageId !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'messageId is required.');
    }
    if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
        throw new functions.https.HttpsError('invalid-argument', 'A reason of at least 5 characters is required.');
    }
    // Verify reporter is a participant
    const convoRef = db.collection('conversations').doc(conversationId);
    const convoSnap = await convoRef.get();
    if (!convoSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Conversation not found.');
    }
    if (!convoSnap.data()?.participantIds?.includes(reporterId)) {
        throw new functions.https.HttpsError('permission-denied', 'You are not a participant in this conversation.');
    }
    // Verify message exists
    const msgRef = convoRef.collection('messages').doc(messageId);
    const msgSnap = await msgRef.get();
    if (!msgSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'Message not found.');
    }
    // Create moderation report
    const reportId = `modrpt_${messageId}_${reporterId}`;
    await db.collection('moderationReports').doc(reportId).set({
        id: reportId,
        reporterId,
        conversationId,
        messageId,
        reason: reason.trim().slice(0, 1000),
        status: 'PENDING',
        createdAt: firestore_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    // Audit log
    await db.collection('auditLogs').add({
        action: 'REPORT_MESSAGE',
        conversationId,
        messageId,
        reporterId,
        timestamp: firestore_1.FieldValue.serverTimestamp(),
    });
    return { success: true, reportId };
});
//# sourceMappingURL=conversationFunctions.js.map
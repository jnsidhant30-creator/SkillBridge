"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncIndustryDirectoryOnWrite = exports.syncInstitutionDirectoryOnWrite = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const directoryProjectionUtils_1 = require("./directoryProjectionUtils");
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();
async function syncDirectoryProjection(collectionName, docId, projection) {
    const ref = db.collection(collectionName).doc(docId);
    if (!projection) {
        const existing = await ref.get();
        if (existing.exists) {
            await ref.delete();
        }
        return;
    }
    // Replace entire projection document so stripped private/optional fields are never retained.
    await ref.set(projection);
}
exports.syncInstitutionDirectoryOnWrite = functions.firestore
    .document('institutions/{institutionId}')
    .onWrite(async (change, context) => {
    const institutionId = context.params.institutionId;
    const afterData = change.after.exists ? change.after.data() : null;
    const projection = (0, directoryProjectionUtils_1.buildInstitutionDirectoryProjection)(institutionId, afterData);
    await syncDirectoryProjection('institutionDirectory', institutionId, projection);
});
exports.syncIndustryDirectoryOnWrite = functions.firestore
    .document('industries/{industryId}')
    .onWrite(async (change, context) => {
    const industryId = context.params.industryId;
    const afterData = change.after.exists ? change.after.data() : null;
    const projection = (0, directoryProjectionUtils_1.buildIndustryDirectoryProjection)(industryId, afterData);
    await syncDirectoryProjection('industryDirectory', industryId, projection);
});
//# sourceMappingURL=directoryProjection.js.map
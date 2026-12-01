import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import {
  buildIndustryDirectoryProjection,
  buildInstitutionDirectoryProjection,
  DirectoryRecord,
} from './directoryProjectionUtils';

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

async function syncDirectoryProjection(
  collectionName: 'institutionDirectory' | 'industryDirectory',
  docId: string,
  projection: DirectoryRecord | null
): Promise<void> {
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

export const syncInstitutionDirectoryOnWrite = functions.firestore
  .document('institutions/{institutionId}')
  .onWrite(async (change, context) => {
    const institutionId = context.params.institutionId;
    const afterData = change.after.exists ? (change.after.data() as DirectoryRecord) : null;
    const projection = buildInstitutionDirectoryProjection(institutionId, afterData);
    await syncDirectoryProjection('institutionDirectory', institutionId, projection);
  });

export const syncIndustryDirectoryOnWrite = functions.firestore
  .document('industries/{industryId}')
  .onWrite(async (change, context) => {
    const industryId = context.params.industryId;
    const afterData = change.after.exists ? (change.after.data() as DirectoryRecord) : null;
    const projection = buildIndustryDirectoryProjection(industryId, afterData);
    await syncDirectoryProjection('industryDirectory', industryId, projection);
  });

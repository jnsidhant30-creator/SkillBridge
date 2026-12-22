import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import { FieldValue } from 'firebase-admin/firestore';
import { SeasonStatus, Season } from './types';

import { requireAdmin } from './index';

const db = admin.firestore();

// ---------------------------------------------------------------------------
// ADMIN: SEASONS (Defense-in-depth; not exported from index.ts)
// ---------------------------------------------------------------------------

export const adminCreateSeason = functions.https.onCall(async (data: { name: string, description: string, startAt: string, endAt: string, rewards?: any, theme?: string }, context) => {
  await requireAdmin(context);

  const newSeason: Season = {
    name: data.name,
    description: data.description,
    theme: data.theme || 'default',
    startAt: new Date(data.startAt),
    endAt: new Date(data.endAt),
    status: 'upcoming',
    rewards: data.rewards || {},
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  const docRef = await db.collection('seasons').add(newSeason);
  return { id: docRef.id, ...newSeason };
});

export const adminUpdateSeasonStatus = functions.https.onCall(async (data: { seasonId: string, status: SeasonStatus }, context) => {
  await requireAdmin(context);

  const { seasonId, status } = data;
  const seasonRef = db.collection('seasons').doc(seasonId);

  await db.runTransaction(async (transaction) => {
    const seasonDoc = await transaction.get(seasonRef);
    if (!seasonDoc.exists) throw new functions.https.HttpsError('not-found', 'Season not found.');

    const seasonData = seasonDoc.data() as Season;

    // If active, ensure no other season is active
    if (status === 'active' && seasonData.status !== 'active') {
      const activeSnaps = await transaction.get(db.collection('seasons').where('status', '==', 'active'));
      activeSnaps.forEach(doc => {
        if (doc.id !== seasonId) {
          transaction.update(doc.ref, { status: 'completed', updatedAt: FieldValue.serverTimestamp() });
        }
      });
    }

    transaction.update(seasonRef, {
      status,
      updatedAt: FieldValue.serverTimestamp()
    });
  });

  return { success: true };
});

// ---------------------------------------------------------------------------
// TITLES: EQUIP TITLE
// ---------------------------------------------------------------------------

export const setActiveTitle = functions.https.onCall(async (data: { titleId: string | null }, context) => {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
  
  const { titleId } = data;
  const userId = context.auth.uid;
  
  const userRef = db.collection('users').doc(userId);
  
  await db.runTransaction(async (transaction) => {
    const userDoc = await transaction.get(userRef);
    if (!userDoc.exists) throw new functions.https.HttpsError('not-found', 'User not found.');
    
    const profile = userDoc.data()!;
    if (
      profile.approvalStatus !== 'APPROVED' ||
      ['SUSPENDED', 'DEACTIVATED', 'REJECTED'].includes(String(profile.status || 'ACTIVE').toUpperCase())
    ) {
      throw new functions.https.HttpsError('permission-denied', 'Account is not active.');
    }
    const unlockedTitles = profile.unlockedTitles || [];
    
    if (titleId !== null && !unlockedTitles.includes(titleId)) {
      throw new functions.https.HttpsError('invalid-argument', 'Title not unlocked.');
    }
    
    transaction.update(userRef, {
      activeTitleId: titleId,
      updatedAt: FieldValue.serverTimestamp()
    });
  });

  return { success: true };
});

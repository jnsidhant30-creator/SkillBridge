import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';

// Try default credentials or look for a file
const app = initializeApp();
const db = getFirestore(app);

async function approveUser(email) {
  const usersRef = db.collection('users');
  const snapshot = await usersRef.where('email', '==', email).get();
  if (snapshot.empty) {
    console.log('No matching documents.');
    return;
  }
  for (const doc of snapshot.docs) {
    await doc.ref.update({ approvalStatus: 'APPROVED' });
    console.log(`Approved user ${doc.id}`);
  }
}

approveUser(process.argv[2]).then(() => process.exit(0)).catch(console.error);

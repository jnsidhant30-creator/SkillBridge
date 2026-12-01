import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';

const serviceAccount = JSON.parse(readFileSync('../firebase-service-account-key.json', 'utf8'));

initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

async function inspect() {
  const snap = await db.collection('institutionDirectory').limit(2).get();
  if (snap.empty) {
    console.log('Collection institutionDirectory is empty or does not exist!');
    return;
  }
  
  snap.forEach(doc => {
    console.log('Doc ID:', doc.id);
    const data = doc.data();
    console.log('Keys:', Object.keys(data).join(', '));
    if (data.verificationStatus) {
      console.log('verificationStatus:', data.verificationStatus);
    }
    if (data.status) {
      console.log('status:', data.status);
    }
    if (data.approvalStatus) {
      console.log('approvalStatus:', data.approvalStatus);
    }
  });
}

inspect().catch(console.error);

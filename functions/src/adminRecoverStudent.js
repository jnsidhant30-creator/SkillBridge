const admin = require('firebase-admin');

// Initialize Admin SDK (uses Application Default Credentials)
admin.initializeApp({
  projectId: process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID,
});

// UID for student.test@skillbridge.dev (from accounts export)
const uid = 'kFF23QHKWaP59Y7snZp3KLsgOlF3';

async function recover() {
  // 1️⃣ Assign custom claim role = STUDENT
  await admin.auth().setCustomUserClaims(uid, { role: 'STUDENT' });
  console.log('✅ Custom claim role=STUDENT set for UID', uid);

  // 2️⃣ Ensure minimal student profile exists (merge to avoid overwriting)
  const db = admin.firestore();
  const profile = {
    fullName: 'SkillBridge Test Student',
    email: 'student.test@skillbridge.dev',
    degree: 'B.Tech',
    branch: 'Computer Science and Engineering',
    graduationYear: 2026,
    location: 'Jaipur',
    interests: ['Web Development', 'Artificial Intelligence', 'Software Engineering'],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  await db.collection('students').doc(uid).set(profile, { merge: true });
  console.log('✅ Student document ensured in Firestore');

  // 3️⃣ Verify custom claim via Admin SDK
  const userRecord = await admin.auth().getUser(uid);
  console.log('✅ Retrieved user custom claims:', userRecord.customClaims);

  // 4️⃣ Verify Firestore document exists
  const snap = await db.collection('students').doc(uid).get();
  console.log('✅ Firestore student document exists:', snap.exists);
}

recover().catch(err => {
  console.error('❌ Recovery error:', err);
});

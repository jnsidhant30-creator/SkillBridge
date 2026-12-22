import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirestore, doc, setDoc, getDoc } from 'firebase/firestore';
import { firebaseConfig } from './src/lib/firebase';

async function main() {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const functions = getFunctions(app);
  const db = getFirestore(app);

  const email = process.env.SKILLBRIDGE_RECOVERY_EMAIL;
  const password = process.env.SKILLBRIDGE_RECOVERY_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'Set SKILLBRIDGE_RECOVERY_EMAIL and SKILLBRIDGE_RECOVERY_PASSWORD in the environment before running recovery.'
    );
  }

  const cred = await signInWithEmailAndPassword(auth, email, password);
  const uid = cred.user.uid;
  console.log('Signed in UID:', uid);

  // Call setUserRoleClaim for self-assignment (allowed for STUDENT)
  const setUserRoleClaim = httpsCallable(functions, 'setUserRoleClaim');
  const result = await setUserRoleClaim({ targetUid: uid, role: 'STUDENT' });
  console.log('setUserRoleClaim result:', result.data);

  // Ensure minimal student profile exists
  const studentRef = doc(db, 'students', uid);
  const profile = {
    fullName: 'SkillBridge Test Student',
    email: email,
    degree: 'B.Tech',
    branch: 'Computer Science and Engineering',
    graduationYear: 2026,
    location: 'Jaipur',
    interests: ['Web Development', 'Artificial Intelligence', 'Software Engineering'],
    createdAt: new Date().toISOString(),
  };
  await setDoc(studentRef, profile, { merge: true });
  console.log('Student profile written/merged.');

  // Refresh token to verify claim
  const tokenResult = await cred.user.getIdTokenResult(true);
  console.log('Refreshed custom claim role =', tokenResult.claims.role);

  // Verify Firestore doc presence
  const snap = await getDoc(studentRef);
  console.log('Firestore student document exists:', snap.exists());
}

main().catch(err => {
  console.error('Recovery script error:', err);
});

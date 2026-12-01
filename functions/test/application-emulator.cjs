// Run inside firebase emulators:exec with the demo project and local emulators.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const admin = require('firebase-admin');
const { initializeApp, deleteApp } = require('../../node_modules/firebase/app');
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword } = require('../../node_modules/firebase/auth');
const { getFirestore, connectFirestoreEmulator, doc, getDocFromServer, setDoc, terminate } = require('../../node_modules/firebase/firestore');
const { getFunctions, connectFunctionsEmulator, httpsCallable } = require('../../node_modules/firebase/functions');

async function main() {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
  const projectId = 'demo-skillbridge';
  admin.initializeApp({ projectId });
  const run = randomUUID();
  const clients = [];
  try {
    for (const role of ['INDUSTRY', 'STUDENT']) {
      const uid = role.toLowerCase() + '-' + run;
      const email = uid + '@example.test';
      const password = randomUUID();
      await admin.auth().createUser({uid, email, password});
      await admin.auth().setCustomUserClaims(uid, { role });
      await admin.firestore().doc('users/' + uid).set({role, approvalStatus: 'APPROVED'});
      const app = initializeApp({projectId, apiKey:'demo-key', appId:'demo-app'}, uid);
      const auth = getAuth(app);
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
      const db = getFirestore(app);
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      const fn = getFunctions(app);
      connectFunctionsEmulator(fn, '127.0.0.1', 5001);
      clients.push({ uid, app, db, fn });
      await signInWithEmailAndPassword(auth, email, password);
    }
    const [industry, student] = clients;
    const id = 'intern-' + run;
    await setDoc(doc(student.db, 'students', student.uid), {uid:student.uid, fullName:'Demo student', skills:[]});
    await setDoc(doc(industry.db, 'opportunities', id), {id, industryId:industry.uid, title:'Web Intern',
      companyName:'Demo company', status:'PUBLISHED', appliedCount:0, requiredSkills:[]});
    assert.equal((await getDocFromServer(doc(student.db,'opportunities',id))).data().status, 'PUBLISHED');
    const {data} = await httpsCallable(student.fn, 'createApplicationAuthoritative')({
      opportunityId:id, projectUrl:'https://example.org/portfolio'
    });
    const candidate = doc(industry.db,'applications',data.applicationId);
    assert.equal((await getDocFromServer(candidate)).data().projectUrl, 'https://example.org/portfolio');
    const advance = httpsCallable(industry.fn,'updateApplicationStatusAuthoritative');
    for (const requestedStatus of ['UNDER_REVIEW','SHORTLISTED']) {
      await advance({applicationId:data.applicationId, requestedStatus});
    }
    const result = (await getDocFromServer(doc(student.db,'applications',data.applicationId))).data();
    assert.deepEqual(result.statusHistory.map(h => h.status), ['APPLIED','UNDER_REVIEW','SHORTLISTED']);
    assert.equal(result.status, 'SHORTLISTED');
    console.log('PASS: separate signed-in clients published, applied with evidence, reviewed, shortlisted and read back student status.');
  } finally {
    for(const {db,app} of clients) { await terminate(db); await deleteApp(app); }
    await admin.app().delete();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });

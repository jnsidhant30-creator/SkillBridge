const { initializeApp, applicationDefault, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const fs = require('fs');
const path = require('path');

const explicitKeyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
  ? path.resolve(process.env.GOOGLE_APPLICATION_CREDENTIALS)
  : null;

if (explicitKeyPath && fs.existsSync(explicitKeyPath)) {
  const serviceAccount = require(explicitKeyPath);
  initializeApp({ credential: cert(serviceAccount) });
} else {
  initializeApp({ credential: applicationDefault() });
}

const db = getFirestore();

async function runAudit() {
  console.log('--- READ-ONLY FIRESTORE INSTITUTION AUDIT ---');
  try {
    const snapshot = await db.collection('institutionDirectory').get();
    console.log(`Total Firestore institutionDirectory documents: ${snapshot.size}`);

    const idMap = new Map();
    const nameMap = new Map();
    const aisheMap = new Map();

    const firestoreItems = [];

    snapshot.docs.forEach(doc => {
      const data = doc.data();
      const id = doc.id;
      firestoreItems.push({ id, ...data });

      // Track by AISHE
      if (data.aisheCode) {
        const ac = data.aisheCode.trim().toUpperCase();
        if (!aisheMap.has(ac)) aisheMap.set(ac, []);
        aisheMap.get(ac).push({ id, name: data.name, district: data.district });
      }

      // Track by Normalized Name
      const norm = (data.normalizedName || data.name || '').toLowerCase().trim();
      if (!nameMap.has(norm)) nameMap.set(norm, []);
      nameMap.get(norm).push({ id, aishe: data.aisheCode, district: data.district });
    });

    // 1. Duplicate AISHE in Firestore
    const duplicateAishe = [];
    for (const [code, list] of aisheMap.entries()) {
      if (list.length > 1) {
        duplicateAishe.push({ code, list });
      }
    }
    console.log(`Duplicate AISHE codes in Firestore: ${duplicateAishe.length}`);
    duplicateAishe.forEach(d => {
      console.log(`  AISHE ${d.code} (${d.list.length} records):`);
      d.list.forEach(i => console.log(`    ID: ${i.id}, Name: "${i.name}", District: ${i.district}`));
    });

    // 2. Check for the 10 known duplicate university pairs in Firestore
    const targetPairs = [
      { canonical: 'univ-raj-002', redundant: 'univ-rj-u-0419', name: 'Rajasthan Technical University' },
      { canonical: 'univ-raj-003', redundant: 'univ-rj-u-0399', name: 'Jai Narain Vyas University' },
      { canonical: 'univ-raj-004', redundant: 'univ-rj-u-0413', name: 'Mohanlal Sukhadia University' },
      { canonical: 'univ-raj-005', redundant: 'univ-rj-u-0408', name: 'Maharshi Dayanand Saraswati University' },
      { canonical: 'univ-raj-006', redundant: 'univ-rj-u-0428', name: 'Vardhman Mahaveer Open University' },
      { canonical: 'univ-raj-007', redundant: 'univ-rj-u-0392', name: 'Central University of Rajasthan' },
      { canonical: 'univ-raj-008', redundant: 'univ-rj-u-0395', name: 'Indian Institute of Technology Jodhpur' },
      { canonical: 'univ-raj-009', redundant: 'univ-rj-u-0410', name: 'Malaviya National Institute of Technology' },
      { canonical: 'univ-raj-011', redundant: 'univ-rj-u-0391', name: 'Birla Institute of Technology and Science, Pilani' },
      { canonical: 'univ-raj-013', redundant: 'univ-rj-u-0749', name: 'Manipal University Jaipur' },
      { canonical: 'univ-raj-014', redundant: 'univ-rj-u-0388', name: 'Amity University Rajasthan' },
    ];

    console.log('\n--- TARGET UNIVERSITY PAIR STATUS IN FIRESTORE ---');
    for (const pair of targetPairs) {
      const canDoc = await db.collection('institutionDirectory').doc(pair.canonical).get();
      const redDoc = await db.collection('institutionDirectory').doc(pair.redundant).get();
      console.log(`${pair.name}:`);
      console.log(`  Canonical (${pair.canonical}): ${canDoc.exists ? 'EXISTS' : 'NOT FOUND'}`);
      console.log(`  Redundant (${pair.redundant}): ${redDoc.exists ? 'EXISTS' : 'NOT FOUND'}`);
    }

    // 3. Check references to these IDs in other Firestore collections
    console.log('\n--- CHECKING REFERENCES IN STUDENTS & USERS COLLECTIONS ---');
    const allIdsToCheck = targetPairs.flatMap(p => [p.canonical, p.redundant]);

    // Check students collection
    const studentSnap = await db.collection('students').get();
    console.log(`Total student documents: ${studentSnap.size}`);
    const studentRefs = [];
    studentSnap.docs.forEach(doc => {
      const data = doc.data();
      if (allIdsToCheck.includes(data.institutionId)) {
        studentRefs.push({ studentId: doc.id, name: data.fullName, instId: data.institutionId, instName: data.institutionName });
      }
    });
    console.log(`Students referencing target institution IDs: ${studentRefs.length}`);
    studentRefs.forEach(r => console.log(`  Student ${r.studentId} (${r.name}) -> ${r.instId} (${r.instName})`));

    // Check users collection
    const userSnap = await db.collection('users').get();
    console.log(`Total user documents: ${userSnap.size}`);
    const userRefs = [];
    userSnap.docs.forEach(doc => {
      const data = doc.data();
      if (allIdsToCheck.includes(data.institutionId)) {
        userRefs.push({ userId: doc.id, role: data.role, instId: data.institutionId });
      }
    });
    console.log(`Users referencing target institution IDs: ${userRefs.length}`);
    userRefs.forEach(r => console.log(`  User ${r.userId} (${r.role}) -> ${r.instId}`));

  } catch (err) {
    console.error('Audit error:', err);
  } finally {
    process.exit(0);
  }
}

runAudit();

/**
 * SkillBridge Emulator Seeding Script
 * ===================================
 * Seeds synthetic test accounts and database records into the local
 * Firebase Auth (127.0.0.1:9099) and Firestore (127.0.0.1:8080) emulators.
 */

const http = require('http');

const PROJECT_ID = 'demo-skillbridge';
const AUTH_EMULATOR_HOST = '127.0.0.1';
const AUTH_EMULATOR_PORT = 9099;
const FIRESTORE_EMULATOR_HOST = '127.0.0.1';
const FIRESTORE_EMULATOR_PORT = 8080;

function httpRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', (err) => reject(err));
    if (postData) req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    req.end();
  });
}

async function createAuthUser(email, password, localId) {
  const postData = JSON.stringify({
    email,
    password,
    returnSecureToken: true,
  });

  const res = await httpRequest({
    hostname: AUTH_EMULATOR_HOST,
    port: AUTH_EMULATOR_PORT,
    path: '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData),
    },
  }, postData);

  if (res.status === 200) {
    console.log(`[AUTH] Created user ${email} (UID: ${res.body.localId})`);
    return res.body;
  } else if (res.body?.error?.message === 'EMAIL_EXISTS') {
    // If user already exists, sign in
    const signInRes = await httpRequest({
      hostname: AUTH_EMULATOR_HOST,
      port: AUTH_EMULATOR_PORT,
      path: '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
    }, postData);
    console.log(`[AUTH] User ${email} already exists. Signed in (UID: ${signInRes.body.localId})`);
    return signInRes.body;
  } else {
    throw new Error(`Failed to create/sign-in user ${email}: ${JSON.stringify(res.body)}`);
  }
}

async function setFirestoreDoc(collection, docId, fields) {
  const document = { fields: {} };
  for (const [k, v] of Object.entries(fields)) {
    if (typeof v === 'string') document.fields[k] = { stringValue: v };
    else if (typeof v === 'boolean') document.fields[k] = { booleanValue: v };
    else if (typeof v === 'number') document.fields[k] = { integerValue: String(v) };
    else if (Array.isArray(v)) {
      document.fields[k] = {
        arrayValue: {
          values: v.map((item) => (typeof item === 'string' ? { stringValue: item } : { stringValue: JSON.stringify(item) })),
        },
      };
    }
  }

  const postData = JSON.stringify(document);
  const path = `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${docId}`;

  const res = await httpRequest({
    hostname: FIRESTORE_EMULATOR_HOST,
    port: FIRESTORE_EMULATOR_PORT,
    path,
    method: 'PATCH',
    headers: {
      'Authorization': 'Bearer owner',
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData),
    },
  }, postData);

  if (res.status === 200) {
    console.log(`[FIRESTORE] Set document ${collection}/${docId}`);
  } else {
    console.warn(`[FIRESTORE WARN] Failed to set ${collection}/${docId}: status ${res.status} ${JSON.stringify(res.body)}`);
  }
}

async function seed() {
  console.log('[SEED] Starting local emulator seeding for project:', PROJECT_ID);

  // 1. Create Auth Users
  const studentAuth = await createAuthUser('student@emulator.local', 'TestPassword123!', 'student-emu-01');
  const industryAuth = await createAuthUser('industry@emulator.local', 'TestPassword123!', 'industry-emu-01');
  const instAuth = await createAuthUser('institution@emulator.local', 'TestPassword123!', 'inst-emu-01');
  const adminAuth = await createAuthUser('admin@emulator.local', 'TestPassword123!', 'vSqv8j3sima1LUvFSsaphAiwdKe2');

  const studentUid = studentAuth.localId;
  const industryUid = industryAuth.localId;
  const instUid = instAuth.localId;
  const adminUid = adminAuth.localId;

  // 2. Seed Users collection (Authoritative role source)
  await setFirestoreDoc('users', studentUid, {
    uid: studentUid,
    role: 'STUDENT',
    approvalStatus: 'APPROVED',
    email: 'student@emulator.local',
    displayName: 'Test Student',
  });

  await setFirestoreDoc('users', industryUid, {
    uid: industryUid,
    role: 'INDUSTRY',
    approvalStatus: 'APPROVED',
    email: 'industry@emulator.local',
    displayName: 'Apex Innovations',
  });

  await setFirestoreDoc('users', instUid, {
    uid: instUid,
    role: 'INSTITUTION',
    approvalStatus: 'APPROVED',
    email: 'institution@emulator.local',
    displayName: 'National Institute of Technology',
  });

  await setFirestoreDoc('users', adminUid, {
    uid: adminUid,
    role: 'ADMIN',
    approvalStatus: 'APPROVED',
    email: 'admin@emulator.local',
    displayName: 'Platform Administrator',
    admin: true,
    platformAdmin: true,
  });

  // 3. Seed Students collection
  await setFirestoreDoc('students', studentUid, {
    uid: studentUid,
    name: 'Alex Sharma',
    email: 'student@emulator.local',
    institutionId: instUid,
    branch: 'Computer Science',
    shareWithRecruiters: true,
    isVerified: true,
  });

  // 4. Seed Industries collection
  await setFirestoreDoc('industries', industryUid, {
    id: industryUid,
    companyName: 'Apex Innovations',
    industry: 'Technology & Cloud Solutions',
    approvalStatus: 'APPROVED',
    verified: true,
  });

  // 5. Seed Institutions collection
  await setFirestoreDoc('institutions', instUid, {
    id: instUid,
    name: 'National Institute of Technology',
    approvalStatus: 'APPROVED',
    verified: true,
  });

  // 6. Seed Opportunities
  for (let i = 1; i <= 10; i++) {
    const oppId = `opp-emu-00${i}`;
    await setFirestoreDoc('opportunities', oppId, {
      id: oppId,
      title: `Cloud Software Engineer Trainee ${i}`,
      companyName: 'Apex Innovations',
      industryId: industryUid,
      status: 'PUBLISHED',
      type: 'INTERNSHIP',
      location: 'Jaipur, Rajasthan',
      appliedCount: 0,
      createdAt: new Date().toISOString(),
    });
  }

  // 7. Seed Applications
  await setFirestoreDoc('applications', 'app-emu-001', {
    id: 'app-emu-001',
    studentId: studentUid,
    opportunityId: 'opp-emu-001',
    industryId: industryUid,
    status: 'APPLIED',
    appliedAt: new Date().toISOString(),
  });

  // 8. Seed Placements
  await setFirestoreDoc('placements', 'plc-emu-001', {
    id: 'plc-emu-001',
    studentId: studentUid,
    industryId: industryUid,
    status: 'OFFERED',
  });

  console.log('\n[SEED COMPLETE] All synthetic accounts & documents successfully seeded into emulators.');
  console.log('Test Accounts:');
  console.log(' - Student:     student@emulator.local / TestPassword123! (UID:', studentUid, ')');
  console.log(' - Industry:    industry@emulator.local / TestPassword123! (UID:', industryUid, ')');
  console.log(' - Institution: institution@emulator.local / TestPassword123! (UID:', instUid, ')');
  console.log(' - Admin:       admin@emulator.local / TestPassword123! (UID:', adminUid, ')');
}

seed().catch((err) => {
  console.error('[SEED FATAL]', err);
  process.exit(1);
});

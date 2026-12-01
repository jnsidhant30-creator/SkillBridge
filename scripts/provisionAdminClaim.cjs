/**
 * SkillBridge Platform — Trusted Server-Side Admin Provisioning Script
 *
 * PROVISIONING TARGET:
 * Firebase Project ID: skillbridge-ff3f4
 * Authorized Admin UID: vSqv8j3sima1LUvFSsaphAiwdKe2
 *
 * USAGE:
 * node scripts/provisionAdminClaim.cjs
 *
 * This script runs in a trusted Node.js environment with service-account credentials.
 * It assigns Firebase Authentication custom claims and verifies the Firestore profile.
 */

const path = require('path');
const fs = require('fs');

// Attempt to load firebase-admin from functions or root
let admin;
try {
  admin = require(path.resolve(__dirname, '../functions/node_modules/firebase-admin'));
} catch (e1) {
  try {
    admin = require('firebase-admin');
  } catch (e2) {
    console.error('Failed to resolve firebase-admin package:', e2.message);
    process.exit(1);
  }
}

const AUTHORIZED_ADMIN_UID = 'vSqv8j3sima1LUvFSsaphAiwdKe2';
const EXPECTED_PROJECT_ID = 'skillbridge-ff3f4';

// Locate service account credentials
const keyCandidates = [
  path.resolve(__dirname, '../firebase-service-account-key.json'),
  process.env.GOOGLE_APPLICATION_CREDENTIALS,
  path.resolve(process.env.USERPROFILE || process.env.HOME || '', 'skillbridge-admin-key.json')
].filter(Boolean);

let keyPath = keyCandidates.find(p => fs.existsSync(p));

if (!keyPath) {
  console.error('ERROR: No valid Firebase service account private key file found.');
  console.error('Looked in:');
  keyCandidates.forEach(p => console.error(' - ' + p));
  console.error('\nTo provision admin claims:');
  console.error('1. Download service-account-key.json from Firebase Console (Project Settings -> Service accounts)');
  console.error('2. Save as firebase-service-account-key.json in the repository root (git-ignored)');
  console.error('3. Re-run: node scripts/provisionAdminClaim.cjs\n');
  process.exit(1);
}

console.log(`[Provisioning] Using service account key: ${keyPath}`);
const serviceAccount = require(keyPath);

if (serviceAccount.project_id && serviceAccount.project_id !== EXPECTED_PROJECT_ID) {
  console.warn(`[Provisioning Warning] Project ID in key (${serviceAccount.project_id}) differs from expected (${EXPECTED_PROJECT_ID})`);
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

async function provisionPlatformAdmin() {
  console.log(`\n======================================================`);
  console.log(`SkillBridge Platform Admin Provisioning`);
  console.log(`Target Authorized UID: ${AUTHORIZED_ADMIN_UID}`);
  console.log(`======================================================\n`);

  try {
    // 1. Verify user exists in Firebase Authentication
    console.log(`Step 1: Inspecting Firebase Auth user...`);
    const authUser = await admin.auth().getUser(AUTHORIZED_ADMIN_UID);
    console.log(`-> Auth user located: ${authUser.email || 'No email'} (UID: ${authUser.uid})`);
    console.log(`-> Current custom claims:`, authUser.customClaims || 'None');

    // 2. Provision Custom Claims
    console.log(`\nStep 2: Assigning elevated platformAdmin custom claims...`);
    const claims = {
      platformAdmin: true,
      admin: true,
      role: 'ADMIN'
    };
    await admin.auth().setCustomUserClaims(AUTHORIZED_ADMIN_UID, claims);
    console.log(`-> Custom claims successfully written to Firebase Auth.`);

    // 3. Verify Custom Claims from Firebase Auth
    const updatedUser = await admin.auth().getUser(AUTHORIZED_ADMIN_UID);
    console.log(`\nStep 3: Verifying updated claims from Firebase Auth:`);
    console.log(`-> Claims confirmed:`, JSON.stringify(updatedUser.customClaims, null, 2));

    // 4. Update/Align Firestore Authoritative Document
    console.log(`\nStep 4: Aligning Firestore authoritative user document...`);
    const db = admin.firestore();
    const userDocRef = db.collection('users').doc(AUTHORIZED_ADMIN_UID);

    await userDocRef.set({
      uid: AUTHORIZED_ADMIN_UID,
      email: updatedUser.email || 'admin@skillbridge.dev',
      role: 'ADMIN',
      status: 'ACTIVE',
      approvalStatus: 'APPROVED',
      platformAdmin: true,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    const docSnap = await userDocRef.get();
    console.log(`-> Firestore user document aligned:`, JSON.stringify(docSnap.data(), null, 2));

    // 5. Append Audit Trail
    console.log(`\nStep 5: Writing provisioning audit log...`);
    await db.collection('auditLogs').add({
      action: 'PLATFORM_ADMIN_PROVISIONED',
      targetUid: AUTHORIZED_ADMIN_UID,
      claimsGranted: claims,
      performedAt: admin.firestore.FieldValue.serverTimestamp(),
      system: 'PROVISIONING_SCRIPT',
    });
    console.log(`-> Audit log recorded.`);

    console.log(`\n======================================================`);
    console.log(`[SUCCESS] Admin custom claim successfully provisioned!`);
    console.log(`UID: ${AUTHORIZED_ADMIN_UID}`);
    console.log(`Claims: platformAdmin=true, admin=true, role=ADMIN`);
    console.log(`======================================================\n`);
  } catch (error) {
    console.error(`\n[ERROR] Provisioning failed:`, error.message);
    if (error.code) console.error(`Error Code:`, error.code);
    process.exit(1);
  }
}

provisionPlatformAdmin().then(() => {
  process.exit(0);
});

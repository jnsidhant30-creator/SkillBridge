/* eslint-disable no-console */
const path = require('path');

let admin;
try {
  admin = require(path.resolve(__dirname, '../functions/node_modules/firebase-admin'));
} catch {
  admin = require('firebase-admin');
}

const AUTHORIZED_ADMIN_UID = 'vSqv8j3sima1LUvFSsaphAiwdKe2';
const ORG_ROLES = new Set(['INSTITUTION', 'INDUSTRY']);
const DISALLOWED_ACCOUNT_STATUSES = new Set(['SUSPENDED', 'DEACTIVATED', 'REJECTED']);

async function listAllAuthUsers(auth) {
  const users = [];
  let pageToken;
  do {
    const res = await auth.listUsers(1000, pageToken);
    users.push(...res.users);
    pageToken = res.pageToken;
  } while (pageToken);
  return users;
}

function getExpectedOrgScopeId(uid, userData) {
  if (!userData) return uid;
  if (userData.role === 'INSTITUTION') {
    return (
      (typeof userData.institutionId === 'string' && userData.institutionId.trim()) ||
      (typeof userData.organizationRecordId === 'string' && userData.organizationRecordId.trim()) ||
      uid
    );
  }
  if (userData.role === 'INDUSTRY') {
    return (
      (typeof userData.industryId === 'string' && userData.industryId.trim()) ||
      (typeof userData.organizationRecordId === 'string' && userData.organizationRecordId.trim()) ||
      uid
    );
  }
  return uid;
}

async function generateStaleOrgClaimsReport(db, auth) {
  const [authUsers, usersSnap, institutionsSnap, industriesSnap] = await Promise.all([
    listAllAuthUsers(auth),
    db.collection('users').get(),
    db.collection('institutions').get(),
    db.collection('industries').get(),
  ]);

  const userDocs = new Map(usersSnap.docs.map((d) => [d.id, d.data() || {}]));
  const institutionDocs = new Map(institutionsSnap.docs.map((d) => [d.id, d.data() || {}]));
  const industryDocs = new Map(industriesSnap.docs.map((d) => [d.id, d.data() || {}]));

  const findings = [];
  const pendingApprovalQueue = [];
  const seenUids = new Set();

  for (const authUser of authUsers) {
    const uid = authUser.uid;
    seenUids.add(uid);
    const claims = authUser.customClaims || {};
    const claimRole = typeof claims.role === 'string' ? claims.role : undefined;
    const userData = userDocs.get(uid);
    const docRole = typeof userData?.role === 'string' ? userData.role : undefined;
    const approvalStatus = String(userData?.approvalStatus || '').toUpperCase();
    const accountStatus = String(userData?.status || 'ACTIVE').toUpperCase();

    // 1. Unauthorized admin claim check
    if ((claims.admin === true || claims.platformAdmin === true || claimRole === 'ADMIN') && uid !== AUTHORIZED_ADMIN_UID) {
      findings.push({
        uid,
        findingCode: 'UNAUTHORIZED_ADMIN_CLAIM',
        claimRole: claimRole || 'ADMIN_FLAG',
        docRole: docRole || 'MISSING',
        approvalStatus: approvalStatus || 'UNKNOWN',
        recommendedAdminAction: 'REVOKE_CUSTOM_CLAIMS_IMMEDIATELY',
      });
    }

    const involvesOrg = ORG_ROLES.has(claimRole || '') || ORG_ROLES.has(docRole || '');
    if (!involvesOrg) continue;

    const effectiveOrgRole = ORG_ROLES.has(docRole || '') ? docRole : claimRole;
    const orgProfile =
      effectiveOrgRole === 'INSTITUTION' ? institutionDocs.get(uid) : industryDocs.get(uid);
    const orgProfileStatus = String(orgProfile?.status || '').toUpperCase();

    const isApprovedActive =
      Boolean(userData) &&
      approvalStatus === 'APPROVED' &&
      !DISALLOWED_ACCOUNT_STATUSES.has(accountStatus) &&
      Boolean(orgProfile) &&
      !DISALLOWED_ACCOUNT_STATUSES.has(orgProfileStatus) &&
      orgProfileStatus !== 'PENDING_APPROVAL';

    if (approvalStatus === 'PENDING' && !ORG_ROLES.has(claimRole || '')) {
      pendingApprovalQueue.push({
        uid,
        role: effectiveOrgRole,
        approvalStatus: 'PENDING',
        hasProfileDoc: Boolean(orgProfile),
        recommendedAdminAction: 'ADMIN_REVIEW_AND_APPROVE_OR_REJECT',
      });
    }

    // 2. Unapproved/pending/rejected/suspended org holding active org claim
    if (ORG_ROLES.has(claimRole || '') && !isApprovedActive) {
      findings.push({
        uid,
        findingCode: 'UNAPPROVED_ORG_WITH_ACTIVE_CLAIM',
        claimRole,
        docRole: docRole || 'MISSING',
        approvalStatus: approvalStatus || 'MISSING',
        accountStatus,
        orgProfileStatus: orgProfile ? orgProfileStatus || 'UNKNOWN' : 'MISSING',
        recommendedAdminAction: 'REVOKE_ORG_CLAIMS_AND_VERIFY_STATUS',
      });
      continue;
    }

    // 3. Role mismatch between Auth claims and authoritative users/{uid}
    if (claimRole && docRole && claimRole !== docRole) {
      findings.push({
        uid,
        findingCode: 'CLAIM_ROLE_MISMATCH',
        claimRole,
        docRole,
        approvalStatus,
        recommendedAdminAction: 'RECONCILE_OR_REVOKE_CLAIM',
      });
      continue;
    }

    if (isApprovedActive) {
      const expectedScopeId = getExpectedOrgScopeId(uid, userData);
      const claimScopeId =
        docRole === 'INSTITUTION' ? claims.institutionId : claims.industryId;

      // 4. Approved org missing custom claim altogether
      if (!claimRole) {
        findings.push({
          uid,
          findingCode: 'APPROVED_ORG_MISSING_CLAIM',
          claimRole: 'NONE',
          docRole,
          approvalStatus,
          recommendedAdminAction: 'ADMIN_RESYNC_ORG_CLAIM',
        });
      } else if (!claimScopeId || claimScopeId !== expectedScopeId) {
        // 5. Approved org missing or mismatched institutionId/industryId scope claim
        findings.push({
          uid,
          findingCode: 'MISSING_OR_MISMATCHED_ORG_SCOPE_CLAIM',
          claimRole,
          docRole,
          hasScopeClaim: Boolean(claimScopeId),
          recommendedAdminAction: 'ADMIN_BACKFILL_ORG_SCOPE_CLAIM',
        });
      }
    }
  }

  // Also capture Firestore pending/approved org docs without Auth user entries (e.g. partial setup)
  for (const [uid, userData] of userDocs.entries()) {
    if (seenUids.has(uid)) continue;
    const role = String(userData.role || '');
    if (!ORG_ROLES.has(role)) continue;
    const approvalStatus = String(userData.approvalStatus || '').toUpperCase();
    if (approvalStatus === 'PENDING') {
      pendingApprovalQueue.push({
        uid,
        role,
        approvalStatus: 'PENDING',
        hasAuthRecord: false,
        recommendedAdminAction: 'ADMIN_REVIEW_AND_APPROVE_OR_REJECT',
      });
    } else {
      findings.push({
        uid,
        findingCode: 'ORG_USER_DOC_WITHOUT_AUTH_USER',
        claimRole: 'NONE',
        docRole: role,
        approvalStatus: approvalStatus || 'UNKNOWN',
        recommendedAdminAction: 'ADMIN_INSPECT_ORPHAN_ORG_DOC',
      });
    }
  }

  return {
    mode: 'STALE_ORG_CLAIMS_AUDIT',
    dryRun: true,
    totals: {
      authUsersScanned: authUsers.length,
      firestoreUserDocsScanned: usersSnap.size,
      institutionsScanned: institutionsSnap.size,
      industriesScanned: industriesSnap.size,
      staleOrMismatchedFindings: findings.length,
      pendingAdminApprovalCount: pendingApprovalQueue.length,
    },
    findings,
    pendingApprovalQueue,
  };
}

function parseCliArgs(argv) {
  const projectArg = argv.find((arg) => arg.startsWith('--project='));
  return {
    projectId: projectArg ? projectArg.split('=')[1] : undefined,
  };
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const projectId =
    args.projectId ||
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    (emulatorHost ? 'demo-skillbridge' : undefined);

  if (!emulatorHost && !process.env.GOOGLE_APPLICATION_CREDENTIALS && !projectId) {
    console.error(
      'Set FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST or GOOGLE_APPLICATION_CREDENTIALS with --project=<id>.'
    );
    process.exit(1);
  }

  if (!admin.apps.length) {
    admin.initializeApp(projectId ? { projectId } : {});
  }

  const db = admin.firestore();
  const auth = admin.auth();
  const report = await generateStaleOrgClaimsReport(db, auth);
  console.log(JSON.stringify(report, null, 2));
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[StaleOrgClaimsAudit] Failed:', err?.message || err);
    process.exit(1);
  });
}

module.exports = {
  generateStaleOrgClaimsReport,
};

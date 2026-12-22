/* eslint-disable no-console */
const path = require('path');

let admin;
try {
  admin = require(path.resolve(__dirname, '../functions/node_modules/firebase-admin'));
} catch {
  admin = require('firebase-admin');
}

const ELIGIBLE_GRANT_STATUSES = new Set([
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW',
  'SELECTED',
]);

const EXPECTED_ALLOWED_FILE_TYPES = ['resumes', 'certificates', 'portfolio'];

function arraysEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function grantsMatch(existing, desired) {
  if (!existing) return false;
  return (
    existing.studentId === desired.studentId &&
    existing.industryId === desired.industryId &&
    existing.active === desired.active &&
    existing.applicationId === desired.applicationId &&
    arraysEqual(existing.allowedFileTypes, desired.allowedFileTypes) &&
    arraysEqual(existing.eligibleApplicationIds, desired.eligibleApplicationIds)
  );
}

async function commitBatchedOps(db, operations, batchSize, apply) {
  if (!apply || operations.length === 0) return;
  for (let i = 0; i < operations.length; i += batchSize) {
    const chunk = operations.slice(i, i + batchSize);
    const batch = db.batch();
    for (const op of chunk) {
      if (op.type === 'set') {
        batch.set(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
}

async function runStorageGrantsBackfill(db, options = {}) {
  const apply = options.apply === true;
  const dryRun = !apply;
  const batchSize = Math.min(Math.max(Number(options.batchSize) || 400, 1), 450);

  const [appsSnap, existingGrantsSnap] = await Promise.all([
    db.collection('applications').get(),
    db.collection('storageAccessGrants').get(),
  ]);

  const existingGrants = new Map();
  for (const docSnap of existingGrantsSnap.docs) {
    existingGrants.set(docSnap.id, docSnap.data() || {});
  }

  const pairBuckets = new Map();
  const flaggedInvalidApplications = [];

  for (const appDoc of appsSnap.docs) {
    const data = appDoc.data() || {};
    const studentId = typeof data.studentId === 'string' ? data.studentId.trim() : '';
    const industryId = typeof data.industryId === 'string' ? data.industryId.trim() : '';
    const status = String(data.status || '').trim().toUpperCase();

    if (!studentId || !industryId) {
      flaggedInvalidApplications.push({
        applicationId: appDoc.id,
        reason: 'MISSING_STUDENT_OR_INDUSTRY_ID',
      });
      continue;
    }

    const grantId = `${studentId}_${industryId}`;
    if (!pairBuckets.has(grantId)) {
      pairBuckets.set(grantId, {
        studentId,
        industryId,
        allAppIds: [],
        eligibleAppIds: [],
        ineligibleAppIds: [],
      });
    }

    const bucket = pairBuckets.get(grantId);
    bucket.allAppIds.push(appDoc.id);
    if (ELIGIBLE_GRANT_STATUSES.has(status)) {
      bucket.eligibleAppIds.push(appDoc.id);
    } else {
      bucket.ineligibleAppIds.push(appDoc.id);
    }
  }

  const operations = [];
  const summary = {
    dryRun,
    applicationsScanned: appsSnap.size,
    existingGrantsBefore: existingGrantsSnap.size,
    pairsEvaluated: pairBuckets.size,
    eligiblePairs: 0,
    multiAppPairsWithMixedStatusPreserved: 0,
    upserted: 0,
    unchanged: 0,
    deleted: 0,
    flaggedInvalidApplicationsCount: flaggedInvalidApplications.length,
    flaggedInvalidApplications,
  };

  const processedGrantIds = new Set();

  for (const [grantId, bucket] of pairBuckets.entries()) {
    processedGrantIds.add(grantId);
    const sortedEligible = [...bucket.eligibleAppIds].sort();
    const existing = existingGrants.get(grantId);

    if (sortedEligible.length === 0) {
      if (existing) {
        operations.push({
          type: 'delete',
          ref: db.collection('storageAccessGrants').doc(grantId),
        });
        summary.deleted += 1;
      }
      continue;
    }

    summary.eligiblePairs += 1;
    if (bucket.allAppIds.length > 1 && bucket.ineligibleAppIds.length > 0) {
      summary.multiAppPairsWithMixedStatusPreserved += 1;
    }

    const desired = {
      studentId: bucket.studentId,
      industryId: bucket.industryId,
      active: true,
      allowedFileTypes: [...EXPECTED_ALLOWED_FILE_TYPES],
      applicationId: sortedEligible[0],
      eligibleApplicationIds: sortedEligible,
      updatedAt: existing?.updatedAt || new Date().toISOString(),
    };

    if (grantsMatch(existing, desired)) {
      summary.unchanged += 1;
      continue;
    }

    operations.push({
      type: 'set',
      ref: db.collection('storageAccessGrants').doc(grantId),
      data: {
        ...desired,
        updatedAt: new Date().toISOString(),
      },
    });
    summary.upserted += 1;
  }

  // Delete orphaned grants where no applications exist at all
  for (const existingId of existingGrants.keys()) {
    if (processedGrantIds.has(existingId)) continue;
    operations.push({
      type: 'delete',
      ref: db.collection('storageAccessGrants').doc(existingId),
    });
    summary.deleted += 1;
  }

  await commitBatchedOps(db, operations, batchSize, apply);
  return summary;
}

function parseCliArgs(argv) {
  const apply = argv.includes('--apply');
  const dryRun = argv.includes('--dry-run') || !apply;
  const projectArg = argv.find((arg) => arg.startsWith('--project='));
  const batchArg = argv.find((arg) => arg.startsWith('--batch-size='));
  return {
    apply: !dryRun && apply,
    dryRun,
    projectId: projectArg ? projectArg.split('=')[1] : undefined,
    batchSize: batchArg ? Number(batchArg.split('=')[1]) : 400,
  };
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
  const projectId =
    args.projectId ||
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    (emulatorHost ? 'demo-skillbridge' : undefined);

  if (!emulatorHost && !process.env.GOOGLE_APPLICATION_CREDENTIALS && !projectId) {
    console.error(
      'Set FIRESTORE_EMULATOR_HOST for emulator use, or GOOGLE_APPLICATION_CREDENTIALS with --project=<id>.'
    );
    process.exit(1);
  }

  if (!admin.apps.length) {
    admin.initializeApp(projectId ? { projectId } : {});
  }

  const db = admin.firestore();
  const report = await runStorageGrantsBackfill(db, {
    apply: args.apply,
    batchSize: args.batchSize,
  });
  console.log(JSON.stringify(report, null, 2));
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[StorageGrantsBackfill] Failed:', err?.message || err);
    process.exit(1);
  });
}

module.exports = {
  ELIGIBLE_GRANT_STATUSES,
  runStorageGrantsBackfill,
};

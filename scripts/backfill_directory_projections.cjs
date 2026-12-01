/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const projectionUtilsPath = path.resolve(__dirname, '../functions/lib/directoryProjectionUtils.js');
if (!fs.existsSync(projectionUtilsPath)) {
  throw new Error(
    `Missing compiled projection helper at ${projectionUtilsPath}. Run "npm --prefix functions run build" first.`
  );
}

const {
  buildInstitutionDirectoryProjection,
  buildIndustryDirectoryProjection,
  projectionsMatchIgnoringTimestamp,
} = require(projectionUtilsPath);

async function commitBatchedOperations(db, operations, batchSize, dryRun) {
  if (dryRun || operations.length === 0) return;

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

async function reconcileCollection({
  db,
  sourceCollection,
  targetCollection,
  buildProjection,
  preserveUnknownSource,
  expectedManagedSource,
  batchSize,
  dryRun,
}) {
  const [sourceSnap, targetSnap] = await Promise.all([
    db.collection(sourceCollection).get(),
    db.collection(targetCollection).get(),
  ]);

  const existingTargets = new Map();
  for (const doc of targetSnap.docs) {
    existingTargets.set(doc.id, doc.data());
  }

  const seenSourceIds = new Set();
  const operations = [];
  const summary = {
    sourceTotal: sourceSnap.size,
    targetTotalBefore: targetSnap.size,
    upserted: 0,
    unchanged: 0,
    deleted: 0,
    preservedStatic: 0,
    skippedIneligible: 0,
  };

  for (const doc of sourceSnap.docs) {
    seenSourceIds.add(doc.id);
    const data = doc.data();
    const projection = buildProjection(doc.id, data);
    const existingTarget = existingTargets.get(doc.id);

    if (!projection) {
      if (existingTarget) {
        operations.push({
          type: 'delete',
          ref: db.collection(targetCollection).doc(doc.id),
        });
        summary.deleted += 1;
      } else {
        summary.skippedIneligible += 1;
      }
      continue;
    }

    if (existingTarget && projectionsMatchIgnoringTimestamp(existingTarget, projection)) {
      summary.unchanged += 1;
      continue;
    }

    operations.push({
      type: 'set',
      ref: db.collection(targetCollection).doc(doc.id),
      data: projection,
    });
    summary.upserted += 1;
  }

  for (const [targetId, targetData] of existingTargets.entries()) {
    if (seenSourceIds.has(targetId)) continue;

    if (preserveUnknownSource && targetData?.source !== expectedManagedSource) {
      summary.preservedStatic += 1;
      continue;
    }

    operations.push({
      type: 'delete',
      ref: db.collection(targetCollection).doc(targetId),
    });
    summary.deleted += 1;
  }

  await commitBatchedOperations(db, operations, batchSize, dryRun);
  return summary;
}

async function runDirectoryBackfill(db, options = {}) {
  const dryRun = options.dryRun === true;
  const batchSize = Math.min(Math.max(Number(options.batchSize) || 400, 1), 450);

  const institutions = await reconcileCollection({
    db,
    sourceCollection: 'institutions',
    targetCollection: 'institutionDirectory',
    buildProjection: buildInstitutionDirectoryProjection,
    preserveUnknownSource: true,
    expectedManagedSource: 'INSTITUTION_PROFILE',
    batchSize,
    dryRun,
  });

  const industries = await reconcileCollection({
    db,
    sourceCollection: 'industries',
    targetCollection: 'industryDirectory',
    buildProjection: buildIndustryDirectoryProjection,
    preserveUnknownSource: false,
    expectedManagedSource: 'INDUSTRY_PROFILE',
    batchSize,
    dryRun,
  });

  return {
    dryRun,
    institutions,
    industries,
  };
}

function parseCliArgs(argv) {
  const dryRun = argv.includes('--dry-run');
  const projectArg = argv.find((arg) => arg.startsWith('--project='));
  const batchArg = argv.find((arg) => arg.startsWith('--batch-size='));
  return {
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
      'Set FIRESTORE_EMULATOR_HOST for emulator use, or GOOGLE_APPLICATION_CREDENTIALS / ADC with --project=<id>.'
    );
    process.exit(1);
  }

  if (!getApps().length) {
    initializeApp(projectId ? { projectId } : {});
  }

  const db = getFirestore();
  const report = await runDirectoryBackfill(db, {
    dryRun: args.dryRun,
    batchSize: args.batchSize,
  });

  console.log(JSON.stringify(report, null, 2));
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[Backfill] Failed:', err);
    process.exit(1);
  });
}

module.exports = {
  runDirectoryBackfill,
};

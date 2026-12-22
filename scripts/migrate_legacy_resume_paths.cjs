/* eslint-disable no-console */
const path = require('path');

let admin;
try {
  admin = require(path.resolve(__dirname, '../functions/node_modules/firebase-admin'));
} catch {
  admin = require('firebase-admin');
}

const FieldValue = admin.firestore.FieldValue;

const SAFE_RESUME_PATH_RE = /^resumes\/([^/]+)\/([^/]+)$/;

function redactUrlForReport(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl));
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '[invalid-url]';
  }
}

function parseFirebaseResumeUrl(rawUrl, expectedBucket) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, reason: 'EMPTY_URL' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'MALFORMED_URL' };
  }

  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    return { ok: false, reason: 'UNSAFE_URL_SCHEME' };
  }

  const host = parsed.hostname.toLowerCase();
  const isFirebaseV0Host =
    host === 'firebasestorage.googleapis.com' ||
    host.endsWith('.firebasestorage.app') ||
    ((host === '127.0.0.1' || host === 'localhost') && /^\/v0\/b\//.test(parsed.pathname));

  let bucketName = '';
  let encodedObjectPath = '';

  if (isFirebaseV0Host) {
    const match = parsed.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
    if (!match) {
      return { ok: false, reason: 'UNMAPPABLE_FIREBASE_URL_FORMAT' };
    }
    bucketName = decodeURIComponent(match[1]);
    encodedObjectPath = match[2];
  } else if (host === 'storage.googleapis.com') {
    const match = parsed.pathname.match(/^\/([^/]+)\/(.+)$/);
    if (!match) {
      return { ok: false, reason: 'UNMAPPABLE_GCS_URL_FORMAT' };
    }
    bucketName = decodeURIComponent(match[1]);
    encodedObjectPath = match[2];
  } else {
    return { ok: false, reason: 'UNMAPPABLE_EXTERNAL_URL' };
  }

  if (expectedBucket && bucketName !== expectedBucket) {
    return { ok: false, reason: 'BUCKET_MISMATCH' };
  }

  let objectPath;
  try {
    objectPath = decodeURIComponent(encodedObjectPath).replace(/^\/+/, '');
  } catch {
    return { ok: false, reason: 'INVALID_PATH_ENCODING' };
  }

  if (!objectPath || objectPath.includes('..') || objectPath.includes('\\')) {
    return { ok: false, reason: 'UNSAFE_PATH' };
  }

  const hasLegacyToken = Boolean(parsed.searchParams.get('token'));
  return {
    ok: true,
    bucketName,
    objectPath,
    hasLegacyToken,
  };
}

function validateOwnedResumePath(storagePath, expectedStudentId) {
  if (typeof storagePath !== 'string') {
    return { ok: false, reason: 'INVALID_EXISTING_PATH' };
  }
  const clean = storagePath.trim();
  if (!clean || clean.includes('..') || clean.includes('\\')) {
    return { ok: false, reason: 'UNSAFE_PATH' };
  }
  const match = clean.match(SAFE_RESUME_PATH_RE);
  if (!match) {
    return { ok: false, reason: 'UNEXPECTED_PREFIX' };
  }
  const pathStudentUid = match[1];
  if (!expectedStudentId || pathStudentUid !== expectedStudentId) {
    return { ok: false, reason: 'CROSS_STUDENT_PATH_MISMATCH' };
  }
  return { ok: true, storagePath: clean };
}

async function getObjectState(bucket, objectPath) {
  if (!bucket) {
    return { verifiedExists: false, hasDownloadTokens: false, metadataError: 'MISSING_BUCKET' };
  }
  try {
    const file = bucket.file(objectPath);
    const [exists] = await file.exists();
    if (!exists) {
      return { verifiedExists: false, hasDownloadTokens: false };
    }
    const [meta] = await file.getMetadata();
    const tokenValue = meta?.metadata?.firebaseStorageDownloadTokens;
    return {
      verifiedExists: true,
      hasDownloadTokens: typeof tokenValue === 'string' && tokenValue.trim().length > 0,
      file,
      meta,
    };
  } catch (err) {
    return {
      verifiedExists: false,
      hasDownloadTokens: false,
      metadataError: err?.code || 'STORAGE_CHECK_FAILED',
    };
  }
}

async function commitDocUpdates(db, updates, batchSize, apply) {
  if (!apply || updates.length === 0) return;
  for (let i = 0; i < updates.length; i += batchSize) {
    const chunk = updates.slice(i, i + batchSize);
    const batch = db.batch();
    for (const item of chunk) {
      batch.update(item.ref, item.payload);
    }
    await batch.commit();
  }
}

async function runResumePathMigration(db, bucket, options = {}) {
  const apply = options.apply === true;
  const dryRun = !apply;
  const collections = Array.isArray(options.collections) && options.collections.length > 0
    ? options.collections
    : ['applications', 'students'];
  const batchSize = Math.min(Math.max(Number(options.batchSize) || 400, 1), 450);
  const expectedBucket = options.expectedBucket || bucket?.name || undefined;

  const summaryByCollection = {};
  const flaggedRecords = [];
  const pendingWrites = [];

  for (const collectionName of collections) {
    const snap = await db.collection(collectionName).get();
    const stats = {
      scanned: snap.size,
      alreadyMigrated: 0,
      mappableVerified: 0,
      updated: 0,
      tokenizedLegacyCleared: 0,
      noResumeAttached: 0,
      flagged: 0,
      objectsWithLegacyTokens: 0,
    };

    for (const docSnap of snap.docs) {
      const data = docSnap.data() || {};
      const expectedStudentId =
        collectionName === 'applications'
          ? String(data.studentId || '').trim()
          : String(data.uid || docSnap.id || '').trim();

      const existingPath = typeof data.resumeStoragePath === 'string' ? data.resumeStoragePath.trim() : '';
      const rawResumeUrl = typeof data.resumeUrl === 'string' ? data.resumeUrl.trim() : '';

      if (existingPath) {
        const ownershipCheck = validateOwnedResumePath(existingPath, expectedStudentId);
        if (!ownershipCheck.ok) {
          stats.flagged += 1;
          flaggedRecords.push({
            collection: collectionName,
            docId: docSnap.id,
            reason: ownershipCheck.reason,
          });
          continue;
        }
        const objState = await getObjectState(bucket, ownershipCheck.storagePath);
        if (!objState.verifiedExists) {
          stats.flagged += 1;
          flaggedRecords.push({
            collection: collectionName,
            docId: docSnap.id,
            reason: 'MISSING_STORAGE_OBJECT',
          });
          continue;
        }
        if (objState.hasDownloadTokens) {
          stats.objectsWithLegacyTokens += 1;
        }

        const parsedExistingUrl = rawResumeUrl ? parseFirebaseResumeUrl(rawResumeUrl, expectedBucket) : null;
        if (parsedExistingUrl && parsedExistingUrl.ok && parsedExistingUrl.objectPath === ownershipCheck.storagePath) {
          stats.tokenizedLegacyCleared += 1;
          if (apply) {
            pendingWrites.push({
              ref: docSnap.ref,
              payload: {
                resumeUrl: FieldValue.delete(),
                resumeMigratedAt: new Date().toISOString(),
              },
            });
            stats.updated += 1;
          }
        }
        stats.alreadyMigrated += 1;
        continue;
      }

      if (!rawResumeUrl) {
        stats.noResumeAttached += 1;
        continue;
      }

      const parsedUrl = parseFirebaseResumeUrl(rawResumeUrl, expectedBucket);
      if (!parsedUrl.ok) {
        stats.flagged += 1;
        flaggedRecords.push({
          collection: collectionName,
          docId: docSnap.id,
          reason: parsedUrl.reason,
          redactedUrl: redactUrlForReport(rawResumeUrl),
        });
        continue;
      }

      const ownershipCheck = validateOwnedResumePath(parsedUrl.objectPath, expectedStudentId);
      if (!ownershipCheck.ok) {
        stats.flagged += 1;
        flaggedRecords.push({
          collection: collectionName,
          docId: docSnap.id,
          reason: ownershipCheck.reason,
          redactedUrl: redactUrlForReport(rawResumeUrl),
        });
        continue;
      }

      const objState = await getObjectState(bucket, ownershipCheck.storagePath);
      if (!objState.verifiedExists) {
        stats.flagged += 1;
        flaggedRecords.push({
          collection: collectionName,
          docId: docSnap.id,
          reason: 'MISSING_STORAGE_OBJECT',
          redactedUrl: redactUrlForReport(rawResumeUrl),
        });
        continue;
      }

      stats.mappableVerified += 1;
      if (objState.hasDownloadTokens || parsedUrl.hasLegacyToken) {
        stats.objectsWithLegacyTokens += 1;
      }

      if (apply) {
        pendingWrites.push({
          ref: docSnap.ref,
          payload: {
            resumeStoragePath: ownershipCheck.storagePath,
            resumeUrl: FieldValue.delete(),
            resumeMigratedAt: new Date().toISOString(),
          },
        });
        stats.updated += 1;
      }
    }

    summaryByCollection[collectionName] = stats;
  }

  await commitDocUpdates(db, pendingWrites, batchSize, apply);

  return {
    mode: 'MIGRATE_RESUME_PATHS',
    dryRun,
    collections: summaryByCollection,
    flaggedCount: flaggedRecords.length,
    flaggedRecords,
  };
}

/**
 * Separate explicit step to revoke legacy firebaseStorageDownloadTokens metadata ONLY on
 * verified migrated resumeStoragePath objects. Requires BOTH apply:true and confirmRevokeTokens:true.
 */
async function revokeLegacyResumeTokens(db, bucket, options = {}) {
  const apply = options.apply === true;
  const confirmRevokeTokens = options.confirmRevokeTokens === true;
  const canMutate = apply && confirmRevokeTokens;
  const collections = Array.isArray(options.collections) && options.collections.length > 0
    ? options.collections
    : ['applications', 'students'];

  const inspectedPaths = new Set();
  const flaggedPaths = [];
  const report = {
    mode: 'REVOKE_LEGACY_TOKENS',
    dryRun: !canMutate,
    explicitConfirmationReceived: confirmRevokeTokens,
    verifiedPathsScanned: 0,
    tokensFound: 0,
    tokensRevoked: 0,
    alreadyTokenFree: 0,
    skippedUnmigratedDocs: 0,
    flaggedCount: 0,
    flaggedRecords: flaggedPaths,
  };

  for (const collectionName of collections) {
    const snap = await db.collection(collectionName).get();
    for (const docSnap of snap.docs) {
      const data = docSnap.data() || {};
      const expectedStudentId =
        collectionName === 'applications'
          ? String(data.studentId || '').trim()
          : String(data.uid || docSnap.id || '').trim();
      const storagePath = typeof data.resumeStoragePath === 'string' ? data.resumeStoragePath.trim() : '';

      if (!storagePath) {
        if (data.resumeUrl) {
          report.skippedUnmigratedDocs += 1;
        }
        continue;
      }

      const ownershipCheck = validateOwnedResumePath(storagePath, expectedStudentId);
      if (!ownershipCheck.ok) {
        report.flaggedCount += 1;
        flaggedPaths.push({
          collection: collectionName,
          docId: docSnap.id,
          reason: ownershipCheck.reason,
        });
        continue;
      }

      if (inspectedPaths.has(ownershipCheck.storagePath)) {
        continue;
      }
      inspectedPaths.add(ownershipCheck.storagePath);
      report.verifiedPathsScanned += 1;

      const objState = await getObjectState(bucket, ownershipCheck.storagePath);
      if (!objState.verifiedExists) {
        report.flaggedCount += 1;
        flaggedPaths.push({
          collection: collectionName,
          docId: docSnap.id,
          reason: 'MISSING_STORAGE_OBJECT',
        });
        continue;
      }

      if (!objState.hasDownloadTokens) {
        report.alreadyTokenFree += 1;
        continue;
      }

      report.tokensFound += 1;
      if (canMutate && objState.file) {
        const existingCustomMeta = { ...(objState.meta?.metadata || {}) };
        delete existingCustomMeta.firebaseStorageDownloadTokens;
        const [buf] = await objState.file.download();
        await objState.file.save(buf, {
          resumable: false,
          contentType: objState.meta?.contentType || 'application/pdf',
          metadata: {
            ...(objState.meta?.cacheControl ? { cacheControl: objState.meta.cacheControl } : {}),
            ...(objState.meta?.contentDisposition ? { contentDisposition: objState.meta.contentDisposition } : {}),
            metadata: existingCustomMeta,
          },
        });
        report.tokensRevoked += 1;
      }
    }
  }

  return report;
}

function parseCliArgs(argv) {
  const apply = argv.includes('--apply');
  const dryRun = argv.includes('--dry-run') || !apply;
  const confirmRevokeTokens = argv.includes('--confirm-revoke-tokens');
  const modeArg = argv.find((arg) => arg.startsWith('--mode='));
  const mode = modeArg ? modeArg.split('=')[1] : 'migrate';
  const projectArg = argv.find((arg) => arg.startsWith('--project='));
  const bucketArg = argv.find((arg) => arg.startsWith('--bucket='));
  return {
    apply: !dryRun && apply,
    dryRun,
    confirmRevokeTokens,
    mode,
    projectId: projectArg ? projectArg.split('=')[1] : undefined,
    storageBucket: bucketArg ? bucketArg.split('=')[1] : undefined,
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
  const storageBucket =
    args.storageBucket ||
    process.env.FIREBASE_STORAGE_BUCKET ||
    (projectId ? `${projectId}.appspot.com` : undefined);

  if (!emulatorHost && !process.env.GOOGLE_APPLICATION_CREDENTIALS && !projectId) {
    console.error(
      'Set FIRESTORE_EMULATOR_HOST / FIREBASE_STORAGE_EMULATOR_HOST or GOOGLE_APPLICATION_CREDENTIALS with --project=<id>.'
    );
    process.exit(1);
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      ...(projectId ? { projectId } : {}),
      ...(storageBucket ? { storageBucket } : {}),
    });
  }

  const db = admin.firestore();
  const bucket = storageBucket ? admin.storage().bucket(storageBucket) : admin.storage().bucket();

  if (args.mode === 'revoke-tokens') {
    const result = await revokeLegacyResumeTokens(db, bucket, {
      apply: args.apply,
      confirmRevokeTokens: args.confirmRevokeTokens,
    });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const result = await runResumePathMigration(db, bucket, {
    apply: args.apply,
    expectedBucket: bucket.name,
  });
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[LegacyResumeMigration] Failed:', err?.message || err);
    process.exit(1);
  });
}

module.exports = {
  parseFirebaseResumeUrl,
  validateOwnedResumePath,
  runResumePathMigration,
  revokeLegacyResumeTokens,
};

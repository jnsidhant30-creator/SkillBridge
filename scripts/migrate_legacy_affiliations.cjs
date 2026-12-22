/**
 * Legacy Student Institutional Affiliation Audit & Safe Migration
 *
 * Classifies student records that contain an `institutionId` without an explicit
 * verified `institutionAffiliationStatus === 'VERIFIED'`.
 *
 * SAFETY GUARANTEES:
 * - Dry-run by default (`--apply` is required to write mutations).
 * - NEVER automatically classifies historical self-declared affiliations as `VERIFIED`.
 * - Preserves `REJECTED`, `REVOKED`, and `PENDING_VERIFICATION` states.
 * - Moves unverified legacy `institutionId` values to `declaredInstitutionId`, clears
 *   authoritative `institutionId: ''`, and sets `institutionAffiliationStatus: 'UNVERIFIED'`.
 * - Idempotent across repeated executions and emits no student PII in reports.
 */

const admin = require('../functions/node_modules/firebase-admin');

async function migrateLegacyAffiliations(db, options = {}) {
  const apply = Boolean(options.apply);
  const studentsSnap = await db.collection('students').get();

  const findings = [];
  let alreadyVerified = 0;
  let alreadyCleanUnlinked = 0;
  let preservedTerminalOrPending = 0;
  let reclassifiedToUnverified = 0;
  let appliedUpdates = 0;

  let batch = db.batch();
  let batchOps = 0;

  const flushBatch = async () => {
    if (apply && batchOps > 0) {
      await batch.commit();
      batch = db.batch();
      batchOps = 0;
    }
  };

  for (const docSnap of studentsSnap.docs) {
    const data = docSnap.data() || {};
    const instId = typeof data.institutionId === 'string' ? data.institutionId.trim() : '';
    const status = typeof data.institutionAffiliationStatus === 'string'
      ? data.institutionAffiliationStatus.trim().toUpperCase()
      : '';

    if (status === 'VERIFIED' && instId) {
      alreadyVerified += 1;
      continue;
    }

    if (!instId && (!status || status === 'UNVERIFIED')) {
      alreadyCleanUnlinked += 1;
      continue;
    }

    if (status === 'REJECTED' || status === 'REVOKED' || status === 'PENDING_VERIFICATION') {
      // Fail closed: clear authoritative institutionId if somehow present while rejected/revoked
      if ((status === 'REJECTED' || status === 'REVOKED') && instId) {
        findings.push({
          uid: docSnap.id,
          classification: `${status}_WITH_STALE_INSTITUTION_ID`,
          action: apply ? 'CLEARED_STALE_INSTITUTION_ID' : 'WOULD_CLEAR_STALE_INSTITUTION_ID',
        });
        if (apply) {
          batch.update(docSnap.ref, {
            declaredInstitutionId: data.declaredInstitutionId || instId,
            institutionId: '',
            updatedAt: new Date().toISOString(),
          });
          batchOps += 1;
          appliedUpdates += 1;
          if (batchOps >= 400) await flushBatch();
        }
      } else {
        preservedTerminalOrPending += 1;
      }
      continue;
    }

    // Legacy record with non-empty institutionId and missing/unverified status:
    // NEVER classify automatically as VERIFIED.
    reclassifiedToUnverified += 1;
    findings.push({
      uid: docSnap.id,
      classification: status ? `AMBIGUOUS_STATUS_${status}` : 'MISSING_AFFILIATION_STATUS',
      action: apply ? 'MOVED_TO_DECLARED_AND_UNVERIFIED' : 'WOULD_MOVE_TO_DECLARED_AND_UNVERIFIED',
    });

    if (apply) {
      batch.update(docSnap.ref, {
        declaredInstitutionId: data.declaredInstitutionId || instId,
        declaredInstitutionName:
          data.declaredInstitutionName || data.institutionName || '',
        institutionId: '',
        institutionAffiliationStatus: 'UNVERIFIED',
        legacyAffiliationMigratedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      batchOps += 1;
      appliedUpdates += 1;
      if (batchOps >= 400) await flushBatch();
    }
  }

  await flushBatch();

  return {
    dryRun: !apply,
    scannedStudents: studentsSnap.size,
    totals: {
      alreadyVerified,
      alreadyCleanUnlinked,
      preservedTerminalOrPending,
      reclassifiedToUnverified,
      appliedUpdates,
    },
    findings,
  };
}

if (require.main === module) {
  const apply = process.argv.includes('--apply');
  const projectId = process.env.GCLOUD_PROJECT || process.env.VITE_FIREBASE_PROJECT_ID || 'demo-skillbridge';
  if (!admin.apps.length) {
    admin.initializeApp({ projectId });
  }
  const db = admin.firestore();
  migrateLegacyAffiliations(db, { apply })
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}

module.exports = { migrateLegacyAffiliations };

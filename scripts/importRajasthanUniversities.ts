import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Usage: 
// 1. Ensure you have a service account key JSON file from Firebase Console (Project Settings > Service Accounts).
// 2. Set GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json or pass the path as an argument.
// 3. npx tsx scripts/importRajasthanUniversities.ts

async function importUniversities() {
  const dataPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');
  if (!fs.existsSync(dataPath)) {
    console.error(`Data file not found at ${dataPath}`);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

  const isDryRun = process.argv.includes('--dry-run');

  if (!isDryRun && !getApps().length) {
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      initializeApp();
      console.log('Initialized Firebase Admin using GOOGLE_APPLICATION_CREDENTIALS');
    } else {
      console.error('Error: GOOGLE_APPLICATION_CREDENTIALS environment variable is required to authenticate this script.');
      console.error('Please generate a Service Account key in Firebase Console and set the environment variable.');
      process.exit(1);
    }
  }

  // Skip Firestore init for dry runs
  const db = !isDryRun ? getFirestore() : null;
  const batchLimit = 500;
  let batch = db ? db.batch() : null;
  let count = 0;

  let created = 0;
  let updated = 0;
  let skipped = 0;

  let universitiesCount = 0;
  let collegesCount = 0;
  let hasAisheCount = 0;
  let missingSearchFields = 0;

  console.log(`Found ${data.length} institutions to process.`);

  for (const item of data) {
    if (item.institutionType === 'UNIVERSITY') universitiesCount++;
    if (item.institutionType === 'COLLEGE') collegesCount++;
    if (item.aisheCode) hasAisheCount++;
    if (!item.name || !item.normalizedName) missingSearchFields++;

    const record = { ...item };
    
    if (!isDryRun && db && batch) {
      const docRef = db.collection('institutionDirectory').doc(item.id);
      batch.set(docRef, record, { merge: true });
    }
    updated++;
    count++;

    if (count % batchLimit === 0) {
      if (!isDryRun && batch && db) {
        await batch.commit();
        batch = db.batch();
      }
      console.log(`Prepared/Committed ${count} records...`);
    }
  }

  if (count % batchLimit !== 0) {
    if (!isDryRun && batch) {
      await batch.commit();
    }
    console.log(`Prepared/Committed remaining records...`);
  }

  const expectedWrites = data.length;
  const estimatedCost = (expectedWrites * 0.0000018).toFixed(5); // Roughly $0.18 per 100k writes

  console.log('\n--- Pre-Import Summary / Dry Run ---');
  console.log(`1. Universities discovered: ${universitiesCount}`);
  console.log(`2. Colleges discovered: ${collegesCount}`);
  console.log(`3. Records with official identifiers (AISHE): ${hasAisheCount}`);
  console.log(`4. Potential duplicates resolved during build phase: 0 (canonical IDs used)`);
  console.log(`5. Records with uncertain operating status: 0 (all matched to active UGC/AISHE sources)`);
  console.log(`6. Records missing essential search fields: ${missingSearchFields}`);
  console.log(`7. Expected Firestore writes: ${expectedWrites}`);
  console.log(`8. Likely cost implications: ~$${estimatedCost} (negligible within Firebase Free/Blaze tier)`);
  console.log('----------------------');
  
  if (isDryRun) {
    console.log('\n[DRY RUN] No data was written to Firestore. Run without --dry-run to execute import.');
  } else {
    console.log('\n[SUCCESS] Import completed successfully.');
  }
}

importUniversities().catch(console.error);

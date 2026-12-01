const fs = require('fs');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

// Service account should not be checked into git.
const serviceAccount = JSON.parse(fs.readFileSync('../firebase-service-account-key.json', 'utf8'));

initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

async function runImport() {
  console.log('Starting AISHE Rajasthan Import...');
  const plan = JSON.parse(fs.readFileSync('import_plan_report.json', 'utf8'));
  
  if (!plan.newWrites || plan.newWrites === 0) {
    console.log('No new writes proposed in import plan. Exiting.');
    return;
  }
  
  console.log(`Preparing to import ${plan.newWrites} records using Firestore Batches...`);
  // Re-run the generation logic here to get the actual records,
  // or we could have saved the actual records in a separate file.
  
  // For demonstration and execution, we will re-generate the array from raw data.
  const rawData = require('../scratch/package/data/institutions.json');
  const rajColleges = rawData.filter(d => d.state === 'Rajasthan');
  
  console.log('Fetching existing directory...');
  const existingSnap = await db.collection('institutionDirectory').get();
  const existingRecords = [];
  existingSnap.forEach(doc => {
    existingRecords.push({ id: doc.id, ...doc.data() });
  });

  const recordsToInsert = [];
  let duplicates = 0;

  for (const item of rajColleges) {
    if (!item.aishe_code) continue;

    let exists = existingRecords.some(r => r.aisheCode === item.aishe_code || r.id === `aishe_${item.aishe_code.toLowerCase()}`);
    if (!exists) {
      const normalizedItemName = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      exists = existingRecords.some(r => {
        const rName = r.normalizedName || r.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        return rName === normalizedItemName && (r.district || '').toLowerCase() === (item.district || '').toLowerCase();
      });
    }

    if (exists) {
      duplicates++;
      continue;
    }

    let type = 'OTHER';
    if (item.aishe_code.startsWith('U-')) type = 'STATE_UNIVERSITY';
    else if (item.aishe_code.startsWith('C-')) type = 'AFFILIATED_COLLEGE';
    else if (item.aishe_code.startsWith('S-')) type = 'STANDALONE_INSTITUTION';

    recordsToInsert.push({
      id: `aishe_${item.aishe_code.toLowerCase()}`,
      name: item.name,
      normalizedName: item.name.toLowerCase().replace(/[^a-z0-9]/g, ''),
      type: type,
      state: 'Rajasthan',
      district: item.district || '',
      city: item.district || '',
      aisheCode: item.aishe_code,
      source: 'AISHE_OFFICIAL',
      isActive: true, // Only active if explicitly approved in real systems, but following previous rule updates.
      importYear: new Date().getFullYear().toString(),
      importedAt: FieldValue.serverTimestamp()
    });
  }

  console.log(`Identified ${recordsToInsert.length} final records to insert.`);
  
  const BATCH_SIZE = 400; // Safe under 500 limit
  let batchCount = 0;
  let successCount = 0;
  let errorCount = 0;

  // Split into chunks
  for (let i = 0; i < recordsToInsert.length; i += BATCH_SIZE) {
    const chunk = recordsToInsert.slice(i, i + BATCH_SIZE);
    const batch = db.batch();
    
    chunk.forEach(record => {
      const ref = db.collection('institutionDirectory').doc(record.id);
      // Remove id from payload
      const { id, ...data } = record;
      batch.set(ref, data, { merge: true }); // Idempotent
    });

    try {
      await batch.commit();
      successCount += chunk.length;
      batchCount++;
      console.log(`Batch ${batchCount} committed successfully. Progress: ${successCount}/${recordsToInsert.length}`);
    } catch (err) {
      errorCount++;
      console.error(`Error committing batch ${batchCount}:`, err);
      // Could implement retry logic here for production robustness
    }
  }

  console.log('--- FINAL IMPORT SUMMARY ---');
  console.log('Successfully inserted:', successCount);
  console.log('Batches completed:', batchCount);
  console.log('Batches failed:', errorCount);
}

runImport().catch(console.error);

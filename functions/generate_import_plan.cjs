const fs = require('fs');

// The original raw AISHE data
const rawData = require('../scratch/package/data/institutions.json');
// wait, requiring a TS file in node might fail. Let's just read it or parse it, or we can just fetch the existing directory from firestore via admin sdk.

// We will fetch existing directory from firestore.
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = JSON.parse(fs.readFileSync('../firebase-service-account-key.json', 'utf8'));

initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

async function analyze() {
  console.log('Fetching existing directory...');
  const existingSnap = await db.collection('institutionDirectory').get();
  const existingRecords = [];
  existingSnap.forEach(doc => {
    existingRecords.push({ id: doc.id, ...doc.data() });
  });
  console.log(`Found ${existingRecords.length} existing records in Firestore.`);

  const rajColleges = rawData.filter(d => d.state === 'Rajasthan');
  console.log(`Found ${rajColleges.length} Rajasthan institutions in AISHE dataset.`);

  const newRecords = [];
  let duplicates = 0;
  let missingId = 0;

  for (const item of rajColleges) {
    if (!item.aishe_code) {
      missingId++;
      continue;
    }

    // Check if already exists based on AISHE code
    let exists = existingRecords.some(r => r.aisheCode === item.aishe_code || r.id === `aishe_${item.aishe_code.toLowerCase()}`);
    
    // Secondary matching by normalized name + district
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

    // Determine type
    let type = 'OTHER';
    if (item.aishe_code.startsWith('U-')) type = 'STATE_UNIVERSITY'; // Simplification, could be CENTRAL or PRIVATE
    else if (item.aishe_code.startsWith('C-')) type = 'AFFILIATED_COLLEGE';
    else if (item.aishe_code.startsWith('S-')) type = 'STANDALONE_INSTITUTION';

    newRecords.push({
      id: `aishe_${item.aishe_code.toLowerCase()}`,
      name: item.name,
      normalizedName: item.name.toLowerCase().replace(/[^a-z0-9]/g, ''),
      type: type,
      state: 'Rajasthan',
      district: item.district || '',
      city: item.district || '', // Fallback
      aisheCode: item.aishe_code,
      source: 'AISHE_OFFICIAL',
      isActive: true,
      importYear: new Date().getFullYear().toString(),
      importedAt: new Date().toISOString()
    });
  }

  console.log('--- ANALYSIS REPORT ---');
  console.log('Total AISHE Rajasthan Records:', rajColleges.length);
  console.log('Duplicates skipped:', duplicates);
  console.log('Missing AISHE code skipped:', missingId);
  console.log('Proposed New Writes:', newRecords.length);

  fs.writeFileSync('import_plan_report.json', JSON.stringify({
    total: rajColleges.length,
    duplicates,
    missingId,
    newWrites: newRecords.length,
    sample: newRecords.slice(0, 5)
  }, null, 2));

  console.log('Saved import_plan_report.json for review.');
}

analyze().catch(console.error);

const fs = require('fs');
const path = require('path');
const { initializeApp, applicationDefault, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const compPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');
const compBackupPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json.backup');

if (!fs.existsSync(compBackupPath)) {
  fs.copyFileSync(compPath, compBackupPath);
  console.log('Created backup of comprehensive directory.');
}

const compData = JSON.parse(fs.readFileSync(compPath, 'utf8'));
console.log(`Initial directory records: ${compData.length}`);

// Initialize Firebase Admin via GOOGLE_APPLICATION_CREDENTIALS or ADC
let db = null;
try {
  const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
    ? path.resolve(process.env.GOOGLE_APPLICATION_CREDENTIALS)
    : null;
  if (keyPath && fs.existsSync(keyPath)) {
    const sa = require(keyPath);
    initializeApp({ credential: cert(sa) });
  } else {
    initializeApp({ credential: applicationDefault() });
  }
  db = getFirestore();
  console.log('Connected to Firebase Admin Firestore.');
} catch (e) {
  console.warn('Firebase Admin not initialized:', e.message);
}

// 7 New Unique Records
const newInstitutions = [
  {
    id: 'coll-rj-univ-rajasthan-college',
    name: 'University Rajasthan College',
    normalizedName: 'university rajasthan college',
    aliases: ['Rajasthan College', 'Rajasthan College, Jaipur', 'University Rajasthan College, Jaipur'],
    institutionType: 'COLLEGE',
    managementType: 'GOVERNMENT',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Jaipur',
    parentUniversity: 'University of Rajasthan',
    parentUniversityId: 'univ-raj-001',
    aisheCode: null,
    address: null,
    sourceName: 'USER_SUPPLIED_CANDIDATE_LIST',
    sourceRetrievedAt: new Date().toISOString(),
    isActive: true,
    verificationStatus: 'PENDING_VERIFICATION',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'coll-rj-maharaja-college',
    name: 'Maharaja College',
    normalizedName: 'maharaja college',
    aliases: ['University Maharaja College', 'University Maharaja\'s College, Jaipur', 'Maharaja College, Jaipur'],
    institutionType: 'COLLEGE',
    managementType: 'GOVERNMENT',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Jaipur',
    parentUniversity: 'University of Rajasthan',
    parentUniversityId: 'univ-raj-001',
    aisheCode: null,
    address: null,
    sourceName: 'USER_SUPPLIED_CANDIDATE_LIST',
    sourceRetrievedAt: new Date().toISOString(),
    isActive: true,
    verificationStatus: 'PENDING_VERIFICATION',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'coll-rj-govt-college-chomu',
    name: 'Government College Chomu',
    normalizedName: 'government college chomu',
    aliases: ['Govt. College, Chomu', 'Govt College Chomu'],
    institutionType: 'COLLEGE',
    managementType: 'GOVERNMENT',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Chomu',
    aisheCode: null,
    address: null,
    sourceName: 'USER_SUPPLIED_CANDIDATE_LIST',
    sourceRetrievedAt: new Date().toISOString(),
    isActive: true,
    verificationStatus: 'PENDING_VERIFICATION',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'coll-rj-jecrc-foundation',
    name: 'JECRC Foundation',
    normalizedName: 'jecrc foundation',
    aliases: ['Jaipur Engineering College and Research Centre', 'JECRC', 'JECRC Foundation, Jaipur'],
    institutionType: 'COLLEGE',
    managementType: 'PRIVATE',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Jaipur',
    aisheCode: null,
    address: null,
    sourceName: 'USER_SUPPLIED_CANDIDATE_LIST',
    sourceRetrievedAt: new Date().toISOString(),
    isActive: true,
    verificationStatus: 'PENDING_VERIFICATION',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'coll-rj-lal-bahadur-shastri-pg-college',
    name: 'Lal Bahadur Shastri P.G. College',
    normalizedName: 'lal bahadur shastri p g college',
    aliases: ['Lal Bahadur Shastri PG College', 'LBS College Jaipur', 'Lal Bahadur Shastri College, Tilak Nagar, Jaipur'],
    institutionType: 'COLLEGE',
    managementType: 'PRIVATE',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Jaipur',
    aisheCode: null,
    address: null,
    sourceName: 'USER_SUPPLIED_CANDIDATE_LIST',
    sourceRetrievedAt: new Date().toISOString(),
    isActive: true,
    verificationStatus: 'PENDING_VERIFICATION',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'coll-rj-vidhyasthali-law-college',
    name: 'Vidhyasthali Law College',
    normalizedName: 'vidhyasthali law college',
    aliases: ['Vidhyasthali Law College, Jaipur', 'Vidhyasthali Law College, Durgapura'],
    institutionType: 'COLLEGE',
    managementType: 'PRIVATE',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Jaipur',
    aisheCode: null,
    address: null,
    sourceName: 'USER_SUPPLIED_CANDIDATE_LIST',
    sourceRetrievedAt: new Date().toISOString(),
    isActive: true,
    verificationStatus: 'PENDING_VERIFICATION',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'coll-rj-seedling-academy-design-tech',
    name: 'Seedling Academy of Design Technology and Management',
    normalizedName: 'seedling academy of design technology and management',
    aliases: ['Seedling Academy', 'Seedling Academy of Design Technology and Management, Jaipur'],
    institutionType: 'COLLEGE',
    managementType: 'PRIVATE',
    state: 'Rajasthan',
    district: 'Jaipur',
    city: 'Jaipur',
    aisheCode: null,
    address: null,
    sourceName: 'USER_SUPPLIED_CANDIDATE_LIST',
    sourceRetrievedAt: new Date().toISOString(),
    isActive: true,
    verificationStatus: 'PENDING_VERIFICATION',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

// Existing records to update with aliases and missing details
const existingUpdates = [
  {
    id: 'univ-rj-u-0949', // Bhartiya Skill Development University
    alias: 'Bharatiya Skill Development University',
    district: 'Jaipur',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-39206', // S S Jain Subodh P G College, Jaipur
    alias: 'S.S. Jain Subodh P.G. College',
    district: 'Jaipur',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-raj-001', // University of Rajasthan
    alias: 'University of Rajasthan',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'univ-rj-u-0420', // RUHS
    alias: 'Rajasthan University of Health Sciences',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'univ-raj-009', // MNIT
    alias: 'Malaviya National Institute of Technology Jaipur',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'univ-rj-u-1112', // Dr. Bhimrao Ambedkar Law University
    alias: 'Dr. Bhimrao Ambedkar Law University',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'univ-rj-u-1059', // Haridev Joshi University
    alias: 'Haridev Joshi University of Journalism and Mass Communication',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'univ-raj-013', // Manipal
    alias: 'Manipal University Jaipur',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-raj-014', // Amity
    alias: 'Amity University Rajasthan',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0741', // JECRC University
    alias: 'JECRC University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-raj-015', // Poornima University
    alias: 'Poornima University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0401', // Jaipur National University
    alias: 'Jaipur National University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0748', // VGU
    alias: 'Vivekananda Global University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0427', // Suresh Gyan Vihar
    alias: 'Suresh Gyan Vihar University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0415', // NIMS
    alias: 'NIMS University Rajasthan',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0398', // Jagan Nath
    alias: 'Jagan Nath University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0657', // JK Lakshmipat
    alias: 'JK Lakshmipat University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0851', // IIHMR
    alias: 'IIHMR University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0871', // ICFAI
    alias: 'ICFAI University Jaipur',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0732', // MGUMST
    alias: 'Mahatma Gandhi University of Medical Sciences and Technology',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0965', // Maharaj Vinayak
    alias: 'Maharaj Vinayak Global University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0842', // Maharishi Arvind
    alias: 'Maharishi Arvind University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0409', // MJRP
    alias: 'Mahatma Jyoti Rao Phoole University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-1038', // Apex University
    alias: 'Apex University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0756', // UEM
    alias: 'University of Engineering and Management Jaipur',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0874', // University of Technology
    alias: 'University of Technology Jaipur',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-1079', // Nirwan
    alias: 'Nirwan University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0607', // Homeopathy
    alias: 'Homeopathy University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0404', // Jayoti Vidyapeeth
    alias: 'Jyoti Vidyapeeth Women\'s University',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0816', // Pratap
    alias: 'Pratap University',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-38920', // Maharani College
    alias: 'Maharani College',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'coll-rj-c-50597', // Govt College Jaipur
    alias: 'Government College Jaipur',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'coll-rj-c-70472', // Govt College Jagatpura
    alias: 'Government College Jagatpura',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'coll-rj-c-62498', // Govt Girls College Kishanpole
    alias: 'Government Girls College Kishanpole',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'coll-rj-c-26623', // Govt Maharaj Acharya
    alias: 'Government Maharaj Acharya Sanskrit College',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'coll-rj-c-40609', // Govt Girls College Chomu
    alias: 'Government Girls College Chomu',
    managementType: 'GOVERNMENT'
  },
  {
    id: 'coll-rj-c-25178', // RIET
    alias: 'Rajasthan Institute of Engineering and Technology',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-25117', // Arya College of Engineering & IT
    alias: 'Arya College of Engineering and IT',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-25173', // Poornima College of Engineering
    alias: 'Poornima College of Engineering',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-25192', // GIT
    alias: 'Global Institute of Technology',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-25227', // Apex Institute of Engg
    alias: 'Apex Institute of Engineering and Technology',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-25186', // Compucom
    alias: 'Compucom Institute of Technology and Management',
    managementType: 'PRIVATE'
  },
  {
    id: 'coll-rj-c-38839', // St. Wilfred's
    alias: 'St. Wilfred\'s P.G. College',
    managementType: 'PRIVATE'
  },
  {
    id: 'univ-rj-u-0394', // IIS
    alias: 'IIS (Deemed to be University)',
    managementType: 'PRIVATE'
  }
];

async function applyDatasetUpdates() {
  const isDryRun = process.argv.includes('--dry-run');
  console.log(`\nExecuting import ${isDryRun ? '[DRY RUN]' : '[LIVE UPDATE]'}...`);

  // 1. Update existing records with aliases and missing metadata
  let updatedExistingCount = 0;
  existingUpdates.forEach(update => {
    const record = compData.find(x => x.id === update.id);
    if (record) {
      record.aliases = record.aliases || [];
      if (update.alias && !record.aliases.includes(update.alias) && record.name !== update.alias) {
        record.aliases.push(update.alias);
      }
      if (update.district && !record.district) {
        record.district = update.district;
      }
      if (update.managementType && !record.managementType) {
        record.managementType = update.managementType;
      }
      record.updatedAt = new Date().toISOString();
      updatedExistingCount++;
    } else {
      console.warn(`WARNING: Record to update not found: ${update.id}`);
    }
  });
  console.log(`Enriched existing records: ${updatedExistingCount}`);

  // 2. Add new unique records (idempotent: check by ID first)
  let addedCount = 0;
  newInstitutions.forEach(newInst => {
    const existingIndex = compData.findIndex(x => x.id === newInst.id);
    if (existingIndex === -1) {
      compData.push(newInst);
      addedCount++;
      console.log(`Added new institution: [${newInst.id}] "${newInst.name}" (${newInst.managementType} ${newInst.institutionType})`);
    } else {
      console.log(`Institution [${newInst.id}] already present (idempotent, skipping insert).`);
    }
  });

  console.log(`New unique institutions added: ${addedCount}`);
  console.log(`Total directory records after update: ${compData.length}`);

  // 3. Save JSON if not dry run
  if (!isDryRun) {
    fs.writeFileSync(compPath, JSON.stringify(compData, null, 2), 'utf8');
    console.log(`Saved updated directory to ${compPath}`);
  }

  // 4. Update Firestore if connected and not dry run
  if (!isDryRun && db) {
    console.log('\n--- Syncing Updates to Firestore institutionDirectory ---');
    let batch = db.batch();
    let batchOps = 0;

    // Sync updated existing
    for (const update of existingUpdates) {
      const record = compData.find(x => x.id === update.id);
      if (record) {
        const ref = db.collection('institutionDirectory').doc(record.id);
        batch.set(ref, record, { merge: true });
        batchOps++;
      }
    }

    // Sync new institutions
    for (const newInst of newInstitutions) {
      const ref = db.collection('institutionDirectory').doc(newInst.id);
      batch.set(ref, newInst, { merge: true });
      batchOps++;
    }

    await batch.commit();
    console.log(`Committed ${batchOps} document updates to Firestore.`);
  }

  console.log('\n=== IMPORT AND SYNC COMPLETED SUCCESSFULLY ===');
}

applyDatasetUpdates().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});

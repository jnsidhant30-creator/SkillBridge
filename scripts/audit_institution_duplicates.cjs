const fs = require('fs');
const path = require('path');

const compPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');
const univPath = path.join(__dirname, '../src/data/rajasthanUniversities.json');

// 1. Back up files first
const compBackupPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json.backup');
const univBackupPath = path.join(__dirname, '../src/data/rajasthanUniversities.json.backup');

if (!fs.existsSync(compBackupPath)) {
  fs.copyFileSync(compPath, compBackupPath);
  console.log('Backed up rajasthanComprehensiveDirectory.json to .backup');
}
if (!fs.existsSync(univBackupPath)) {
  fs.copyFileSync(univPath, univBackupPath);
  console.log('Backed up rajasthanUniversities.json to .backup');
}

const compData = JSON.parse(fs.readFileSync(compPath, 'utf8'));
const univData = JSON.parse(fs.readFileSync(univPath, 'utf8'));

console.log(`Total records in rajasthanComprehensiveDirectory.json: ${compData.length}`);
console.log(`Total records in rajasthanUniversities.json: ${univData.length}`);

// Normalization function
function normalize(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,\-\/#!$%\^&\*;:{}=\-_`~()]/g, '')
    .trim();
}

// Audit 1: Duplicate IDs within comprehensive directory
const idMap = new Map();
const duplicateIds = [];
compData.forEach((item, index) => {
  if (idMap.has(item.id)) {
    duplicateIds.push({ id: item.id, firstIndex: idMap.get(item.id), duplicateIndex: index, item });
  } else {
    idMap.set(item.id, index);
  }
});

// Audit 2: Duplicate AISHE codes within comprehensive directory (excluding items without AISHE code)
const aisheMap = new Map();
const duplicateAishe = [];
compData.forEach((item, index) => {
  if (item.aisheCode) {
    const code = item.aisheCode.trim().toUpperCase();
    if (aisheMap.has(code)) {
      duplicateAishe.push({ code, existing: aisheMap.get(code), duplicate: item });
    } else {
      aisheMap.set(code, item);
    }
  }
});

// Audit 3: Exact normalized name + same district/city
const nameLocMap = new Map();
const duplicateNameLoc = [];
compData.forEach((item, index) => {
  const normName = normalize(item.name);
  const loc = normalize(item.district || item.city || '');
  const key = `${normName}:::${loc}`;
  if (nameLocMap.has(key)) {
    duplicateNameLoc.push({ key, existing: nameLocMap.get(key), duplicate: item });
  } else {
    nameLocMap.set(key, item);
  }
});

// Audit 4: Name duplicates across different IDs with same or different locations
const nameMap = new Map();
const allNameDuplicates = [];
compData.forEach((item, index) => {
  const normName = normalize(item.name);
  if (!nameMap.has(normName)) {
    nameMap.set(normName, [item]);
  } else {
    nameMap.get(normName).push(item);
  }
});

for (const [normName, items] of nameMap.entries()) {
  if (items.length > 1) {
    allNameDuplicates.push({ normName, count: items.length, items });
  }
}

// Audit 5: rajasthanUniversities.json duplicates
const univIdMap = new Map();
const univDupIds = [];
univData.forEach((item, index) => {
  if (univIdMap.has(item.id)) {
    univDupIds.push(item);
  } else {
    univIdMap.set(item.id, index);
  }
});

console.log('\n--- AUDIT RESULTS ---');
console.log(`Duplicate IDs in comprehensive directory: ${duplicateIds.length}`);
console.log(`Duplicate AISHE codes in comprehensive directory: ${duplicateAishe.length}`);
console.log(`Duplicate (Normalized Name + Location) pairs: ${duplicateNameLoc.length}`);
console.log(`Names appearing more than once across all records: ${allNameDuplicates.length}`);
console.log(`Duplicate IDs in rajasthanUniversities.json: ${univDupIds.length}`);

// Write detailed JSON audit report
const report = {
  scannedRecords: {
    comprehensive: compData.length,
    universities: univData.length,
  },
  duplicateIds: duplicateIds.map(d => ({ id: d.id, first: d.firstIndex, dup: d.duplicateIndex })),
  duplicateAishe: duplicateAishe.map(d => ({
    aisheCode: d.code,
    existingId: d.existing.id,
    existingName: d.existing.name,
    existingDistrict: d.existing.district,
    duplicateId: d.duplicate.id,
    duplicateName: d.duplicate.name,
    duplicateDistrict: d.duplicate.district,
  })),
  duplicateNameLoc: duplicateNameLoc.map(d => ({
    name: d.duplicate.name,
    district: d.duplicate.district || d.duplicate.city,
    existingId: d.existing.id,
    existingAishe: d.existing.aisheCode,
    duplicateId: d.duplicate.id,
    duplicateAishe: d.duplicate.aisheCode,
  })),
  nameDuplicateSample: allNameDuplicates.slice(0, 20).map(d => ({
    normName: d.normName,
    count: d.count,
    locations: d.items.map(i => `${i.id} (${i.district || i.city || 'N/A'}, AISHE: ${i.aisheCode || 'None'})`),
  })),
};

const scratchDir = path.join(__dirname, '../scratch');
if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });

console.log('\n--- DETAILED DUPLICATE AISHE CODES ---');
duplicateAishe.forEach(d => {
  console.log(`AISHE: ${d.code}`);
  console.log(`  Record 1: ID=${d.existing.id}, Name="${d.existing.name}", District=${d.existing.district}`);
  console.log(`  Record 2: ID=${d.duplicate.id}, Name="${d.duplicate.name}", District=${d.duplicate.district}`);
});

console.log('\n--- DETAILED DUPLICATE (NAME + LOCATION) ---');
duplicateNameLoc.forEach(d => {
  console.log(`Key: ${d.key}`);
  console.log(`  Record 1: ID=${d.existing.id}, AISHE=${d.existing.aisheCode}, Name="${d.existing.name}", District=${d.existing.district}`);
  console.log(`  Record 2: ID=${d.duplicate.id}, AISHE=${d.duplicate.aisheCode}, Name="${d.duplicate.name}", District=${d.duplicate.district}`);
});

console.log('\n--- ALL NAMES APPEARING MORE THAN ONCE ---');
allNameDuplicates.forEach(d => {
  console.log(`Name: "${d.normName}" (count=${d.count})`);
  d.items.forEach(i => {
    console.log(`  ID=${i.id}, AISHE=${i.aisheCode}, District=${i.district || i.city}`);
  });
});

fs.writeFileSync(path.join(scratchDir, 'institution_audit_report.json'), JSON.stringify(report, null, 2));
console.log('\nWrote full audit to scratch/institution_audit_report.json');

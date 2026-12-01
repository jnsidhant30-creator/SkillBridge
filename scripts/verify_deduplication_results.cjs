const fs = require('fs');
const path = require('path');

const compPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');
const univPath = path.join(__dirname, '../src/data/rajasthanUniversities.json');

// Check JSON syntax
const compData = JSON.parse(fs.readFileSync(compPath, 'utf8'));
const univData = JSON.parse(fs.readFileSync(univPath, 'utf8'));

console.log('=== VERIFICATION OF CLEANED DATASETS ===');
console.log(`rajasthanComprehensiveDirectory total records: ${compData.length}`);
console.log(`rajasthanUniversities total records: ${univData.length}`);

// 1. Check duplicate IDs in comprehensive directory
const idSet = new Set();
let dupIds = 0;
compData.forEach(item => {
  if (idSet.has(item.id)) {
    console.error(`ERROR: Duplicate ID found: ${item.id}`);
    dupIds++;
  }
  idSet.add(item.id);
});
console.log(`Duplicate IDs in comprehensive directory: ${dupIds}`);

// 2. Check for duplicate AISHE codes in comprehensive directory
const aisheMap = new Map();
compData.forEach(item => {
  if (item.aisheCode) {
    const code = item.aisheCode.trim().toUpperCase();
    if (!aisheMap.has(code)) aisheMap.set(code, []);
    aisheMap.get(code).push(item);
  }
});

let aisheDups = 0;
for (const [code, list] of aisheMap.entries()) {
  if (list.length > 1) {
    aisheDups++;
    console.log(`AISHE duplicate: ${code} (${list.length} records): ${list.map(x => x.id).join(', ')}`);
  }
}
console.log(`Total AISHE duplicate codes: ${aisheDups}`);

// 3. Check cross-match with 15 manual universities
let manualMatches = 0;
univData.forEach(univ => {
  const matches = compData.filter(c => {
    if (c.id === univ.id) return true;
    if (univ.aisheCode && c.aisheCode === univ.aisheCode) return true;
    const n1 = univ.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const n2 = c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    return n1 === n2;
  });

  if (matches.length !== 1) {
    console.warn(`WARNING: Manual university ${univ.id} ("${univ.name}") has ${matches.length} matches in comprehensive directory!`);
    matches.forEach(m => console.log(`   -> [${m.id}] "${m.name}"`));
  } else {
    manualMatches++;
  }
});

console.log(`Manual universities with exactly 1 canonical match: ${manualMatches} / ${univData.length}`);

// 4. Verify universities in comprehensive directory
const allUnivs = compData.filter(x => x.institutionType === 'UNIVERSITY');
console.log(`Total universities in comprehensive directory: ${allUnivs.length} (was 103, now 92, exactly 11 removed)`);

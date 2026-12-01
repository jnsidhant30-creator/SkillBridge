const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

// Check 1: All duplicate AISHE codes
const aisheGroups = new Map();
compData.forEach((item, idx) => {
  if (item.aisheCode) {
    const code = item.aisheCode.trim().toUpperCase();
    if (!aisheGroups.has(code)) aisheGroups.set(code, []);
    aisheGroups.get(code).push({ idx, item });
  }
});

console.log('--- ALL AISHE DUPLICATES ---');
let totalAisheDups = 0;
for (const [code, list] of aisheGroups.entries()) {
  if (list.length > 1) {
    totalAisheDups++;
    console.log(`\nAISHE Code: ${code} (${list.length} records):`);
    list.forEach(({ idx, item }) => {
      console.log(`  [idx ${idx}] ID=${item.id}, Name="${item.name}", District=${item.district || item.city}, Type=${item.institutionType}`);
    });
  }
}

// Check 2: All duplicate IDs
const idGroups = new Map();
compData.forEach((item, idx) => {
  if (!idGroups.has(item.id)) idGroups.set(item.id, []);
  idGroups.get(item.id).push({ idx, item });
});

let totalIdDups = 0;
for (const [id, list] of idGroups.entries()) {
  if (list.length > 1) {
    totalIdDups++;
    console.log(`Duplicate ID: ${id}`);
  }
}
console.log(`\nTotal duplicate IDs: ${totalIdDups}`);

// Check 3: Check fuzzy name matches within the same district
function cleanName(n) {
  return n.toLowerCase()
    .replace(/\b(college|university|institute|vidyapeeth|vidyapith|tt|t\.t\.|of|the|for|and|&)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

const cleanedGroups = new Map();
compData.forEach((item, idx) => {
  const cn = cleanName(item.name);
  const dist = (item.district || item.city || '').toLowerCase().trim();
  const key = `${dist}:::${cn}`;
  if (cn.length >= 5) {
    if (!cleanedGroups.has(key)) cleanedGroups.set(key, []);
    cleanedGroups.get(key).push({ idx, item });
  }
});

console.log('\n--- POTENTIAL SIMILAR INSTITUTIONS IN SAME DISTRICT ---');
let similarCount = 0;
for (const [key, list] of cleanedGroups.entries()) {
  if (list.length > 1) {
    similarCount++;
    console.log(`\nKey: ${key} (${list.length} records):`);
    list.forEach(({ item }) => {
      console.log(`  ID=${item.id}, AISHE=${item.aisheCode}, Name="${item.name}", Type=${item.institutionType}`);
    });
  }
}
console.log(`\nTotal similar groups in same district: ${similarCount}`);

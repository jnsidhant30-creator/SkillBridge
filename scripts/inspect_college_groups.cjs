const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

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

console.log('--- DETAILED INSPECTION OF POTENTIAL COLLEGE DUPLICATES ---');
for (const [key, list] of cleanedGroups.entries()) {
  if (list.length > 1) {
    // If it's the known universities, skip
    if (list.some(x => x.item.institutionType === 'UNIVERSITY')) {
      console.log(`\n[UNIVERSITY PAIR] Key: ${key}`);
      list.forEach(({ item }) => console.log(`  ID=${item.id}, AISHE=${item.aisheCode}, Name="${item.name}"`));
      continue;
    }

    console.log(`\n[COLLEGE GROUP] Key: ${key} (${list.length} records):`);
    list.forEach(({ item }) => {
      console.log(`  ID=${item.id}`);
      console.log(`    Name: "${item.name}"`);
      console.log(`    AISHE: ${item.aisheCode}`);
      console.log(`    District: ${item.district}, City: ${item.city}`);
      console.log(`    Address: ${item.address}`);
      console.log(`    AffiliatedTo: ${item.affiliatedTo}`);
    });
  }
}

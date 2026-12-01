const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

const colleges = compData.filter(d => d.institutionType === 'COLLEGE');
console.log(`Total colleges: ${colleges.length}`);

// Group by exact lowercase trimmed name
const nameGroups = new Map();
colleges.forEach(c => {
  const norm = c.name.trim().toLowerCase();
  if (!nameGroups.has(norm)) nameGroups.set(norm, []);
  nameGroups.get(norm).push(c);
});

console.log('\n--- EXACT NAME MATCHES IN COLLEGES ---');
let exactDupCount = 0;
for (const [norm, list] of nameGroups.entries()) {
  if (list.length > 1) {
    exactDupCount++;
    console.log(`\nName: "${norm}" (${list.length} records):`);
    list.forEach(item => {
      console.log(`  ID=${item.id}, AISHE=${item.aisheCode}, District=${item.district}`);
    });
  }
}
console.log(`\nTotal exact duplicate name groups among colleges: ${exactDupCount}`);

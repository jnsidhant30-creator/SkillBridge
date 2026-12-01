const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

const univs = compData.filter(x => x.institutionType === 'UNIVERSITY');
console.log(`Total universities in comprehensive directory: ${univs.length}`);

univs.forEach((u, i) => {
  console.log(`${i + 1}. [${u.id}] AISHE=${u.aisheCode || 'NONE'} | "${u.name}" | District=${u.district || u.city || 'NONE'}`);
});

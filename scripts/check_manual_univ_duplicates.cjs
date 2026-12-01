const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));
const univData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanUniversities.json'), 'utf8'));

console.log('--- CROSS-MATCHING THE 15 MANUAL UNIVERSITIES ---');

univData.forEach(univ => {
  console.log(`\nManual University: ${univ.id} - "${univ.name}"`);
  const matches = compData.filter(c => {
    // Exact ID
    if (c.id === univ.id) return true;
    // Matching AISHE code
    if (univ.aisheCode && c.aisheCode === univ.aisheCode) return true;
    // Similar name
    const n1 = univ.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const n2 = c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    return n1 === n2 || (n1.includes(n2) && n2.length > 10) || (n2.includes(n1) && n1.length > 10);
  });

  matches.forEach(m => {
    console.log(`  Match in Comprehensive: ID=${m.id}, AISHE=${m.aisheCode || 'None'}, Name="${m.name}", District=${m.district || m.city}`);
  });
});

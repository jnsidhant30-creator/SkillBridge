const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

for (let i = 1; i <= 15; i++) {
  const numStr = String(i).padStart(3, '0');
  const rajId = `univ-raj-${numStr}`;
  const inComp = compData.find(x => x.id === rajId);
  console.log(`\n=== Checking ${rajId} ===`);
  if (!inComp) {
    console.log(`NOT FOUND in compData!`);
    continue;
  }
  console.log(`Found: Name="${inComp.name}", AISHE="${inComp.aisheCode}", City="${inComp.city}", District="${inComp.district}"`);
}

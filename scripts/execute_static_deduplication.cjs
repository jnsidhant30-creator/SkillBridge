const fs = require('fs');
const path = require('path');

const compPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');
const univPath = path.join(__dirname, '../src/data/rajasthanUniversities.json');

const compData = JSON.parse(fs.readFileSync(compPath, 'utf8'));
const univData = JSON.parse(fs.readFileSync(univPath, 'utf8'));

console.log(`Original compData size: ${compData.length}`);
console.log(`Original univData size: ${univData.length}`);

// Map of canonical ID to enrichment details from redundant record
const mergers = [
  { canonicalId: 'univ-raj-002', redundantId: 'univ-rj-u-0419', aisheCode: 'U-0419', district: 'Kota' },
  { canonicalId: 'univ-raj-003', redundantId: 'univ-rj-u-0399', aisheCode: 'U-0399', district: 'Jodhpur' },
  { canonicalId: 'univ-raj-004', redundantId: 'univ-rj-u-0413', aisheCode: 'U-0413', district: 'Udaipur' },
  { canonicalId: 'univ-raj-005', redundantId: 'univ-rj-u-0408', aisheCode: 'U-0408', district: 'Ajmer' },
  { canonicalId: 'univ-raj-006', redundantId: 'univ-rj-u-0428', aisheCode: 'U-0428', district: 'Kota' },
  { canonicalId: 'univ-raj-007', redundantId: 'univ-rj-u-0392', aisheCode: 'U-0392', district: 'Ajmer' },
  { canonicalId: 'univ-raj-008', redundantId: 'univ-rj-u-0395', aisheCode: 'U-0395', district: 'Jodhpur' },
  { canonicalId: 'univ-raj-009', redundantId: 'univ-rj-u-0410', aisheCode: 'U-0410', district: 'Jaipur' },
  { canonicalId: 'univ-raj-010', redundantId: null, aisheCode: 'U-1010', district: 'Udaipur' },
  { canonicalId: 'univ-raj-011', redundantId: 'univ-rj-u-0391', aisheCode: 'U-0391', district: 'Jhunjhunu' },
  { canonicalId: 'univ-raj-013', redundantId: 'univ-rj-u-0749', aisheCode: 'U-0749', district: 'Jaipur' },
  { canonicalId: 'univ-raj-014', redundantId: 'univ-rj-u-0388', aisheCode: 'U-0388', district: 'Jaipur' },
];

const redundantIdSet = new Set(mergers.map(m => m.redundantId).filter(Boolean));

// 1. Enrich canonical records
let enrichedCount = 0;
mergers.forEach(m => {
  const record = compData.find(x => x.id === m.canonicalId);
  if (record) {
    if (!record.aisheCode && m.aisheCode) {
      record.aisheCode = m.aisheCode;
    }
    if (!record.district && m.district) {
      record.district = m.district;
    }
    enrichedCount++;
    console.log(`Enriched canonical record: ${record.id} ("${record.name}") -> AISHE: ${record.aisheCode}, District: ${record.district}`);
  }
});

// 2. Filter out redundant records
const cleanedCompData = compData.filter(item => {
  if (redundantIdSet.has(item.id)) {
    console.log(`Removing redundant record: ${item.id} ("${item.name}")`);
    return false;
  }
  return true;
});

console.log(`\nCompData before: ${compData.length}`);
console.log(`CompData after: ${cleanedCompData.length}`);
console.log(`Total removed: ${compData.length - cleanedCompData.length}`);

if (compData.length - cleanedCompData.length !== redundantIdSet.size) {
  throw new Error(`Expected to remove exactly ${redundantIdSet.size} records, but removed ${compData.length - cleanedCompData.length}`);
}

// 3. Write back cleaned JSON
fs.writeFileSync(compPath, JSON.stringify(cleanedCompData, null, 2), 'utf8');
console.log(`Successfully updated ${compPath}`);

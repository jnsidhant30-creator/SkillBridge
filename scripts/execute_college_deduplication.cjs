const fs = require('fs');
const path = require('path');

const compPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');
const compBackupPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json.backup');

// Ensure backup exists
if (!fs.existsSync(compBackupPath)) {
  fs.copyFileSync(compPath, compBackupPath);
  console.log(`Created backup at ${compBackupPath}`);
}

const compData = JSON.parse(fs.readFileSync(compPath, 'utf8'));
console.log(`Current compData total records: ${compData.length}`);

const collegeMergers = [
  {
    canonicalId: 'coll-rj-c-25086',
    redundantId: 'coll-rj-c-19486',
    name: 'Om Kothari Institute of Management & Research'
  },
  {
    canonicalId: 'coll-rj-c-26613',
    redundantId: 'coll-rj-c-64833',
    name: 'S.N. College of Education'
  },
  {
    canonicalId: 'coll-rj-c-69479',
    redundantId: 'coll-rj-c-47581',
    name: 'CHHATRAPATI SHIVAJI MAHAVIDYALAYA'
  },
  {
    canonicalId: 'coll-rj-c-38585',
    redundantId: 'coll-rj-c-39080',
    name: 'Shekhawati TT College, Jhunjhunun'
  },
  {
    canonicalId: 'coll-rj-c-26576',
    redundantId: 'coll-rj-c-38316',
    name: 'Siddharth Shiksha Sansthan'
  },
  {
    canonicalId: 'coll-rj-c-38289',
    redundantId: 'coll-rj-c-38376',
    name: 'Rajasthan TT College, Jhunjhunun'
  }
];

const redundantIds = new Set(collegeMergers.map(m => m.redundantId));

// Check each canonical and redundant record exists before removal
collegeMergers.forEach(m => {
  const canon = compData.find(x => x.id === m.canonicalId);
  const redund = compData.find(x => x.id === m.redundantId);
  if (!canon) console.error(`WARNING: Canonical record ${m.canonicalId} not found!`);
  if (!redund) console.error(`WARNING: Redundant record ${m.redundantId} not found!`);
  if (canon && redund) {
    console.log(`Verified pair: Canonical [${canon.id}] "${canon.name}" <= Redundant [${redund.id}] "${redund.name}"`);
  }
});

// Filter out redundant college records
const cleanedData = compData.filter(item => {
  if (redundantIds.has(item.id)) {
    console.log(`Removing redundant college record: ${item.id} ("${item.name}")`);
    return false;
  }
  return true;
});

console.log(`\nCompData records before: ${compData.length}`);
console.log(`CompData records after: ${cleanedData.length}`);
console.log(`Total removed: ${compData.length - cleanedData.length}`);

if (compData.length - cleanedData.length !== redundantIds.size) {
  throw new Error(`Expected to remove exactly ${redundantIds.size} records, but removed ${compData.length - cleanedData.length}`);
}

// Write cleaned directory back to disk
fs.writeFileSync(compPath, JSON.stringify(cleanedData, null, 2), 'utf8');
console.log(`Successfully updated and saved ${compPath}`);

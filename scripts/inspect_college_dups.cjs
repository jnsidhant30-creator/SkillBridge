const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

const ids = [
  'coll-rj-c-38585', 'coll-rj-c-39080',
  'coll-rj-c-38289', 'coll-rj-c-38376'
];

ids.forEach(id => {
  const item = compData.find(c => c.id === id);
  console.log(`\n--- Record ${id} ---`);
  console.log(JSON.stringify(item, null, 2));
});

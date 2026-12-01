const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

const testIds = [
  'univ-rj-u-0422',
  'univ-rj-u-0419',
  'univ-rj-u-0399',
  'univ-rj-u-0413',
  'univ-rj-u-0408',
  'univ-rj-u-0428',
  'univ-rj-u-0392',
  'univ-rj-u-0395',
  'univ-rj-u-0410',
  'univ-rj-u-1010',
  'univ-rj-u-0391',
  'univ-rj-u-0389',
  'univ-rj-u-0749',
  'univ-rj-u-0388',
  'univ-rj-u-0752'
];

testIds.forEach(id => {
  const f = compData.find(x => x.id === id);
  console.log(`${id}: ${f ? `FOUND - "${f.name}"` : 'NOT FOUND'}`);
});

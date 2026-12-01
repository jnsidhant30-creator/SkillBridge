const fs = require('fs');
const path = require('path');

const compData = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json'), 'utf8'));

// Normalize: remove all punctuation, collapse whitespace
function normPunct(s) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}

const map = new Map();
compData.forEach(item => {
  const key = `${item.institutionType}:::${item.district || ''}:::${normPunct(item.name)}`;
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(item);
});

console.log('--- INSTITUTIONS DIFFERING ONLY BY PUNCTUATION/WHITESPACE IN SAME DISTRICT ---');
let count = 0;
for (const [key, list] of map.entries()) {
  if (list.length > 1) {
    count++;
    console.log(`\nKey: ${key}`);
    list.forEach(i => {
      console.log(`  ID=${i.id}, AISHE=${i.aisheCode}, Name="${i.name}"`);
    });
  }
}
console.log(`\nTotal punctuation/whitespace duplicate groups: ${count}`);

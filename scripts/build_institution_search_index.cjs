const fs = require('fs');
const path = require('path');

const CANONICAL_INSTITUTION_MAP = {
  'univ-rj-u-0419': 'univ-raj-002', // Rajasthan Technical University
  'univ-rj-u-0399': 'univ-raj-003', // Jai Narain Vyas University
  'univ-rj-u-0413': 'univ-raj-004', // Mohanlal Sukhadia University
  'univ-rj-u-0408': 'univ-raj-005', // Maharshi Dayanand Saraswati University
  'univ-rj-u-0428': 'univ-raj-006', // Vardhman Mahaveer Open University
  'univ-rj-u-0392': 'univ-raj-007', // Central University of Rajasthan
  'univ-rj-u-0395': 'univ-raj-008', // Indian Institute of Technology Jodhpur
  'univ-rj-u-0410': 'univ-raj-009', // Malaviya National Institute of Technology Jaipur
  'univ-rj-u-0391': 'univ-raj-011', // Birla Institute of Technology and Science, Pilani
  'univ-rj-u-0749': 'univ-raj-013', // Manipal University Jaipur
  'univ-rj-u-0388': 'univ-raj-014', // Amity University Rajasthan
  // Colleges
  'coll-rj-c-19486': 'coll-rj-c-25086',
  'coll-rj-c-64833': 'coll-rj-c-26613',
  'coll-rj-c-47581': 'coll-rj-c-69479',
  'coll-rj-c-39080': 'coll-rj-c-38585',
  'coll-rj-c-38316': 'coll-rj-c-26576',
  'coll-rj-c-38376': 'coll-rj-c-38289',
};

function resolveCanonicalId(id) {
  return CANONICAL_INSTITUTION_MAP[id] || id;
}

function cleanName(name) {
  return (name || '').trim().replace(/\s+/g, ' ');
}

function normalizeKey(str) {
  return (str || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,\-_/&()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function main() {
  const compPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');
  const univPath = path.join(__dirname, '../src/data/rajasthanUniversities.json');
  const outputPath = path.join(__dirname, '../src/data/institutionSearchIndex.json');

  const compData = JSON.parse(fs.readFileSync(compPath, 'utf8'));
  const univData = fs.existsSync(univPath) ? JSON.parse(fs.readFileSync(univPath, 'utf8')) : [];

  const itemMap = new Map();

  // First process canonical universities
  for (const item of univData) {
    if (item.isActive === false) continue;
    const id = resolveCanonicalId(item.id);
    itemMap.set(id, {
      id,
      name: cleanName(item.name),
      type: 'University',
      location: item.district || item.city || item.state || 'Rajasthan',
      aliases: item.aliases || []
    });
  }

  // Then process comprehensive directory
  for (const item of compData) {
    if (item.isActive === false) continue;
    const canonicalId = resolveCanonicalId(item.id);

    // If canonical record already added from univData, enrich aliases
    if (itemMap.has(canonicalId)) {
      const existing = itemMap.get(canonicalId);
      const combinedAliases = new Set([...(existing.aliases || []), ...(item.aliases || []), item.name]);
      existing.aliases = Array.from(combinedAliases).filter(a => a && a !== existing.name);
      if (!existing.location && (item.district || item.city)) {
        existing.location = item.district || item.city;
      }
      continue;
    }

    const type = item.institutionType === 'UNIVERSITY' ? 'University' : (item.institutionType === 'COLLEGE' ? 'College' : (item.category || ''));
    const location = item.district || item.city || item.state || '';

    itemMap.set(canonicalId, {
      id: canonicalId,
      name: cleanName(item.name),
      type,
      location,
      aliases: item.aliases || []
    });
  }

  // Deduplicate entries that have exact same cleaned name and location
  const seenKeys = new Set();
  const searchIndex = [];

  for (const item of itemMap.values()) {
    const key = `${normalizeKey(item.name)}:::${normalizeKey(item.location)}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    searchIndex.push(item);
  }

  fs.writeFileSync(outputPath, JSON.stringify(searchIndex), 'utf8');
  console.log(`Successfully generated institutionSearchIndex.json with ${searchIndex.length} records.`);
  console.log(`Output: ${outputPath}`);
}

main();

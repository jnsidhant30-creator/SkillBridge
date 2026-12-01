const fs = require('fs');
const path = require('path');

const univPath = path.join(__dirname, '../src/data/rajasthanUniversities.json');
const univData = JSON.parse(fs.readFileSync(univPath, 'utf8'));

const aisheMap = {
  'univ-raj-001': { aisheCode: 'U-0422', district: 'Jaipur' },
  'univ-raj-002': { aisheCode: 'U-0419', district: 'Kota' },
  'univ-raj-003': { aisheCode: 'U-0399', district: 'Jodhpur' },
  'univ-raj-004': { aisheCode: 'U-0413', district: 'Udaipur' },
  'univ-raj-005': { aisheCode: 'U-0408', district: 'Ajmer' },
  'univ-raj-006': { aisheCode: 'U-0428', district: 'Kota' },
  'univ-raj-007': { aisheCode: 'U-0392', district: 'Ajmer' },
  'univ-raj-008': { aisheCode: 'U-0395', district: 'Jodhpur' },
  'univ-raj-009': { aisheCode: 'U-0410', district: 'Jaipur' },
  'univ-raj-010': { aisheCode: 'U-1010', district: 'Udaipur' },
  'univ-raj-011': { aisheCode: 'U-0391', district: 'Jhunjhunu' },
  'univ-raj-012': { aisheCode: 'U-0389', district: 'Tonk' },
  'univ-raj-013': { aisheCode: 'U-0749', district: 'Jaipur' },
  'univ-raj-014': { aisheCode: 'U-0388', district: 'Jaipur' },
  'univ-raj-015': { aisheCode: 'U-0752', district: 'Jaipur' },
};

univData.forEach(item => {
  if (aisheMap[item.id]) {
    item.aisheCode = aisheMap[item.id].aisheCode;
    item.district = aisheMap[item.id].district;
  }
});

fs.writeFileSync(univPath, JSON.stringify(univData, null, 2), 'utf8');
console.log('Successfully enriched rajasthanUniversities.json with AISHE codes and districts');

const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../functions/src/index.ts');
let content = fs.readFileSync(filePath, 'utf8');

const lines = content.split(/\r?\n/);
const filteredLines = lines.filter(line => {
  return !line.includes('./battles') && !line.includes('./community');
});

fs.writeFileSync(filePath, filteredLines.join('\n'), 'utf8');
console.log('Cleaned up functions/src/index.ts exports successfully');

import fs from 'fs';
import path from 'path';
import { globSync } from 'glob';

const files = globSync('src/**/*.tsx');
let removedCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  const original = content;

  // Remove import
  content = content.replace(/import\s*\{\s*ThemeSwitcher\s*\}\s*from\s*['"][^'"]*ThemeSwitcher['"];?\n?/g, '');
  
  // Remove component usage
  content = content.replace(/<ThemeSwitcher\s*\/>\n?/g, '');
  
  if (content !== original) {
    fs.writeFileSync(file, content, 'utf-8');
    removedCount++;
    console.log(`Updated ${file}`);
  }
}
console.log(`Removed ThemeSwitcher from ${removedCount} files.`);

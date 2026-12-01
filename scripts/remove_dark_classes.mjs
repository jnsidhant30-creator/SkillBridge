import fs from 'fs';
import path from 'path';
import { globSync } from 'glob';

const files = globSync('src/**/*.{tsx,ts}');
let modifiedCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  const original = content;

  // Match 'dark:' followed by any combination of word chars, hyphens, brackets, slashes, hash, dots, percent, colon
  content = content.replace(/dark:[\w\-\/\[\]\#\.\%\:]+/g, '');
  
  // Clean up any double spaces created by the removal
  content = content.replace(/ {2,}/g, ' ');
  // Clean up space before closing quote
  content = content.replace(/ +"/g, '"');
  content = content.replace(/ +'/g, "'");

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf-8');
    modifiedCount++;
  }
}
console.log(`Removed dark: classes safely from ${modifiedCount} files.`);

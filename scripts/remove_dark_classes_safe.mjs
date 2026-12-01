import fs from 'fs';
import { globSync } from 'glob';

const files = globSync('src/**/*.{tsx,ts}');
let fixedCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  const original = content;

  // Remove `dark:` prefixes from class strings
  // We use a regex that matches `dark:` followed by word chars, hyphens, brackets, slashes, hashes, dots, percents.
  // Note: we don't replace trailing spaces so we don't mess up spacing.
  // We just replace the `dark:[something]` with an empty string.
  content = content.replace(/dark:[a-zA-Z0-9\-\/\[\]\#\.\%]+/g, '');

  // Since we replaced the class with empty string, we might have double spaces inside strings.
  // We can clean them up, BUT we must use ` {2,}` (literal space), NOT `\s{2,}` (which destroys newlines).
  content = content.replace(/ {2,}/g, ' ');

  // Remove ThemeSwitcher component usage
  content = content.replace(/<ThemeSwitcher[^>]*\/>/g, '');
  content = content.replace(/import\s*\{\s*ThemeSwitcher\s*\}\s*from\s*['"][^'"]+['"];?/g, '');

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf-8');
    fixedCount++;
  }
}
console.log(`Cleaned dark mode from ${fixedCount} files.`);

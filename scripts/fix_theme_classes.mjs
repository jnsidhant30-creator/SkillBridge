import fs from 'fs';
import path from 'path';

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(filePath));
    } else if (filePath.endsWith('.tsx') || filePath.endsWith('.ts')) {
      results.push(filePath);
    }
  });
  return results;
}

const files = walk('./src');

let changedFiles = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  const original = content;

  // Backgrounds
  content = content.replace(/\bbg-white\b/g, 'bg-[var(--sb-card)]');
  content = content.replace(/\bbg-slate-50\b/g, 'bg-[var(--sb-bg)]');
  content = content.replace(/\bbg-slate-100\b/g, 'bg-[var(--sb-bg)]');
  content = content.replace(/\bbg-slate-800\b/g, 'bg-[var(--sb-surface)]');
  content = content.replace(/\bbg-slate-900\b/g, 'bg-[var(--sb-surface)]');
  content = content.replace(/\bbg-gray-50\b/g, 'bg-[var(--sb-bg)]');
  content = content.replace(/\bbg-gray-100\b/g, 'bg-[var(--sb-bg)]');
  content = content.replace(/\bbg-gray-800\b/g, 'bg-[var(--sb-surface)]');
  content = content.replace(/\bbg-gray-900\b/g, 'bg-[var(--sb-surface)]');

  // Text colors
  content = content.replace(/\btext-slate-900\b/g, 'text-[var(--sb-text)]');
  content = content.replace(/\btext-slate-800\b/g, 'text-[var(--sb-text)]');
  content = content.replace(/\btext-slate-700\b/g, 'text-[var(--sb-text)]');
  content = content.replace(/\btext-slate-600\b/g, 'text-[var(--sb-secondary-text)]');
  content = content.replace(/\btext-slate-500\b/g, 'text-[var(--sb-secondary-text)]');
  content = content.replace(/\btext-gray-900\b/g, 'text-[var(--sb-text)]');
  content = content.replace(/\btext-gray-800\b/g, 'text-[var(--sb-text)]');
  content = content.replace(/\btext-gray-700\b/g, 'text-[var(--sb-text)]');
  content = content.replace(/\btext-gray-600\b/g, 'text-[var(--sb-secondary-text)]');
  content = content.replace(/\btext-gray-500\b/g, 'text-[var(--sb-secondary-text)]');

  // Borders
  content = content.replace(/\bborder-slate-200\b/g, 'border-[var(--sb-border)]');
  content = content.replace(/\bborder-slate-300\b/g, 'border-[var(--border-strong)]');
  content = content.replace(/\bborder-gray-200\b/g, 'border-[var(--sb-border)]');
  content = content.replace(/\bborder-gray-300\b/g, 'border-[var(--border-strong)]');

  // Interactive Accents
  content = content.replace(/\bbg-indigo-600\b/g, 'bg-[var(--sb-primary)]');
  content = content.replace(/\bhover:bg-indigo-700\b/g, 'hover:bg-[var(--sb-primary-hover)]');
  content = content.replace(/\bhover:bg-indigo-600\b/g, 'hover:bg-[var(--sb-primary-hover)]');
  content = content.replace(/\bhover:bg-indigo-500\b/g, 'hover:bg-[var(--sb-primary-hover)]');
  content = content.replace(/\btext-indigo-600\b/g, 'text-[var(--sb-primary)]');
  content = content.replace(/\btext-indigo-500\b/g, 'text-[var(--sb-primary)]');
  content = content.replace(/\bborder-indigo-600\b/g, 'border-[var(--sb-primary)]');
  content = content.replace(/\bfocus:ring-indigo-500\b/g, 'focus:ring-[var(--sb-focus-ring)]');
  content = content.replace(/\bfocus:border-indigo-500\b/g, 'focus:border-[var(--sb-primary)]');

  // Replace text-white if it is in the same class string as bg-[var(--sb-primary)] or bg-indigo-600
  // Actually, let's just globally replace text-white with text-[var(--primary-foreground)] where it makes sense, 
  // but it's risky. Instead, let's look for "bg-[var(--sb-primary)] text-white" or "text-white bg-[var(--sb-primary)]"
  // It's easier to just replace text-white with text-[var(--primary-foreground)] everywhere in the codebase 
  // because in light mode it's white, and in dark mode it's dark, which is usually exactly what you want for ANY filled button.
  // BUT wait, text-white on a success (emerald) or danger (red) button should remain white in dark mode?
  // Let's check contrast.
  // Success: #80D6A6. White on #80D6A6 fails. Needs dark text.
  // Warning: #F0C674. White on #F0C674 fails. Needs dark text.
  // Error: #FF8B85. White on #FF8B85 fails. Needs dark text.
  // So replacing text-white with text-[var(--btn-text)] globally is actually PERFECT for this theme because all dark mode accent colors are light pastels!
  content = content.replace(/\btext-white\b/g, 'text-[var(--primary-foreground)]');

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    changedFiles++;
  }
});

console.log(`Updated ${changedFiles} files with semantic variables.`);

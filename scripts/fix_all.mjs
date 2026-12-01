import fs from 'fs';
import { globSync } from 'glob';

const files = globSync('src/**/*.{tsx,ts}');
let fixedCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf-8');
  const original = content;

  // We find `//` followed by some text, ending right before a common JS/TS keyword.
  // We use non-greedy `.*?` so it stops at the FIRST keyword it finds.
  // We exclude `//` inside URLs by checking it's not preceded by `:`.
  // But wait, the file might have been flattened so much that multiple `//` are on one line.
  
  // A safer approach: simply insert a newline BEFORE every keyword that we know usually starts a statement.
  // Actually, we don't even need to touch `//`. If we just insert a newline before EVERY `export `, `const `, etc,
  // then the `//` comments will automatically be terminated at that newline!
  // BUT we don't want to break `export const` into two lines.
  
  // Let's replace `\/\/([^/]*?)\s+(export |import |function |const |let |var |class |interface |static |private |public |protected |return |if |try |catch |await |for |while )`
  // with `\n// $1\n$2`
  
  // We must run this in a loop until no more changes are made, because one line could have multiple comments.
  let prevContent = '';
  while (content !== prevContent) {
    prevContent = content;
    content = content.replace(/(?<!:)\/\/(.*?)\s+(export\s|import\s|function\s|const\s|let\s|var\s|class\s|interface\s|static\s|private\s|public\s|protected\s|return\s|if\s\([^)]+\)\s\{|try\s\{|catch\s\([^)]+\)\s\{|await\s)/, "\n/* $1 */\n$2");
  }

  // Some components use `//` followed by `<div` or similar JSX tags
  let prevContent2 = '';
  while (content !== prevContent2) {
    prevContent2 = content;
    content = content.replace(/(?<!:)\/\/(.*?)\s+(<[A-Z][a-zA-Z0-9]*\s|<div|<span|<p|<button|<a|<main|<section|<form|<input|<label|<svg|<path|<thead|<tbody|<tr|<td|<th|<ul|<li)/, "\n/* $1 */\n$2");
  }

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf-8');
    fixedCount++;
  }
}
console.log(`Fixed ${fixedCount} files using smart comment termination.`);

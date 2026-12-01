import fs from 'fs';

function restoreNewlines(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  
  // Replace // ─── Something ─── with a newline before and after
  content = content.replace(/(\/\/\s*───[^─]+──+)/g, "\n$1\n");
  
  // Fix specific cases in industryFirestoreService
  content = content.replace(/import { Application } from'\.\.\/types\/application';\s*/, "import { Application } from '../types/application';\n");
  content = content.replace(/(\n\/\/\s*───[^─]+──+\n)\s*(export|function|const|let|var|class|type|interface|return|if|try|catch|await|for|while)/g, "$1$2");
  
  // Fix // Strip protected fields — defence in depth
  content = content.replace(/\/\/\s*Strip protected fields[^\n]+(const safeUpdates)/, "\n// Strip protected fields\n$1");
  // Fix // First verify ownership
  content = content.replace(/\/\/\s*First verify ownership[^\n]+(const oppSnap)/, "\n// First verify ownership\n$1");
  
  fs.writeFileSync(filePath, content, 'utf-8');
}

restoreNewlines('src/services/industryFirestoreService.ts');

// Fix OrphanedAccountRecovery.tsx
function fixOrphaned(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  
  // Replace // Recover...
  content = content.replace(/\/\/\s*Recover the account[^\n]+(const recoveryData)/, "\n// Recover\n$1");
  // The error was catch or finally expected, which means a try block was commented out or malformed
  content = content.replace(/\/\/\s*[^\n]*(catch \()/g, "\n$1");
  
  fs.writeFileSync(filePath, content, 'utf-8');
}
fixOrphaned('src/components/auth/OrphanedAccountRecovery.tsx');

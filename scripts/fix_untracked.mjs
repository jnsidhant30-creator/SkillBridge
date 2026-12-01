import fs from 'fs';

function fixFile(file) {
  let content = fs.readFileSync(file, 'utf-8');
  // Find // ─── Something ──── export...
  content = content.replace(/(─+\s+)(export|import|function|const|let|var|class|type|interface|return|if|try|catch|await|for|while)/g, "$1\n$2");
  
  // Specifically for industryFirestoreService where it might have multiple on the same line
  content = content.replace(/\s+(export|function|const|let|var|class|type|interface)\s/g, "\n$1 ");
  fs.writeFileSync(file, content, 'utf-8');
}

fixFile('src/services/industryFirestoreService.ts');
fixFile('src/components/auth/OrphanedAccountRecovery.tsx');
console.log('Fixed broken untracked files');

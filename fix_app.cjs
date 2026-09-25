const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
content = content.replace(/import\s*\{\s*Loader2\s*\}\s*from\s*'lucide-react';/, `import { Loader2, Shield, ShieldCheck } from 'lucide-react';`);
content = content.replace(/} else if \(customRole\.startsWith\('PENDING_'\)\) {/, `} else if (String(customRole).startsWith('PENDING_')) {`);
fs.writeFileSync('src/App.tsx', content);

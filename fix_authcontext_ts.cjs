const fs = require('fs');
let content = fs.readFileSync('src/context/AuthContext.tsx', 'utf8');
content = content.replace(/const profileDoc = await getDoc\(doc\(db, profileCollection, user\.uid\)\);/g, `const profileDoc = await getDoc(doc(db, profileCollection, auth.currentUser ? auth.currentUser.uid : ''));`);
fs.writeFileSync('src/context/AuthContext.tsx', content);

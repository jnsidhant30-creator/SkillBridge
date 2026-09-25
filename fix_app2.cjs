const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
content = content.replace(/const \{ currentUser, customRole, loading: authLoading \} = useFirebaseAuth\(\);/, `const { currentUser, customRole, loading: authLoading, logout } = useFirebaseAuth();`);
content = content.replace(/useFirebaseAuth\(\)\.logout\?\.\(\)/g, `logout?.()`);
fs.writeFileSync('src/App.tsx', content);

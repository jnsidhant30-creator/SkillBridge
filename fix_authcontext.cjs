const fs = require('fs');

let content = fs.readFileSync('src/context/AuthContext.tsx', 'utf8');

// Replace the fallback logic in onAuthStateChanged
content = content.replace(
  /const \[studentDoc, industryDoc, instDoc\] = await Promise\.all\(\[[\s\S]*?\} else if \(profileCount === 1\) \{[\s\S]*?\}/g,
  `            if (userDoc.exists()) {
              const userData = userDoc.data();
              if (userData.status === 'SUSPENDED' || userData.approvalStatus === 'SUSPENDED') {
                role = 'SUSPENDED' as any;
              } else if (userData.status === 'PENDING' || userData.approvalStatus === 'PENDING') {
                role = \`PENDING_\${userData.role}\` as any;
              } else {
                role = userData.role;
              }
              
              // Only read the profile that matches the authoritative role to avoid permission-denied errors
              const profileCollection = role === 'STUDENT' ? 'students' : 
                                        role === 'INDUSTRY' ? 'industries' : 
                                        role === 'INSTITUTION' ? 'institutions' : null;
              if (profileCollection) {
                try {
                  const profileDoc = await getDoc(doc(db, profileCollection, user.uid));
                  if (!profileDoc.exists()) {
                    console.warn('[Firebase Auth] Authoritative role exists but profile is missing.');
                  }
                } catch (profileErr) {
                  console.error('[Firebase Auth] Error reading profile doc:', profileErr);
                }
              }
            } else {
              console.warn('[Firebase Auth] No authoritative user document found.');
            }`
);

// We need to do it twice since refreshClaims has the exact same block
content = content.replace(
  /const \[studentDoc, industryDoc, instDoc\] = await Promise\.all\(\[[\s\S]*?\} else if \(profileCount === 1\) \{[\s\S]*?\}/g,
  `            if (userDoc.exists()) {
              const userData = userDoc.data();
              if (userData.status === 'SUSPENDED' || userData.approvalStatus === 'SUSPENDED') {
                role = 'SUSPENDED' as any;
              } else if (userData.status === 'PENDING' || userData.approvalStatus === 'PENDING') {
                role = \`PENDING_\${userData.role}\` as any;
              } else {
                role = userData.role;
              }
              
              const profileCollection = role === 'STUDENT' ? 'students' : 
                                        role === 'INDUSTRY' ? 'industries' : 
                                        role === 'INSTITUTION' ? 'institutions' : null;
              if (profileCollection) {
                try {
                  const profileDoc = await getDoc(doc(db, profileCollection, auth.currentUser.uid));
                  if (!profileDoc.exists()) {
                    console.warn('[Firebase Auth] Authoritative role exists but profile is missing.');
                  }
                } catch (profileErr) {
                  console.error('[Firebase Auth] Error reading profile doc:', profileErr);
                }
              }
            } else {
              console.warn('[Firebase Auth] No authoritative user document found.');
            }`
);

fs.writeFileSync('src/context/AuthContext.tsx', content);
console.log('Fixed AuthContext');

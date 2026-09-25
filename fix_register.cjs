const fs = require('fs');
let code = fs.readFileSync('src/components/auth/RegisterForm.tsx', 'utf8');

// 1. Add imports
code = code.replace(
  "import { doc, setDoc } from 'firebase/firestore';",
  "import { doc, setDoc, writeBatch } from 'firebase/firestore';\nimport { deleteUser } from 'firebase/auth';"
);

// 2. Replace the sequential Firestore logic
const logicStart = code.indexOf('          // Create authoritative user registration document FIRST');
const logicEnd = code.indexOf('          // Force AuthContext to refresh claims/profiles');

if (logicStart === -1 || logicEnd === -1) {
  throw new Error("Could not find the target code to replace");
}

const replacement = `
          // ATOMIC REGISTRATION BATCH
          try {
            const batch = writeBatch(db as any);
            const uid = auth.currentUser.uid;
            
            // 1. users/{uid}
            batch.set(doc(db as any, 'users', uid), {
              role: accountType,
              approvalStatus: accountType === 'STUDENT' ? 'APPROVED' : 'PENDING',
              createdAt: new Date().toISOString(),
              email: email.trim()
            });
            
            // 2. profile document
            if (accountType === 'STUDENT') {
              const now = new Date().toISOString();
              batch.set(doc(db as any, 'students', uid), {
                uid: uid,
                fullName: name.trim(),
                email: email.trim(),
                phone: '',
                institutionId: '',
                institutionName: '',
                registrationNumber: '',
                department: '',
                degree: '',
                branch: '',
                section: '',
                location: '',
                interests: [],
                bio: '',
                profilePhotoUrl: '',
                skills: [],
                certifications: [],
                projects: [],
                experience: [],
                github: '',
                linkedin: '',
                portfolio: '',
                resumeUrl: '',
                readinessScore: 0,
                profileCompletion: 20, // baseline for having fullName and email
                createdAt: now,
                updatedAt: now,
              });
            } else if (accountType === 'INDUSTRY') {
              batch.set(doc(db as any, 'industries', uid), {
                uid: uid,
                email: email.trim(),
                companyName: name.trim(),
                status: 'PENDING_APPROVAL',
                createdAt: new Date().toISOString()
              });
            } else if (accountType === 'INSTITUTION') {
              batch.set(doc(db as any, 'institutions', uid), {
                uid: uid,
                email: email.trim(),
                institutionName: name.trim(),
                status: 'PENDING_APPROVAL',
                createdAt: new Date().toISOString()
              });
            }

            await batch.commit();
          } catch (batchErr: any) {
            console.error('[Registration] Atomic batch failed:', batchErr);
            // CLEAN UP: Delete the orphaned Firebase Auth account
            if (auth.currentUser) {
              await deleteUser(auth.currentUser).catch((delErr) => {
                console.error('[Registration] Failed to cleanup orphaned auth account:', delErr);
              });
            }
            setAuthError('Registration failed due to a security policy or network error. Please try again.');
            return;
          }

`;

code = code.substring(0, logicStart) + replacement + code.substring(logicEnd);

fs.writeFileSync('src/components/auth/RegisterForm.tsx', code);
console.log('RegisterForm updated to use batch');

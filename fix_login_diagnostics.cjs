const fs = require('fs');
let code = fs.readFileSync('src/components/auth/LoginPage.tsx', 'utf8');

const importReplacement = `import { LogOut, Mail, Lock, Eye, EyeOff, ShieldAlert, AlertCircle, Loader2 } from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { AuthBranding } from './AuthBranding';
import { doc, getDoc, writeBatch } from 'firebase/firestore';
import { db, auth } from '../../lib/firebase';`;

code = code.replace(
  "import { LogOut, Mail, Lock, Eye, EyeOff, ShieldAlert, AlertCircle, Loader2 } from 'lucide-react';\nimport { useFirebaseAuth } from '../../context/AuthContext';\nimport { AuthBranding } from './AuthBranding';",
  importReplacement
);

const recoveryLogic = `
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Signed in as <span className="font-semibold text-slate-900">{currentUser.email}</span>. {message}
          </p>
          
          {isMissing && (
            <div className="mt-4 p-4 bg-red-50 border border-red-100 rounded-xl text-left">
              <h3 className="text-sm font-semibold text-red-800 mb-2">Account Diagnostics:</h3>
              <ul className="text-xs text-red-700 space-y-1 list-disc pl-4">
                <li>Firebase Auth Account: <span className="font-semibold text-green-700">Exists</span></li>
                <li>Authoritative \`users/{uid}\`: <span className="font-semibold">Missing</span></li>
                <li>Profile Document: <span className="font-semibold">Missing/Unknown</span></li>
              </ul>
              <p className="text-xs text-red-600 mt-3">
                To fix this, please sign out, go to the Register page, and re-register using this email address. The system will recover your profile setup.
              </p>
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <button
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center space-x-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out & Retry</span>
            </button>
          </div>
`;

const startIndex = code.indexOf('<h2 className="text-lg font-bold">{title}</h2>');
const endIndex = code.indexOf('</div>', code.indexOf('<LogOut className="w-4 h-4" />')) + 6;

code = code.substring(0, startIndex) + recoveryLogic + code.substring(endIndex + 1);

fs.writeFileSync('src/components/auth/LoginPage.tsx', code);
console.log('LoginPage updated with diagnostics');

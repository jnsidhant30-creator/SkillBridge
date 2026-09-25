const fs = require('fs');

const path = 'src/App.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Add route protection effect
const insertPos = content.indexOf('  // Subscribe to real-time updates');
const routeProtection = `  // Route Protection Logic
  useEffect(() => {
    if (!currentUser || !customRole) return;
    const path = currentRoutePath;
    let isBlocked = false;
    
    if (customRole === 'STUDENT' && (path.startsWith('/industry') || path.startsWith('/institution'))) {
      isBlocked = true;
    } else if (customRole === 'INDUSTRY' && (path.startsWith('/student') || path.startsWith('/institution'))) {
      isBlocked = true;
    } else if (customRole === 'INSTITUTION' && (path.startsWith('/student') || path.startsWith('/industry'))) {
      isBlocked = true;
    }
    
    setAccessRestricted(isBlocked);
  }, [currentRoutePath, currentUser, customRole]);

`;
content = content.slice(0, insertPos) + routeProtection + content.slice(insertPos);

// 2. Add PENDING redirect to root redirect logic
content = content.replace(
  `} else if (customRole === 'INSTITUTION') {`,
  `} else if (customRole === 'INSTITUTION') {`
);
content = content.replace(
  `        setActiveTab('inst-overview');\r\n      }\r\n    }\r\n  }, [currentRoutePath, currentUser, customRole]);`,
  `        setActiveTab('inst-overview');\r\n      } else if (customRole.startsWith('PENDING_')) {\r\n        window.history.replaceState(null, '', '/account-pending');\r\n        setCurrentRoutePath('/account-pending');\r\n      }\r\n    }\r\n  }, [currentRoutePath, currentUser, customRole]);`
);
content = content.replace(
  `        setActiveTab('inst-overview');\n      }\n    }\n  }, [currentRoutePath, currentUser, customRole]);`,
  `        setActiveTab('inst-overview');\n      } else if (customRole.startsWith('PENDING_')) {\n        window.history.replaceState(null, '', '/account-pending');\n        setCurrentRoutePath('/account-pending');\n      }\n    }\n  }, [currentRoutePath, currentUser, customRole]);`
);


// 3. Replace ROLE_CONFLICT
content = content.replace(
  `  // Intercept PENDING states globally`,
  `  // Intercept ROLE_CONFLICT
  if (currentUser && customRole === 'ROLE_CONFLICT' as any) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-rose-500/30 text-center">
          <div className="w-16 h-16 rounded-full bg-rose-500/20 mx-auto flex items-center justify-center mb-6">
            <Shield className="w-8 h-8 text-rose-500" />
          </div>
          <h2 className="text-xl font-bold mb-4">Account Configuration Error</h2>
          <p className="text-slate-300 mb-8">
            Your account has conflicting role profiles. To protect system integrity, access has been suspended until the conflict is resolved.
          </p>
          <button onClick={() => { useFirebaseAuth().logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Intercept PENDING states globally`
);

// 4. Update Pending States
content = content.replace(
  `  // Intercept PENDING states globally so they cannot access the main application framework\r\n  if (currentUser && (customRole === 'PENDING_INDUSTRY' as any || customRole === 'PENDING_INSTITUTION' as any)) {\r\n    return (\r\n      <LoginPage onNavigate={handleNavigate} />\r\n    );\r\n  }`,
  `  // Intercept PENDING states globally so they cannot access the main application framework\r\n  if (currentRoutePath === '/account-pending' || (currentUser && (customRole === 'PENDING_INDUSTRY' as any || customRole === 'PENDING_INSTITUTION' as any))) {\r\n    return (\r\n      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">\r\n        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-slate-700 text-center shadow-xl">\r\n          <div className="w-16 h-16 rounded-full bg-amber-500/20 mx-auto flex items-center justify-center mb-6">\r\n            <ShieldCheck className="w-8 h-8 text-amber-500" />\r\n          </div>\r\n          <h2 className="text-xl font-bold mb-4">Account Pending Approval</h2>\r\n          <p className="text-slate-300 mb-8">\r\n            Your account is currently under review by our administration team. You will receive an email once your account has been verified and activated.\r\n          </p>\r\n          <button onClick={() => { useFirebaseAuth().logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">\r\n            Sign Out\r\n          </button>\r\n        </div>\r\n      </div>\r\n    );\r\n  }`
);
content = content.replace(
  `  // Intercept PENDING states globally so they cannot access the main application framework\n  if (currentUser && (customRole === 'PENDING_INDUSTRY' as any || customRole === 'PENDING_INSTITUTION' as any)) {\n    return (\n      <LoginPage onNavigate={handleNavigate} />\n    );\n  }`,
  `  // Intercept PENDING states globally so they cannot access the main application framework\n  if (currentRoutePath === '/account-pending' || (currentUser && (customRole === 'PENDING_INDUSTRY' as any || customRole === 'PENDING_INSTITUTION' as any))) {\n    return (\n      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">\n        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-slate-700 text-center shadow-xl">\n          <div className="w-16 h-16 rounded-full bg-amber-500/20 mx-auto flex items-center justify-center mb-6">\n            <ShieldCheck className="w-8 h-8 text-amber-500" />\n          </div>\n          <h2 className="text-xl font-bold mb-4">Account Pending Approval</h2>\n          <p className="text-slate-300 mb-8">\n            Your account is currently under review by our administration team. You will receive an email once your account has been verified and activated.\n          </p>\n          <button onClick={() => { useFirebaseAuth().logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">\n            Sign Out\n          </button>\n        </div>\n      </div>\n    );\n  }`
);

// 5. Update missing role block
content = content.replace(
  `  // Intercept missing roles globally (except for public routes)\r\n  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '') && !isPublicRoute) {\r\n    return (\r\n      <LoginPage onNavigate={handleNavigate} />\r\n    );\r\n  }`,
  `  // Intercept missing roles globally (except for public routes)\r\n  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '') && !isPublicRoute) {\r\n    return (\r\n      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">\r\n        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-slate-700 text-center">\r\n          <p className="text-slate-300 mb-8">Account configuration is incomplete or role is missing.</p>\r\n          <button onClick={() => { useFirebaseAuth().logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">Sign Out</button>\r\n        </div>\r\n      </div>\r\n    );\r\n  }`
);
content = content.replace(
  `  // Intercept missing roles globally (except for public routes)\n  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '') && !isPublicRoute) {\n    return (\n      <LoginPage onNavigate={handleNavigate} />\n    );\n  }`,
  `  // Intercept missing roles globally (except for public routes)\n  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '') && !isPublicRoute) {\n    return (\n      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white">\n        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-slate-700 text-center">\n          <p className="text-slate-300 mb-8">Account configuration is incomplete or role is missing.</p>\n          <button onClick={() => { useFirebaseAuth().logout?.() }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition">Sign Out</button>\n        </div>\n      </div>\n    );\n  }`
);

fs.writeFileSync(path, content);
console.log("Updated App.tsx successfully");

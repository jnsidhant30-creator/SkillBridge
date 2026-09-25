const fs = require('fs');
let rules = fs.readFileSync('firestore.rules', 'utf8');

rules = rules.replace(/get\(\/databases\/\$\(database\)\/documents\/users\/\$\(studentId\)\)/g, 'getAfter(/databases/$(database)/documents/users/$(studentId))');
rules = rules.replace(/get\(\/databases\/\$\(database\)\/documents\/users\/\$\(industryId\)\)/g, 'getAfter(/databases/$(database)/documents/users/$(industryId))');
rules = rules.replace(/get\(\/databases\/\$\(database\)\/documents\/users\/\$\(institutionId\)\)/g, 'getAfter(/databases/$(database)/documents/users/$(institutionId))');

rules = rules.replace(/!exists\(\/databases\/\$\(database\)\/documents\/industries\/\$\(studentId\)\)/g, '!existsAfter(/databases/$(database)/documents/industries/$(studentId))');
rules = rules.replace(/!exists\(\/databases\/\$\(database\)\/documents\/institutions\/\$\(studentId\)\)/g, '!existsAfter(/databases/$(database)/documents/institutions/$(studentId))');

rules = rules.replace(/!exists\(\/databases\/\$\(database\)\/documents\/students\/\$\(industryId\)\)/g, '!existsAfter(/databases/$(database)/documents/students/$(industryId))');
rules = rules.replace(/!exists\(\/databases\/\$\(database\)\/documents\/institutions\/\$\(industryId\)\)/g, '!existsAfter(/databases/$(database)/documents/institutions/$(industryId))');

rules = rules.replace(/!exists\(\/databases\/\$\(database\)\/documents\/students\/\$\(institutionId\)\)/g, '!existsAfter(/databases/$(database)/documents/students/$(institutionId))');
rules = rules.replace(/!exists\(\/databases\/\$\(database\)\/documents\/industries\/\$\(institutionId\)\)/g, '!existsAfter(/databases/$(database)/documents/industries/$(institutionId))');

fs.writeFileSync('firestore.rules', rules);
console.log('Rules updated');

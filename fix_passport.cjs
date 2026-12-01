const fs = require('fs');
let content = fs.readFileSync('src/services/passportService.ts', 'utf8');
content = content.replace("import { Certification } from '../types/certification';", "import { Certification } from '../types/certification';\nimport { Project, CreateProjectInput, UpdateProjectInput } from '../types/project';");
fs.writeFileSync('src/services/passportService.ts', content);

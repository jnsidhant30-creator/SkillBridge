import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define the expanded schema
export interface InstitutionDirectoryEntry {
  id: string;
  name: string;
  normalizedName: string;
  institutionType: 'UNIVERSITY' | 'COLLEGE';
  institutionCategory?: string;
  state: string;
  district?: string;
  city?: string;
  address?: string;
  pincode?: string;
  officialWebsite?: string;
  affiliationUniversity?: string;
  affiliationUniversityId?: string;
  aisheCode?: string;
  officialRecognitionStatus?: string;
  accreditationOrApprovalDetails?: string;
  sourceName: string;
  sourceUrl?: string;
  sourceRetrievedAt: string;
  isActive: boolean;
  verificationStatus: string;
  createdAt: string;
  updatedAt: string;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

// Generate stable ID from AISHE code or name
function generateStableId(prefix: string, identifier: string): string {
  const cleanId = identifier.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return `${prefix}-${cleanId}`;
}

async function buildDirectory() {
  const aisheDataPath = path.join(__dirname, '../scratch/package/data/institutions.json');
  const existingUnivDataPath = path.join(__dirname, '../src/data/rajasthanUniversities.json');
  const outputPath = path.join(__dirname, '../src/data/rajasthanComprehensiveDirectory.json');

  if (!fs.existsSync(aisheDataPath)) {
    console.error(`AISHE data not found at ${aisheDataPath}`);
    process.exit(1);
  }

  const aisheData = JSON.parse(fs.readFileSync(aisheDataPath, 'utf8'));
  let existingUnivs: any[] = [];
  
  if (fs.existsSync(existingUnivDataPath)) {
    existingUnivs = JSON.parse(fs.readFileSync(existingUnivDataPath, 'utf8'));
  }

  const currentDate = new Date().toISOString();
  const directory = new Map<string, InstitutionDirectoryEntry>();

  // 1. Load existing manually verified universities
  for (const univ of existingUnivs) {
    directory.set(univ.id, {
      ...univ,
      institutionType: 'UNIVERSITY',
      sourceName: univ.sourceName || 'UGC/AISHE/Manual',
      sourceUrl: univ.sourceUrl,
      sourceRetrievedAt: univ.lastVerifiedDate || currentDate,
      createdAt: univ.createdAt || currentDate,
      updatedAt: currentDate,
    });
  }

  // 2. Process AISHE dataset for Rajasthan
  const rjData = aisheData.filter((d: any) => d.state === 'Rajasthan' || d.state_name === 'Rajasthan');
  
  let addedUniversities = 0;
  let addedColleges = 0;
  let skippedStandalone = 0;
  let mergedWithExisting = 0;

  for (const item of rjData) {
    const code = item.aishe_code;
    const name = item.name.trim();
    const normalized = normalizeName(name);

    if (!code) continue;

    if (code.startsWith('S-') || code.startsWith('R-')) {
      skippedStandalone++;
      continue;
    }

    const type = code.startsWith('U-') ? 'UNIVERSITY' : 'COLLEGE';

    // Deduplication by AISHE code or normalized name against existing manual records
    let matchedId = null;
    for (const [id, entry] of directory.entries()) {
      if (entry.aisheCode && entry.aisheCode.toUpperCase() === code.toUpperCase()) {
        matchedId = id;
        break;
      }
      if (entry.normalizedName === normalized) {
        matchedId = id;
        break;
      }
      // Check clean name equality without punctuation/case/city suffix
      if (type === 'UNIVERSITY') {
        const clean1 = entry.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const clean2 = name.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (clean1 === clean2 || (clean1.length > 12 && clean2.includes(clean1)) || (clean2.length > 12 && clean1.includes(clean2))) {
          matchedId = id;
          break;
        }
      }
    }

    if (matchedId) {
      // Merge AISHE code and district into existing canonical record
      const existing = directory.get(matchedId)!;
      if (!existing.aisheCode) existing.aisheCode = code;
      if (!existing.district && item.district) existing.district = item.district;
      existing.updatedAt = currentDate;
      mergedWithExisting++;
    } else {
      // Create new record
      const newId = generateStableId(type === 'UNIVERSITY' ? 'univ-rj' : 'coll-rj', code);
      
      directory.set(newId, {
        id: newId,
        name: name,
        normalizedName: normalized,
        institutionType: type,
        state: 'Rajasthan',
        district: item.district,
        aisheCode: code,
        sourceName: 'AISHE',
        sourceUrl: 'https://dashboard.aishe.gov.in/hedirectory',
        sourceRetrievedAt: currentDate,
        isActive: true,
        verificationStatus: 'VERIFIED',
        createdAt: currentDate,
        updatedAt: currentDate,
      });

      if (type === 'UNIVERSITY') addedUniversities++;
      else addedColleges++;
    }
  }

  const finalArray = Array.from(directory.values());
  fs.writeFileSync(outputPath, JSON.stringify(finalArray, null, 2));

  console.log('--- COMPREHENSIVE DIRECTORY BUILD SUMMARY ---');
  console.log(`Total records from AISHE (Rajasthan): ${rjData.length}`);
  console.log(`Skipped standalone/regional centers (S-/R-): ${skippedStandalone}`);
  console.log(`Existing manual universities preserved: ${existingUnivs.length}`);
  console.log(`AISHE records merged with existing universities: ${mergedWithExisting}`);
  console.log(`New Universities added from AISHE: ${addedUniversities}`);
  console.log(`New Colleges added from AISHE: ${addedColleges}`);
  console.log(`Total unique institutions in final directory: ${finalArray.length}`);
  console.log(`Output saved to: ${outputPath}`);
}

buildDirectory().catch(console.error);

/**
 * Institution Normalization, Deduplication, and Canonical Mapping Utilities
 * SkillBridge Project - Safe Institution Directory deduplication system
 */

/**
 * Mapping of redundant institution IDs to their canonical institution ID.
 * This guarantees backwards compatibility and runtime deduplication even
 * before or during background database migrations.
 */
export const CANONICAL_INSTITUTION_MAP: Record<string, string> = {
  'univ-rj-u-0419': 'univ-raj-002', // Rajasthan Technical University
  'univ-rj-u-0399': 'univ-raj-003', // Jai Narain Vyas University
  'univ-rj-u-0413': 'univ-raj-004', // Mohanlal Sukhadia University
  'univ-rj-u-0408': 'univ-raj-005', // Maharshi Dayanand Saraswati University
  'univ-rj-u-0428': 'univ-raj-006', // Vardhman Mahaveer Open University
  'univ-rj-u-0392': 'univ-raj-007', // Central University of Rajasthan
  'univ-rj-u-0395': 'univ-raj-008', // Indian Institute of Technology Jodhpur
  'univ-rj-u-0410': 'univ-raj-009', // Malaviya National Institute of Technology Jaipur
  'univ-rj-u-0391': 'univ-raj-011', // Birla Institute of Technology and Science, Pilani
  'univ-rj-u-0749': 'univ-raj-013', // Manipal University Jaipur
  'univ-rj-u-0388': 'univ-raj-014', // Amity University Rajasthan
  // Colleges
  'coll-rj-c-19486': 'coll-rj-c-25086', // Om Kothari Institute of Management & Research, Kota
  'coll-rj-c-64833': 'coll-rj-c-26613', // S N COLLEGE OF EDUCATION DHOLPUR
  'coll-rj-c-47581': 'coll-rj-c-69479', // CHHATRAPATI SHIVAJI MAHAVIDYALAYA, JAIPUR
  'coll-rj-c-39080': 'coll-rj-c-38585', // Shekhawati TT College., Jhunjhunun
  'coll-rj-c-38316': 'coll-rj-c-26576', // Siddharth Shiksha Sansthan, Jaipur
  'coll-rj-c-38376': 'coll-rj-c-38289', // Rajasthan TT College., Jhunjhunun
};

/**
 * Resolves an institution ID to its authoritative canonical ID.
 */
export function resolveCanonicalInstitutionId(id: string): string {
  return CANONICAL_INSTITUTION_MAP[id] || id;
}

/**
 * Safely normalizes an institution name for robust comparison:
 * - Trims leading and trailing whitespace
 * - Collapses internal whitespace sequences
 * - Normalizes unicode (NFC)
 * - Converts to lower-case
 */
export function normalizeInstitutionName(name: string): string {
  if (!name) return '';
  return name
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Normalizes institution name for fuzzy similarity check (stripping harmless punctuation).
 */
export function cleanInstitutionNameForComparison(name: string): string {
  if (!name) return '';
  return normalizeInstitutionName(name)
    .replace(/[.,\-_/&()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface InstitutionSuggestionItem {
  id: string;
  name: string;
  type?: string;
  location?: string;
  aisheCode?: string;
}

/**
 * Deduplicates search and autocomplete suggestion records:
 * 1. Resolves alias IDs to canonical IDs.
 * 2. Suppresses duplicates where canonical ID is already included.
 * 3. Prevents duplicate dropdown entries with identical normalized name and location.
 * 4. Normalizes punctuation and trailing city suffixes to prevent duplicate listings.
 */
export function deduplicateInstitutionSuggestions<T extends InstitutionSuggestionItem>(items: T[]): T[] {
  const seenCanonicalIds = new Set<string>();
  const seenNameLocationKeys = new Set<string>();
  const seenCleanedKeys = new Set<string>();
  const result: T[] = [];

  for (const item of items) {
    const canonicalId = resolveCanonicalInstitutionId(item.id);
    const normalizedName = normalizeInstitutionName(item.name);
    const normalizedLocation = normalizeInstitutionName(item.location || '');
    const nameLocationKey = `${normalizedName}:::${normalizedLocation}`;
    const cleanedName = cleanInstitutionNameForComparison(item.name);
    const cleanedLocation = cleanInstitutionNameForComparison(item.location || '');
    const cleanedKey = `${cleanedName}:::${cleanedLocation}`;

    // Skip if canonical ID already represented
    if (seenCanonicalIds.has(canonicalId)) {
      continue;
    }

    // Skip if exact normalized name and location or cleaned version already represented
    if (seenNameLocationKeys.has(nameLocationKey) || seenCleanedKeys.has(cleanedKey)) {
      continue;
    }

    // Also check if one name has location appended to name e.g. "College, Jaipur" vs "College"
    if (cleanedLocation && cleanedName.endsWith(` ${cleanedLocation}`)) {
      const coreName = cleanedName.slice(0, -(cleanedLocation.length + 1)).trim();
      const coreKey = `${coreName}:::${cleanedLocation}`;
      if (seenCleanedKeys.has(coreKey)) {
        continue;
      }
    }

    seenCanonicalIds.add(canonicalId);
    if (normalizedName) {
      seenNameLocationKeys.add(nameLocationKey);
      seenCleanedKeys.add(cleanedKey);
      if (cleanedLocation && cleanedName.endsWith(` ${cleanedLocation}`)) {
        const coreName = cleanedName.slice(0, -(cleanedLocation.length + 1)).trim();
        seenCleanedKeys.add(`${coreName}:::${cleanedLocation}`);
      }
    }

    // Return record with canonical ID if it was an alias
    result.push({
      ...item,
      id: canonicalId,
    });
  }

  return result;
}

/**
 * Duplicate check during new institution registration.
 * Distinguishes genuine duplicates from distinct institutions:
 * - Same AISHE code = Confirmed duplicate
 * - Identical cleaned name in same district/city = Potential duplicate
 */
export function checkPotentialDuplicateInstitution(
  existingInstitutions: Array<{ id: string; name: string; aisheCode?: string; district?: string; city?: string }>,
  candidate: { name: string; aisheCode?: string; district?: string; city?: string }
): { isDuplicate: boolean; matchedId?: string; reason?: string } {
  const candidateCleanName = cleanInstitutionNameForComparison(candidate.name);
  const candidateAishe = candidate.aisheCode ? candidate.aisheCode.trim().toUpperCase() : null;
  const candidateDistrict = (candidate.district || candidate.city || '').trim().toLowerCase();

  for (const existing of existingInstitutions) {
    // 1. AISHE match check
    if (candidateAishe && existing.aisheCode) {
      if (existing.aisheCode.trim().toUpperCase() === candidateAishe) {
        return {
          isDuplicate: true,
          matchedId: existing.id,
          reason: `An institution with AISHE code "${candidateAishe}" is already registered (${existing.name}).`,
        };
      }
    }

    // 2. Name and location check
    const existingCleanName = cleanInstitutionNameForComparison(existing.name);
    const existingDistrict = (existing.district || existing.city || '').trim().toLowerCase();

    if (candidateCleanName === existingCleanName) {
      if (!candidateDistrict || !existingDistrict || candidateDistrict === existingDistrict) {
        return {
          isDuplicate: true,
          matchedId: existing.id,
          reason: `An institution with the name "${existing.name}" is already registered in ${existing.district || existing.city || 'this region'}.`,
        };
      }
    }
  }

  return { isDuplicate: false };
}

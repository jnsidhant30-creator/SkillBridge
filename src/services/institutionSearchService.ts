/**
 * High-performance, Typo-Tolerant, Fuzzy Institution Search Service
 * SkillBridge Platform
 *
 * Supports:
 * - Damerau-Levenshtein typo tolerance (e.g. "gloabl" -> "global")
 * - Hindi/Sanskrit vowel variations (e.g. "vivekanand" <-> "vivekananda", "keshvanand" <-> "keshwanand")
 * - Acronyms and abbreviations (e.g. "VGU", "SKIT", "MNIT", "RTU", "BITS")
 * - Common educational abbreviations ("engg", "clg", "univ", "mgmt", "govt")
 * - Substring and multi-token reordered matching ("global university", "mnit jaipur")
 * - Hybrid local fast-path + Firestore integration
 * - Runtime deduplication via canonical institution map
 */

import { collection, query, where, getDocs, limit as firestoreLimit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  resolveCanonicalInstitutionId,
  deduplicateInstitutionSuggestions,
  InstitutionSuggestionItem
} from '../utils/institutionDeduplication';

export interface IndexedInstitution extends InstitutionSuggestionItem {
  aliases?: string[];
}

// In-memory cache of institutions
let cachedInstitutions: IndexedInstitution[] | null = null;
let loadPromise: Promise<IndexedInstitution[]> | null = null;

/**
 * Lazily loads the institution search index.
 */
export async function loadInstitutionIndex(): Promise<IndexedInstitution[]> {
  if (cachedInstitutions) return cachedInstitutions;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const dataModule = await import('../data/institutionSearchIndex.json');
      const items = (dataModule.default || dataModule) as IndexedInstitution[];
      cachedInstitutions = items;
      return items;
    } catch (err) {
      console.warn('[InstitutionSearch] Failed to dynamically load institutionSearchIndex.json:', err);
      cachedInstitutions = [];
      return [];
    }
  })();

  return loadPromise;
}

/**
 * Preloads the institution search index ahead of user interaction.
 */
export function preloadInstitutionIndex(): void {
  loadInstitutionIndex().catch(() => {});
}

/**
 * Calculates Damerau-Levenshtein distance (supports transpositions of adjacent characters).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const al = a.length;
  const bl = b.length;
  if (!al) return bl;
  if (!bl) return al;

  const d: number[][] = Array.from({ length: al + 1 }, () => Array(bl + 1).fill(0));
  for (let i = 0; i <= al; i++) d[i][0] = i;
  for (let j = 0; j <= bl; j++) d[0][j] = j;

  for (let i = 1; i <= al; i++) {
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,      // deletion
        d[i][j - 1] + 1,      // insertion
        d[i - 1][j - 1] + cost // substitution
      );

      // Transposition
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + cost);
      }
    }
  }

  return d[al][bl];
}

const COMMON_SYNONYMS: Record<string, string> = {
  clg: 'college',
  collg: 'college',
  univ: 'university',
  unv: 'university',
  engg: 'engineering',
  eng: 'engineering',
  tech: 'technology',
  poly: 'polytechnic',
  mgmt: 'management',
  inst: 'institute',
  govt: 'government',
};

function normalizeWord(word: string): string {
  const clean = word.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
  return COMMON_SYNONYMS[clean] || clean;
}

function getAcronym(phrase: string): string {
  if (!phrase) return '';
  return phrase
    .split(/[\s,.\-_/]+/)
    .filter(w => w.length > 0 && !['and', '&', 'of', 'the', 'in', 'at'].includes(w.toLowerCase()))
    .map(w => w[0].toUpperCase())
    .join('');
}

function isWordMatch(queryWord: string, targetWord: string): number {
  const q = normalizeWord(queryWord);
  const t = normalizeWord(targetWord);
  if (!q || !t) return 0;

  // Exact word
  if (q === t) return 120;

  // Sanskrit / Hindi ending tolerance: e.g. "vivekanand" vs "vivekananda"
  if (t === q + 'a' || q === t + 'a') return 110;

  // Prefix match (at least 3 characters)
  if (q.length >= 3 && t.startsWith(q)) return 85;
  if (t.length >= 3 && q.startsWith(t)) return 70;

  // V / W transliteration variation e.g. "keshvanand" vs "keshwanand"
  const qV = q.replace(/w/g, 'v');
  const tV = t.replace(/w/g, 'v');
  if (qV === tV) return 115;
  if (qV.length >= 3 && tV.startsWith(qV)) return 85;

  // Damerau-Levenshtein Typo tolerance (e.g. "gloabl" vs "global")
  const maxDist = q.length >= 7 ? 2 : (q.length >= 4 ? 1 : 0);
  if (maxDist > 0 && Math.abs(q.length - t.length) <= maxDist) {
    const dist = damerauLevenshtein(q, t);
    if (dist <= maxDist) {
      return 80 - dist * 10;
    }
  }

  // Substring match for longer words
  if (q.length >= 5 && t.includes(q)) return 30;

  return 0;
}

/**
 * Scores an institution record against a query string.
 * Returns a positive score for relevant matches, 0 for non-matches.
 */
export function scoreInstitution(inst: IndexedInstitution, queryText: string): number {
  const trimmed = queryText.trim().toLowerCase();
  if (trimmed.length < 2) return 0;

  const rawTokens = trimmed.split(/[\s,.\-_/]+/).filter(Boolean);
  const queryTokens = rawTokens.map(normalizeWord).filter(Boolean);
  if (queryTokens.length === 0) return 0;

  const instNameLower = (inst.name || '').toLowerCase();
  const aliasesLower = (inst.aliases || []).map(a => a.toLowerCase());
  const locationLower = (inst.location || '').toLowerCase();

  let score = 0;

  // 1. Full phrase checks
  if (instNameLower === trimmed || aliasesLower.includes(trimmed)) {
    score += 1000;
  } else if (instNameLower.startsWith(trimmed) || aliasesLower.some(a => a.startsWith(trimmed))) {
    score += 700;
  } else if (trimmed.length >= 5 && (instNameLower.includes(trimmed) || aliasesLower.some(a => a.includes(trimmed)))) {
    score += 350;
  }

  // 2. Acronym matching (e.g. "VGU", "SKIT", "MNIT", "RTU")
  const upperTrimmed = trimmed.toUpperCase().replace(/\s+/g, '');
  const nameAcronym = getAcronym(inst.name);
  if (upperTrimmed === nameAcronym) {
    score += 900;
  } else if (upperTrimmed.length >= 3 && nameAcronym.startsWith(upperTrimmed)) {
    score += 750;
  }

  for (const alias of inst.aliases || []) {
    const aliasAcronym = getAcronym(alias);
    if (alias.toUpperCase() === upperTrimmed || aliasAcronym === upperTrimmed) {
      score += 850;
      break;
    } else if (upperTrimmed.length >= 3 && aliasAcronym.startsWith(upperTrimmed)) {
      score += 700;
      break;
    }
  }

  // 3. Multi-token match across name, aliases, and location
  const allTargetTexts = [inst.name, ...(inst.aliases || []), inst.location || ''];
  const targetWords: string[] = [];
  for (const text of allTargetTexts) {
    const words = text.split(/[\s,.\-_/]+/).filter(Boolean);
    for (const w of words) targetWords.push(w);
  }

  const candidateAcronyms = [
    getAcronym(inst.name),
    ...(inst.aliases || []).map(getAcronym),
    ...(inst.aliases || []).map(a => a.toUpperCase()),
  ];

  let matchedTokenCount = 0;

  for (const qToken of queryTokens) {
    let bestTokenScore = 0;

    // Check if token matches an acronym
    if (candidateAcronyms.includes(qToken.toUpperCase())) {
      bestTokenScore = Math.max(bestTokenScore, 180);
    } else if (qToken.length >= 3 && candidateAcronyms.some(a => a.startsWith(qToken.toUpperCase()))) {
      bestTokenScore = Math.max(bestTokenScore, 150);
    }

    for (const tWord of targetWords) {
      const matchScore = isWordMatch(qToken, tWord);
      if (matchScore > bestTokenScore) {
        bestTokenScore = matchScore;
      }
    }

    if (bestTokenScore > 0) {
      score += bestTokenScore;
      matchedTokenCount++;
    }
  }

  // Did all query tokens match?
  if (matchedTokenCount === queryTokens.length) {
    score += 300;
  } else if (matchedTokenCount === 0) {
    // If no tokens matched and no phrase/acronym match, discard
    if (score < 400) return 0;
  } else {
    // Penalize when only a fraction of tokens match
    score -= (queryTokens.length - matchedTokenCount) * 50;
  }

  // University preference tiebreaker
  if (inst.type === 'University') {
    score += 10;
  }

  // Location match bonus
  if (queryTokens.some(qt => locationLower.includes(qt))) {
    score += 30;
  }

  return score;
}

/**
 * Searches the local cached institution index.
 */
export async function searchInstitutionsLocally(
  searchTerm: string,
  limitCount: number = 10
): Promise<InstitutionSuggestionItem[]> {
  const items = await loadInstitutionIndex();
  if (!items || items.length === 0) return [];

  const scored: Array<{ inst: IndexedInstitution; score: number }> = [];

  for (const inst of items) {
    const score = scoreInstitution(inst, searchTerm);
    if (score > 0) {
      scored.push({ inst, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const mapped = scored.map(item => ({
    id: resolveCanonicalInstitutionId(item.inst.id),
    name: item.inst.name,
    type: item.inst.type,
    location: item.inst.location,
  }));

  return deduplicateInstitutionSuggestions(mapped).slice(0, limitCount);
}

/**
 * Searches Firestore directory using the primary token root.
 */
async function searchFirestoreDirectory(
  searchTerm: string,
  limitCount: number = 40
): Promise<IndexedInstitution[]> {
  if (!db) return [];

  try {
    const tokens = searchTerm.trim().toLowerCase().split(/[\s,.\-_/]+/).filter(Boolean);
    if (tokens.length === 0) return [];

    // Use the primary token, truncated to at most 5 letters to catch variations
    const primaryToken = tokens[0];
    const prefix = primaryToken.length > 5 ? primaryToken.slice(0, 5) : primaryToken;

    const q = query(
      collection(db, 'institutionDirectory'),
      where('isActive', '==', true),
      where('normalizedName', '>=', prefix),
      where('normalizedName', '<=', prefix + '\uf8ff'),
      firestoreLimit(limitCount)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: resolveCanonicalInstitutionId(doc.id),
        name: data.name,
        type: data.institutionType === 'UNIVERSITY' ? 'University' : (data.institutionType === 'COLLEGE' ? 'College' : (data.category || '')),
        location: data.district || data.city || data.state || data.location || '',
        aliases: data.aliases || [],
      };
    });
  } catch (err) {
    console.warn('[InstitutionSearch] Firestore query skipped/failed:', err);
    return [];
  }
}

/**
 * Unified, hybrid institution search:
 * Combines ultra-fast local index scoring with live Firestore data.
 */
export async function searchInstitutions(
  searchTerm: string,
  limitCount: number = 10
): Promise<InstitutionSuggestionItem[]> {
  if (!searchTerm || searchTerm.trim().length < 2) {
    return [];
  }

  // 1. Run local fuzzy search
  const localItems = await loadInstitutionIndex();

  // 2. Fetch supplementary Firestore items in parallel (if connected)
  const firestoreItemsPromise = searchFirestoreDirectory(searchTerm, 40);

  let firestoreItems: IndexedInstitution[] = [];
  try {
    firestoreItems = await firestoreItemsPromise;
  } catch {
    firestoreItems = [];
  }

  // Merge items into candidate pool by canonical ID
  const candidateMap = new Map<string, IndexedInstitution>();

  for (const item of localItems) {
    candidateMap.set(resolveCanonicalInstitutionId(item.id), item);
  }

  for (const item of firestoreItems) {
    const cid = resolveCanonicalInstitutionId(item.id);
    if (!candidateMap.has(cid)) {
      candidateMap.set(cid, item);
    } else {
      // Merge aliases if Firestore has newer ones
      const existing = candidateMap.get(cid)!;
      if (item.aliases && item.aliases.length > 0) {
        const combined = new Set([...(existing.aliases || []), ...item.aliases]);
        existing.aliases = Array.from(combined);
      }
    }
  }

  // 3. Score all candidates using the fuzzy scoring engine
  const scored: Array<{ inst: IndexedInstitution; score: number }> = [];

  for (const inst of candidateMap.values()) {
    const score = scoreInstitution(inst, searchTerm);
    if (score > 0) {
      scored.push({ inst, score });
    }
  }

  // 4. Sort by relevance score descending
  scored.sort((a, b) => b.score - a.score);

  const results: InstitutionSuggestionItem[] = scored.map(item => ({
    id: resolveCanonicalInstitutionId(item.inst.id),
    name: item.inst.name,
    type: item.inst.type,
    location: item.inst.location,
  }));

  // 5. Deduplicate and return top matches
  return deduplicateInstitutionSuggestions(results).slice(0, limitCount);
}

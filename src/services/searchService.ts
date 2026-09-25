/**
 * Phase 22 — Search Service (Client-Side)
 *
 * Wraps the three Firebase Callable Cloud Functions:
 *   searchOpportunities, searchSkills, searchMentors
 *
 * Provides typed request/response interfaces and a simple in-memory cache.
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from '../lib/firebase';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface OpportunitySearchFilters {
  query?: string;
  industryId?: string;
  type?: string; // e.g. 'INTERNSHIP' | 'JOB' | 'PROJECT'
  skillTags?: string[];
  remote?: boolean;
  pageSize?: number;
  pageToken?: string;
}

export interface SkillSearchFilters {
  name?: string;
  tags?: string[];
  pageSize?: number;
  pageToken?: string;
}

export interface MentorSearchFilters {
  industryId?: string;
  skillTags?: string[];
  pageSize?: number;
  pageToken?: string;
}

export interface SearchResult {
  id: string;
  [key: string]: any;
}

export interface PaginatedSearchResponse {
  results: SearchResult[];
  nextPageToken?: string;
}

// ---------------------------------------------------------------------------
// Callables
// ---------------------------------------------------------------------------

function getFns() {
  return getFunctions(app as any);
}

const _searchOpportunities = () =>
  httpsCallable<OpportunitySearchFilters, PaginatedSearchResponse>(
    getFns(),
    'searchOpportunities'
  );

const _searchSkills = () =>
  httpsCallable<SkillSearchFilters, PaginatedSearchResponse>(
    getFns(),
    'searchSkills'
  );

const _searchMentors = () =>
  httpsCallable<MentorSearchFilters, PaginatedSearchResponse>(
    getFns(),
    'searchMentors'
  );

// ---------------------------------------------------------------------------
// Simple in-memory cache (TTL: 60 seconds)
// ---------------------------------------------------------------------------

const CACHE_TTL_MS = 60_000;
const _cache = new Map<string, { ts: number; data: PaginatedSearchResponse }>();

function cacheKey(fn: string, params: object): string {
  return `${fn}::${JSON.stringify(params)}`;
}

function fromCache(key: string): PaginatedSearchResponse | null {
  const entry = _cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    _cache.delete(key);
    return null;
  }
  return entry.data;
}

function toCache(key: string, data: PaginatedSearchResponse): void {
  _cache.set(key, { ts: Date.now(), data });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const SearchService = {
  /**
   * Search published opportunities.
   * Results are cached for 60 s per unique filter combination.
   */
  async searchOpportunities(
    filters: OpportunitySearchFilters
  ): Promise<PaginatedSearchResponse> {
    const key = cacheKey('searchOpportunities', filters);
    const cached = fromCache(key);
    if (cached) return cached;

    const fn = _searchOpportunities();
    const res = await fn(filters);
    toCache(key, res.data);
    return res.data;
  },

  /** Search the skill catalog. */
  async searchSkills(
    filters: SkillSearchFilters
  ): Promise<PaginatedSearchResponse> {
    const key = cacheKey('searchSkills', filters);
    const cached = fromCache(key);
    if (cached) return cached;

    const fn = _searchSkills();
    const res = await fn(filters);
    toCache(key, res.data);
    return res.data;
  },

  /** Search available mentors. */
  async searchMentors(
    filters: MentorSearchFilters
  ): Promise<PaginatedSearchResponse> {
    const key = cacheKey('searchMentors', filters);
    const cached = fromCache(key);
    if (cached) return cached;

    const fn = _searchMentors();
    const res = await fn(filters);
    toCache(key, res.data);
    return res.data;
  },

  /** Clear the in-memory cache (e.g., after mutations). */
  clearCache(): void {
    _cache.clear();
  },
};

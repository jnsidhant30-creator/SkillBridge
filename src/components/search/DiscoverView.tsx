/**
 * Phase 22 — Discover View
 *
 * A unified search & discovery experience for Students, Industries, and Institutions.
 * Composes SearchBar, FilterPanel, and SearchResults. Calls Firebase callable functions
 * via SearchService with debouncing, pagination, and client-side caching.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Compass, AlertCircle } from 'lucide-react';
import { SearchBar } from './SearchBar';
import { FilterPanel, SearchCategory } from './FilterPanel';
import { SearchResults } from './SearchResults';
import {
  SearchService,
  SearchResult,
  OpportunitySearchFilters,
  SkillSearchFilters,
  MentorSearchFilters,
} from '../../services/searchService';
import { UserRole } from '../../types/user';

interface DiscoverViewProps {
  activeRole: UserRole;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({ activeRole }) => {
  // ── Search input ────────────────────────────────────────────────────────────
  const [query, setQuery] = useState('');

  // ── Category ────────────────────────────────────────────────────────────────
  const [category, setCategory] = useState<SearchCategory>('opportunities');

  // ── Opportunity filters ─────────────────────────────────────────────────────
  const [oppType, setOppType] = useState('');
  const [oppRemote, setOppRemote] = useState<'' | 'true' | 'false'>('');
  const [skillTags, setSkillTags] = useState<string[]>([]);

  // ── Skill filters ───────────────────────────────────────────────────────────
  const [skillCategory, setSkillCategory] = useState('');

  // ── Results state ───────────────────────────────────────────────────────────
  const [results, setResults] = useState<SearchResult[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Reset helper ────────────────────────────────────────────────────────────
  const resetFilters = useCallback(() => {
    setOppType('');
    setOppRemote('');
    setSkillTags([]);
    setSkillCategory('');
  }, []);

  const toggleSkillTag = useCallback((tag: string) => {
    setSkillTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }, []);

  // ── Core search ─────────────────────────────────────────────────────────────
  const runSearch = useCallback(
    async (searchQuery: string, pageToken?: string) => {
      const isPaginating = Boolean(pageToken);
      if (isPaginating) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setResults([]);
        setNextPageToken(undefined);
      }
      setError(null);
      setHasSearched(true);

      try {
        let res: { results: SearchResult[]; nextPageToken?: string };

        if (category === 'opportunities') {
          const filters: OpportunitySearchFilters = {
            pageSize: 18,
            pageToken,
          };
          if (searchQuery) filters.query = searchQuery;
          if (oppType) filters.type = oppType;
          if (oppRemote === 'true') filters.remote = true;
          else if (oppRemote === 'false') filters.remote = false;
          if (skillTags.length > 0) filters.skillTags = skillTags;
          res = await SearchService.searchOpportunities(filters);
        } else if (category === 'skills') {
          const filters: SkillSearchFilters = {
            pageSize: 18,
            pageToken,
          };
          if (searchQuery) filters.name = searchQuery;
          if (skillCategory) filters.tags = [skillCategory];
          res = await SearchService.searchSkills(filters);
        } else {
          const filters: MentorSearchFilters = {
            pageSize: 18,
            pageToken,
          };
          if (skillTags.length > 0) filters.skillTags = skillTags;
          res = await SearchService.searchMentors(filters);
        }

        if (isPaginating) {
          setResults((prev) => [...prev, ...res.results]);
        } else {
          setResults(res.results);
        }
        setNextPageToken(res.nextPageToken);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Search failed. Please try again.';
        // Friendly messages for common Firebase errors
        if (msg.includes('unauthenticated')) {
          setError('You must be signed in to search. Please log in and try again.');
        } else if (msg.includes('resource-exhausted')) {
          setError('Search rate limit reached. Please wait a moment and try again.');
        } else {
          setError(msg);
        }
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [category, oppType, oppRemote, skillTags, skillCategory]
  );

  // Re-run search when filters change (if a search has been performed already)
  useEffect(() => {
    if (hasSearched) {
      runSearch(query);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, oppType, oppRemote, skillTags, skillCategory]);

  const handleSearch = useCallback(
    (q: string) => {
      runSearch(q);
    },
    [runSearch]
  );

  const handleLoadMore = useCallback(() => {
    if (nextPageToken) runSearch(query, nextPageToken);
  }, [nextPageToken, query, runSearch]);

  // ── Role label ──────────────────────────────────────────────────────────────
  const roleLabel =
    activeRole === 'STUDENT'
      ? 'student'
      : activeRole === 'INDUSTRY'
      ? 'recruiter'
      : 'institution';

  return (
    <div className="min-h-screen">
      {/* ── Hero header ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-900 border border-slate-700/50 p-8 mb-8 shadow-xl">
        {/* Decorative radial blobs */}
        <div className="absolute top-0 left-1/4 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-48 h-48 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-2xl">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
              <Compass className="w-5 h-5 text-indigo-400" />
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Discover · Phase 22
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2 tracking-tight">
            Find your next opportunity
          </h1>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            As a <span className="text-indigo-300 font-medium">{roleLabel}</span>, discover
            curated opportunities, skill resources, and mentors — all in one place.
          </p>

          {/* Search bar */}
          <SearchBar
            placeholder={
              category === 'opportunities'
                ? 'Search jobs, internships, projects…'
                : category === 'skills'
                ? 'Search skills, technologies, frameworks…'
                : 'Search mentors by name or expertise…'
            }
            value={query}
            onChange={setQuery}
            onSearch={handleSearch}
            isLoading={isLoading}
            className="max-w-xl"
          />
        </div>
      </div>

      {/* ── Error banner ────────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-start gap-3 bg-rose-950/40 border border-rose-700/50 rounded-2xl px-5 py-4 mb-6 text-sm text-rose-300">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── Main two-column layout ───────────────────────────────────────────── */}
      <div className="flex gap-6">
        {/* Filter sidebar */}
        <aside className="hidden lg:block w-60 flex-shrink-0">
          <div className="sticky top-24 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-5 shadow-sm">
            <FilterPanel
              activeRole={activeRole}
              category={category}
              onCategoryChange={(cat) => {
                setCategory(cat);
                setResults([]);
                setHasSearched(false);
                setNextPageToken(undefined);
                resetFilters();
              }}
              selectedType={oppType}
              onTypeChange={setOppType}
              selectedRemote={oppRemote}
              onRemoteChange={setOppRemote}
              selectedSkillTags={skillTags}
              onSkillTagToggle={toggleSkillTag}
              selectedSkillCategory={skillCategory}
              onSkillCategoryChange={setSkillCategory}
              onReset={() => {
                resetFilters();
                if (hasSearched) runSearch(query);
              }}
            />
          </div>
        </aside>

        {/* Mobile filter pills */}
        <div className="lg:hidden flex gap-2 flex-wrap mb-4 w-full">
          {(['opportunities', 'skills', 'mentors'] as SearchCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setCategory(cat);
                setResults([]);
                setHasSearched(false);
                setNextPageToken(undefined);
                resetFilters();
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition border ${
                category === cat
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-slate-800/60 border-slate-700/50 text-slate-400 hover:text-white'
              }`}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {/* Results area */}
        <div className="flex-1 min-w-0">
          <SearchResults
            category={category}
            results={results}
            isLoading={isLoading}
            hasSearched={hasSearched}
            query={query}
            onLoadMore={handleLoadMore}
            hasMore={Boolean(nextPageToken)}
            isLoadingMore={isLoadingMore}
          />
        </div>
      </div>
    </div>
  );
};

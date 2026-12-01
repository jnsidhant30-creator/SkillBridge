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
    <div className="space-y-5">
      {/* Search Header */}
      <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 sm:p-6 shadow-2xs">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] flex items-center justify-center">
              <Compass className="w-5 h-5 text-[#1457D9]" />
            </div>
            <span className="text-xs font-semibold text-[#1457D9]">
              Directory &amp; Search
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-bold text-[#15243D] mb-1.5 tracking-tight">
            Find your next opportunity
          </h1>
          <p className="text-xs sm:text-sm text-[#52627A] mb-4 leading-relaxed">
            As a <span className="text-[#15243D] font-semibold">{roleLabel}</span>, search
            curated opportunities, skill resources, and mentors in one workspace.
          </p>

          {/* Search bar */}
          <SearchBar
            placeholder={
              category === 'opportunities'
                ? 'Search jobs, internships, projects...'
                : category === 'skills'
                ? 'Search skills, technologies, frameworks...'
                : 'Search mentors by name or expertise...'
            }
            value={query}
            onChange={setQuery}
            onSearch={handleSearch}
            isLoading={isLoading}
            className="max-w-xl"
          />
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Main two-column layout */}
      <div className="flex flex-col lg:flex-row gap-5 min-w-0">
        {/* Filter sidebar */}
        <aside className="hidden lg:block w-60 flex-shrink-0">
          <div className="sticky top-20 bg-white border border-[#DBE8F7] rounded-lg p-4 shadow-2xs">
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

        {/* Mobile filter tabs */}
        <div className="lg:hidden flex gap-2 flex-wrap w-full">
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
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer ${
                category === cat
                  ? 'bg-[#1457D9] border-[#1457D9] text-white'
                  : 'bg-white border-[#DBE8F7] text-[#4B5F7B] hover:text-[#15243D]'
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

import React from 'react';
import {
  Briefcase, BookOpen, Users, MapPin, Wifi, ExternalLink,
  Star, Award, Clock, TrendingUp,
} from 'lucide-react';
import type { SearchResult } from '../../services/searchService';
import type { SearchCategory } from './FilterPanel';

interface SearchResultsProps {
  category: SearchCategory;
  results: SearchResult[];
  isLoading: boolean;
  hasSearched: boolean;
  query: string;
  onLoadMore?: () => void;
  hasMore: boolean;
  isLoadingMore?: boolean;
}

// ---------------------------------------------------------------------------
// Individual Cards
// ---------------------------------------------------------------------------

const OpportunityCard: React.FC<{ item: SearchResult }> = ({ item }) => (
  <div className="group relative bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 hover:bg-slate-800/80 hover:border-indigo-500/30 hover:shadow-lg hover:shadow-indigo-500/5 transition-all duration-200">
    {/* Type badge */}
    <div className="flex items-start justify-between gap-3 mb-3">
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold">
        <Briefcase className="w-3 h-3" />
        {String(item.type || 'Opportunity')}
      </span>
      {item.remote !== undefined && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs">
          <Wifi className="w-3 h-3" />
          {item.remote ? 'Remote' : 'On-site'}
        </span>
      )}
    </div>

    <h3 className="text-sm font-semibold text-white mb-1 group-hover:text-indigo-300 transition-colors line-clamp-2">
      {String(item.title || item.id)}
    </h3>

    {item.companyName && (
      <p className="text-xs text-slate-400 mb-2">{String(item.companyName)}</p>
    )}

    {item.location && (
      <p className="text-xs text-slate-500 flex items-center gap-1 mb-3">
        <MapPin className="w-3 h-3" />
        {String(item.location)}
      </p>
    )}

    {/* Skill tags */}
    {Array.isArray(item.skillTags) && item.skillTags.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {(item.skillTags as string[]).slice(0, 4).map((tag: string) => (
          <span
            key={tag}
            className="px-2 py-0.5 bg-slate-700/60 rounded-full text-[10px] text-slate-300"
          >
            {tag}
          </span>
        ))}
        {(item.skillTags as string[]).length > 4 && (
          <span className="px-2 py-0.5 bg-slate-700/60 rounded-full text-[10px] text-slate-500">
            +{(item.skillTags as string[]).length - 4}
          </span>
        )}
      </div>
    )}

    {/* Hover CTA */}
    <div className="absolute right-4 bottom-4 opacity-0 group-hover:opacity-100 transition-opacity">
      <span className="flex items-center gap-1 text-xs text-indigo-400 font-medium">
        View <ExternalLink className="w-3 h-3" />
      </span>
    </div>
  </div>
);

const SkillCard: React.FC<{ item: SearchResult }> = ({ item }) => (
  <div className="group bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 hover:bg-slate-800/80 hover:border-violet-500/30 hover:shadow-lg hover:shadow-violet-500/5 transition-all duration-200">
    <div className="flex items-center gap-3 mb-3">
      <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center flex-shrink-0">
        <BookOpen className="w-5 h-5 text-violet-400" />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-white group-hover:text-violet-300 transition-colors truncate">
          {String(item.name || item.id)}
        </h3>
        {item.category && (
          <p className="text-xs text-slate-500 capitalize">{String(item.category)}</p>
        )}
      </div>
    </div>

    {item.description && (
      <p className="text-xs text-slate-400 line-clamp-2 mb-3">
        {String(item.description)}
      </p>
    )}

    <div className="flex items-center gap-3">
      {item.demandLevel && (
        <span className="inline-flex items-center gap-1 text-xs text-amber-400">
          <TrendingUp className="w-3 h-3" />
          {String(item.demandLevel)} demand
        </span>
      )}
      {item.avgTimeToLearn && (
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <Clock className="w-3 h-3" />
          {String(item.avgTimeToLearn)}
        </span>
      )}
    </div>

    {Array.isArray(item.tags) && item.tags.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {(item.tags as string[]).slice(0, 4).map((tag: string) => (
          <span
            key={tag}
            className="px-2 py-0.5 bg-violet-500/10 border border-violet-500/10 rounded-full text-[10px] text-violet-300"
          >
            {tag}
          </span>
        ))}
      </div>
    )}
  </div>
);

const MentorCard: React.FC<{ item: SearchResult }> = ({ item }) => (
  <div className="group bg-slate-800/50 border border-slate-700/50 rounded-2xl p-5 hover:bg-slate-800/80 hover:border-emerald-500/30 hover:shadow-lg hover:shadow-emerald-500/5 transition-all duration-200">
    <div className="flex items-center gap-3 mb-3">
      {/* Avatar */}
      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-md">
        {String(item.name || item.displayName || 'M')
          .split(' ')
          .map((n: string) => n[0])
          .join('')
          .slice(0, 2)
          .toUpperCase()}
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors truncate">
          {String(item.name || item.displayName || 'Mentor')}
        </h3>
        {item.title && (
          <p className="text-xs text-slate-400 truncate">{String(item.title)}</p>
        )}
      </div>
    </div>

    {item.bio && (
      <p className="text-xs text-slate-400 line-clamp-2 mb-3">{String(item.bio)}</p>
    )}

    <div className="flex items-center gap-4 text-xs">
      {item.rating !== undefined && (
        <span className="flex items-center gap-1 text-amber-400">
          <Star className="w-3 h-3 fill-current" />
          {Number(item.rating).toFixed(1)}
        </span>
      )}
      {item.sessionsCompleted !== undefined && (
        <span className="flex items-center gap-1 text-slate-500">
          <Award className="w-3 h-3" />
          {Number(item.sessionsCompleted)} sessions
        </span>
      )}
      {item.industryName && (
        <span className="text-slate-500 truncate">{String(item.industryName)}</span>
      )}
    </div>

    {Array.isArray(item.skillTags) && item.skillTags.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-3">
        {(item.skillTags as string[]).slice(0, 4).map((tag: string) => (
          <span
            key={tag}
            className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/10 rounded-full text-[10px] text-emerald-300"
          >
            {tag}
          </span>
        ))}
      </div>
    )}
  </div>
);

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

const SkeletonCard: React.FC = () => (
  <div className="bg-slate-800/40 border border-slate-700/30 rounded-2xl p-5 animate-pulse">
    <div className="h-3 bg-slate-700/60 rounded-full w-24 mb-4" />
    <div className="h-4 bg-slate-700/60 rounded-full w-3/4 mb-2" />
    <div className="h-3 bg-slate-700/40 rounded-full w-1/2 mb-4" />
    <div className="flex gap-2">
      <div className="h-5 bg-slate-700/40 rounded-full w-14" />
      <div className="h-5 bg-slate-700/40 rounded-full w-16" />
      <div className="h-5 bg-slate-700/40 rounded-full w-12" />
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// Empty State
// ---------------------------------------------------------------------------

const EmptyState: React.FC<{ query: string; category: SearchCategory }> = ({
  query,
  category,
}) => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="w-16 h-16 rounded-2xl bg-slate-800/60 border border-slate-700/50 flex items-center justify-center mb-4 mx-auto">
      {category === 'opportunities' ? (
        <Briefcase className="w-7 h-7 text-slate-600" />
      ) : category === 'skills' ? (
        <BookOpen className="w-7 h-7 text-slate-600" />
      ) : (
        <Users className="w-7 h-7 text-slate-600" />
      )}
    </div>
    <p className="text-slate-300 font-semibold mb-1">
      {query ? `No results for "${query}"` : `No ${category} found`}
    </p>
    <p className="text-sm text-slate-500 max-w-xs">
      {query
        ? 'Try adjusting your search or filters.'
        : `Start searching to discover ${category} on SkillBridge.`}
    </p>
  </div>
);

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export const SearchResults: React.FC<SearchResultsProps> = ({
  category,
  results,
  isLoading,
  hasSearched,
  query,
  onLoadMore,
  hasMore,
  isLoadingMore,
}) => {
  const renderCard = (item: SearchResult) => {
    switch (category) {
      case 'opportunities':
        return <OpportunityCard key={item.id} item={item} />;
      case 'skills':
        return <SkillCard key={item.id} item={item} />;
      case 'mentors':
        return <MentorCard key={item.id} item={item} />;
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (!hasSearched) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-500/20 to-violet-500/10 border border-indigo-500/20 flex items-center justify-center mb-5 mx-auto shadow-inner">
          {category === 'opportunities' ? (
            <Briefcase className="w-9 h-9 text-indigo-400" />
          ) : category === 'skills' ? (
            <BookOpen className="w-9 h-9 text-violet-400" />
          ) : (
            <Users className="w-9 h-9 text-emerald-400" />
          )}
        </div>
        <p className="text-slate-200 font-semibold text-lg mb-2">
          Discover {category === 'opportunities' ? 'Opportunities' : category === 'skills' ? 'Skills' : 'Mentors'}
        </p>
        <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
          {category === 'opportunities'
            ? 'Search for internships, jobs, projects, hackathons, and more — tailored for you.'
            : category === 'skills'
            ? 'Explore the SkillBridge skill catalog to find learning resources and close your gaps.'
            : 'Find experienced mentors who can guide your career journey.'}
        </p>
      </div>
    );
  }

  if (results.length === 0) {
    return <EmptyState query={query} category={category} />;
  }

  return (
    <div>
      <p className="text-xs text-slate-500 mb-4">
        {results.length} result{results.length !== 1 ? 's' : ''} found
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {results.map((item) => renderCard(item))}
      </div>

      {/* Load More */}
      {hasMore && onLoadMore && (
        <div className="flex justify-center mt-8">
          <button
            id="search-load-more-btn"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition shadow-sm shadow-indigo-500/20"
          >
            {isLoadingMore ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Loading…
              </>
            ) : (
              'Load More'
            )}
          </button>
        </div>
      )}
    </div>
  );
};

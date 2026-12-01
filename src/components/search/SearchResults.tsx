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
  <div className="group relative bg-white border border-[#DBE8F7] rounded-lg p-5 hover:border-[#9DBFE8] hover:shadow-xs transition-colors duration-150">
    {/* Type badge */}
    <div className="flex items-start justify-between gap-3 mb-3">
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1457D9] text-xs font-semibold">
        <Briefcase className="w-3 h-3" />
        {String(item.type || 'Opportunity')}
      </span>
      {item.remote !== undefined && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
          <Wifi className="w-3 h-3" />
          {item.remote ? 'Remote' : 'On-site'}
        </span>
      )}
    </div>

    <h3 className="text-sm font-semibold text-[#15243D] mb-1 group-hover:text-[#1457D9] transition-colors line-clamp-2">
      {String(item.title || item.id)}
    </h3>

    {item.companyName && (
      <p className="text-xs text-[#52627A] mb-2">{String(item.companyName)}</p>
    )}

    {item.location && (
      <p className="text-xs text-[#52627A] flex items-center gap-1 mb-3">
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
            className="px-2 py-0.5 bg-[#F8FBFE] border border-[#DBE8F7] rounded text-[11px] text-[#4B5F7B]"
          >
            {tag}
          </span>
        ))}
        {(item.skillTags as string[]).length > 4 && (
          <span className="px-2 py-0.5 bg-[#F8FBFE] border border-[#DBE8F7] rounded text-[11px] text-[#52627A]">
            +{(item.skillTags as string[]).length - 4}
          </span>
        )}
      </div>
    )}

    {/* Hover CTA */}
    <div className="mt-3 flex justify-end">
      <span className="flex items-center gap-1 text-xs text-[#1457D9] font-medium">
        View <ExternalLink className="w-3 h-3" />
      </span>
    </div>
  </div>
);

const SkillCard: React.FC<{ item: SearchResult }> = ({ item }) => (
  <div className="group bg-white border border-[#DBE8F7] rounded-lg p-5 hover:border-[#9DBFE8] hover:shadow-xs transition-colors duration-150">
    <div className="flex items-center gap-3 mb-3">
      <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] flex items-center justify-center flex-shrink-0">
        <BookOpen className="w-5 h-5 text-[#1457D9]" />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-[#15243D] group-hover:text-[#1457D9] transition-colors truncate">
          {String(item.name || item.id)}
        </h3>
        {item.category && (
          <p className="text-xs text-[#52627A] capitalize">{String(item.category)}</p>
        )}
      </div>
    </div>

    {item.description && (
      <p className="text-xs text-[#52627A] line-clamp-2 mb-3 leading-relaxed">
        {String(item.description)}
      </p>
    )}

    <div className="flex items-center gap-3">
      {item.demandLevel && (
        <span className="inline-flex items-center gap-1 text-xs text-amber-700 font-medium">
          <TrendingUp className="w-3 h-3" />
          {String(item.demandLevel)} demand
        </span>
      )}
      {item.avgTimeToLearn && (
        <span className="inline-flex items-center gap-1 text-xs text-[#52627A]">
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
            className="px-2 py-0.5 bg-[#EFF6FF] border border-[#DBE8F7] rounded text-[11px] text-[#1457D9]"
          >
            {tag}
          </span>
        ))}
      </div>
    )}
  </div>
);

const MentorCard: React.FC<{ item: SearchResult }> = ({ item }) => (
  <div className="group bg-white border border-[#DBE8F7] rounded-lg p-5 hover:border-[#9DBFE8] hover:shadow-xs transition-colors duration-150">
    <div className="flex items-center gap-3 mb-3">
      {/* Avatar */}
      <div className="w-10 h-10 rounded-lg bg-[#1457D9] flex items-center justify-center text-white font-semibold text-sm flex-shrink-0">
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
 <p className="text-xs text-[#52627A] truncate">{String(item.title)}</p>
 )}
 </div>
 </div>

 {item.bio && (
 <p className="text-xs text-[#52627A] line-clamp-2 mb-3">{String(item.bio)}</p>
 )}

 <div className="flex items-center gap-4 text-xs">
 {item.rating !== undefined && (
 <span className="flex items-center gap-1 text-amber-400">
 <Star className="w-3 h-3 fill-current" />
 {Number(item.rating).toFixed(1)}
 </span>
 )}
 {item.sessionsCompleted !== undefined && (
 <span className="flex items-center gap-1 text-[#52627A]">
 <Award className="w-3 h-3" />
 {Number(item.sessionsCompleted)} sessions
 </span>
 )}
 {item.industryName && (
 <span className="text-[#52627A] truncate">{String(item.industryName)}</span>
 )}
 </div>

 {Array.isArray(item.skillTags) && item.skillTags.length > 0 && (
 <div className="flex flex-wrap gap-1.5 mt-3">
 {(item.skillTags as string[]).slice(0, 4).map((tag: string) => (
 <span
 key={tag}
 className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/10 rounded text-[10px] text-emerald-300"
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
  <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 ">
    <div className="h-3 bg-[#EFF6FF] rounded w-24 mb-4" />
    <div className="h-4 bg-[#DBE8F7] rounded w-3/4 mb-2" />
    <div className="h-3 bg-[#F1F6FC] rounded w-1/2 mb-4" />
    <div className="flex gap-2">
      <div className="h-5 bg-[#F1F6FC] rounded w-14" />
      <div className="h-5 bg-[#F1F6FC] rounded w-16" />
      <div className="h-5 bg-[#F1F6FC] rounded w-12" />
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
  <div className="bg-white border border-[#DBE8F7] rounded-lg flex flex-col items-center justify-center py-16 px-6 text-center">
    <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] flex items-center justify-center mb-4 mx-auto">
      {category === 'opportunities' ? (
        <Briefcase className="w-6 h-6 text-[#1457D9]" />
      ) : category === 'skills' ? (
        <BookOpen className="w-6 h-6 text-[#1457D9]" />
      ) : (
        <Users className="w-6 h-6 text-[#1457D9]" />
      )}
    </div>
    <p className="text-[#15243D] font-semibold mb-1">
      {query ? `No results for "${query}"` : `No ${category} found`}
    </p>
    <p className="text-sm text-[#52627A] max-w-xs">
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
      <div className="bg-white border border-[#DBE8F7] rounded-lg flex flex-col items-center justify-center py-16 px-6 text-center">
        <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] flex items-center justify-center mb-4 mx-auto">
          {category === 'opportunities' ? (
            <Briefcase className="w-6 h-6 text-[#1457D9]" />
          ) : category === 'skills' ? (
            <BookOpen className="w-6 h-6 text-[#1457D9]" />
          ) : (
            <Users className="w-6 h-6 text-[#1457D9]" />
          )}
        </div>
        <p className="text-[#15243D] font-semibold text-base sm:text-lg mb-1.5">
          Discover {category === 'opportunities' ? 'Opportunities' : category === 'skills' ? 'Skills' : 'Mentors'}
        </p>
        <p className="text-sm text-[#52627A] max-w-sm leading-relaxed">
          {category === 'opportunities'
            ? 'Search for internships, jobs, projects, and roles relevant to your skills.'
            : category === 'skills'
            ? 'Explore the SkillBridge skill catalog to find learning resources and close skill gaps.'
            : 'Find experienced mentors who can support your career development.'}
        </p>
      </div>
    );
  }

  if (results.length === 0) {
    return <EmptyState query={query} category={category} />;
  }

  return (
    <div>
      <p className="text-xs font-medium text-[#52627A] mb-4">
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
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] disabled:opacity-50 text-white text-sm font-semibold transition-colors shadow-xs cursor-pointer"
          >
            {isLoadingMore ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Loading...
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

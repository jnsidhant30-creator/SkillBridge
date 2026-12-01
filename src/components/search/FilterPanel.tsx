import React from 'react';
import { Filter, ChevronDown } from 'lucide-react';
import { UserRole } from '../../types/user';

export type SearchCategory = 'opportunities' | 'skills' | 'mentors';

interface FilterPanelProps {
 activeRole: UserRole;
 category: SearchCategory;
 onCategoryChange: (cat: SearchCategory) => void;
 // Opportunity filters
 selectedType: string;
 onTypeChange: (t: string) => void;
 selectedRemote: '' | 'true' | 'false';
 onRemoteChange: (r: '' | 'true' | 'false') => void;
 selectedSkillTags: string[];
 onSkillTagToggle: (tag: string) => void;
 // Skill filters
 selectedSkillCategory: string;
 onSkillCategoryChange: (c: string) => void;
 // Reset
 onReset: () => void;
}

const OPPORTUNITY_TYPES = [
 { value: '', label: 'All Types' },
 { value: 'INTERNSHIP', label: 'Internship' },
 { value: 'JOB', label: 'Full-time Job' },
 { value: 'PROJECT', label: 'Project / Freelance' },
 { value: 'HACKATHON', label: 'Hackathon' },
 { value: 'RESEARCH', label: 'Research' },
];

const POPULAR_SKILL_TAGS = [
 'React', 'Python', 'Machine Learning', 'Cloud', 'Node.js',
 'TypeScript', 'SQL', 'Data Science', 'DevOps', 'Figma',
];

const SKILL_CATEGORIES = [
 { value: '', label: 'All Categories' },
 { value: 'frontend', label: 'Frontend' },
 { value: 'backend', label: 'Backend' },
 { value: 'data', label: 'Data & AI' },
 { value: 'design', label: 'Design' },
 { value: 'cloud', label: 'Cloud & DevOps' },
 { value: 'soft', label: 'Soft Skills' },
];

export const FilterPanel: React.FC<FilterPanelProps> = ({
 activeRole,
 category,
 onCategoryChange,
 selectedType,
 onTypeChange,
 selectedRemote,
 onRemoteChange,
 selectedSkillTags,
 onSkillTagToggle,
 selectedSkillCategory,
 onSkillCategoryChange,
 onReset,
}) => {
 const categories: { value: SearchCategory; label: string }[] = [
 { value: 'opportunities', label: 'Opportunities' },
 { value: 'skills', label: 'Skills' },
 { value: 'mentors', label: 'Mentors' },
 ];

 // Industry & Institution may not need mentor search prominently, but all roles can access
 return (
 <aside className="space-y-6">
 {/* Category selector */}
 <div>
 <p className="text-xs font-semibold text-[#52627A] mb-3 flex items-center gap-1.5">
        <Filter className="w-3.5 h-3.5 text-[#1457D9]" />
        Search Category
      </p>
      <div className="flex flex-col gap-1.5">
        {categories.map((c) => (
          <button
            key={c.value}
            id={`filter-category-${c.value}`}
            onClick={() => onCategoryChange(c.value)}
            className={`text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              category === c.value
                ? 'bg-[#1457D9] text-white shadow-2xs'
                : 'bg-[#F8FBFE] text-[#4B5F7B] hover:bg-[#F1F6FC] hover:text-[#15243D] border border-[#DBE8F7]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>

    {/* Opportunity-specific filters */}
    {category === 'opportunities' && (
      <>
        <div>
          <p className="text-xs font-semibold text-[#52627A] mb-2.5">
            Opportunity Type
          </p>
          <div className="relative">
            <select
              id="filter-opportunity-type"
              value={selectedType}
              onChange={(e) => onTypeChange(e.target.value)}
              className="w-full appearance-none bg-white border border-[#DBE8F7] rounded-lg px-3 py-2 text-sm text-[#15243D] pr-8 focus:outline-none focus:ring-2 focus:ring-[#1457D9]/15 focus:border-[#1457D9] cursor-pointer"
            >
              {OPPORTUNITY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#52627A] pointer-events-none" />
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#52627A] mb-2.5">
            Work Mode
          </p>
          <div className="flex flex-col gap-1.5">
            {[
              { value: '' as const, label: 'Any' },
              { value: 'true' as const, label: 'Remote' },
              { value: 'false' as const, label: 'On-site' },
            ].map((opt) => (
              <label
                key={opt.value}
                className="flex items-center gap-2.5 cursor-pointer group"
              >
                <input
                  type="radio"
                  name="remote-filter"
                  value={opt.value}
                  checked={selectedRemote === opt.value}
                  onChange={() => onRemoteChange(opt.value)}
                  className="accent-[#1457D9]"
                />
                <span className="text-sm text-[#4B5F7B] group-hover:text-[#15243D] transition-colors">
                  {opt.label}
                </span>
              </label>
            ))}
          </div>
        </div>
      </>
    )}

    {/* Skill-category filter */}
    {category === 'skills' && (
      <div>
        <p className="text-xs font-semibold text-[#52627A] mb-2.5">
          Skill Category
        </p>
        <div className="relative">
          <select
            id="filter-skill-category"
            value={selectedSkillCategory}
            onChange={(e) => onSkillCategoryChange(e.target.value)}
            className="w-full appearance-none bg-white border border-[#DBE8F7] rounded-lg px-3 py-2 text-sm text-[#15243D] pr-8 focus:outline-none focus:ring-2 focus:ring-[#1457D9]/15 focus:border-[#1457D9] cursor-pointer"
          >
            {SKILL_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#52627A] pointer-events-none" />
        </div>
      </div>
    )}

    {/* Popular skill tags (shared for opportunities & mentors) */}
    {(category === 'opportunities' || category === 'mentors') && (
      <div>
        <p className="text-xs font-semibold text-[#52627A] mb-2.5">
          Skill Tags
        </p>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_SKILL_TAGS.map((tag) => (
            <button
              key={tag}
              id={`filter-tag-${tag.toLowerCase().replace(/\s/g, '-')}`}
              onClick={() => onSkillTagToggle(tag)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors border cursor-pointer ${
                selectedSkillTags.includes(tag)
                  ? 'bg-[#1457D9] border-[#1457D9] text-white'
                  : 'bg-[#F8FBFE] border-[#DBE8F7] text-[#4B5F7B] hover:text-[#15243D] hover:border-[#9DBFE8]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>
    )}

    {/* Reset */}
    <button
      id="filter-reset-btn"
      onClick={onReset}
      className="w-full text-xs text-[#52627A] hover:text-rose-600 transition-colors py-1.5 border border-dashed border-[#DBE8F7] rounded-lg hover:border-rose-300 cursor-pointer"
    >
      Reset Filters
    </button>
  </aside>
 );
};

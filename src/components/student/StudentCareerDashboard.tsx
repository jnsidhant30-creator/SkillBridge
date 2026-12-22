/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  BookOpen,
  Briefcase,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  BookmarkCheck,
  Bookmark,
  Layers,
  ArrowRight,
  FileCheck,
  Info,
  SlidersHorizontal,
} from 'lucide-react';
import { CareerService } from '../../services/careerService';
import { LearningService } from '../../services/learningService';
import { FirestoreDataService } from '../../lib/firestoreService';
import { CareerTarget, CareerAnalysisResult, StudentCareerPreference } from '../../types/career';
import { LearningResource } from '../../types/learning';
import { Student } from '../../types/user';
import { Opportunity } from '../../types/opportunity';

interface StudentCareerDashboardProps {
  student: Student;
  onNavigateToOpportunity?: (opportunityId: string) => void;
  onNavigateToLearning?: (resourceId: string) => void;
}

export const StudentCareerDashboard: React.FC<StudentCareerDashboardProps> = ({
  student,
  onNavigateToOpportunity,
  onNavigateToLearning,
}) => {
  const [allTargets, setAllTargets] = useState<CareerTarget[]>([]);
  const [learningResources, setLearningResources] = useState<LearningResource[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [preferences, setPreferences] = useState<StudentCareerPreference>({
    studentId: student.uid,
    selectedTargetIds: [],
    updatedAt: new Date().toISOString(),
  });
  const [selectedTargetId, setSelectedTargetId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTrack, setFilterTrack] = useState<'ALL' | 'EXPLORING'>('ALL');
  const [isComparing, setIsComparing] = useState(false);

  const loadCareerData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [targets, prefs, resources, opps] = await Promise.all([
        CareerService.fetchActiveCareerTargets(),
        CareerService.fetchStudentPreferences(student.uid, {
          authUid: student.uid,
          role: 'STUDENT',
        }),
        LearningService.fetchActiveLearningResources().catch(() => []),
        FirestoreDataService.getPublishedOpportunities(100).catch(() => []),
      ]);
      setAllTargets(targets);
      setPreferences(prefs);
      setLearningResources(resources);
      setOpportunities(opps);
      setSelectedTargetId((prev) => prev || prefs.selectedTargetIds[0] || targets[0]?.id || '');
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load career targets and preferences.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (student?.uid) {
      loadCareerData();
    }
  }, [student?.uid]);

  // Filtered targets list
  const filteredTargets = useMemo(() => {
    return allTargets.filter((target) => {
      const matchesSearch =
        target.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (target.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        target.requiredSkills.some((s) =>
          s.skillName.toLowerCase().includes(searchQuery.toLowerCase())
        );

      if (!matchesSearch) return false;
      if (filterTrack === 'EXPLORING') {
        return preferences.selectedTargetIds.includes(target.id);
      }
      return true;
    });
  }, [allTargets, searchQuery, filterTrack, preferences.selectedTargetIds]);

  // Current active target
  const currentTarget = useMemo(() => {
    return allTargets.find((t) => t.id === selectedTargetId) || allTargets[0];
  }, [allTargets, selectedTargetId]);

  // Career fit analysis result (calculated deterministically on demand)
  const analysis: CareerAnalysisResult | null = useMemo(() => {
    if (!currentTarget) return null;
    return CareerService.analyzeCareerFit(
      student,
      currentTarget,
      learningResources,
      opportunities
    );
  }, [student, currentTarget, learningResources, opportunities]);

  // Comparison analyses if comparing
  const comparisonAnalyses = useMemo(() => {
    if (!isComparing || preferences.selectedTargetIds.length === 0) return [];
    return preferences.selectedTargetIds
      .map((id) => allTargets.find((t) => t.id === id))
      .filter((t): t is CareerTarget => Boolean(t))
      .map((target) =>
        CareerService.analyzeCareerFit(student, target, learningResources, opportunities)
      );
  }, [isComparing, preferences.selectedTargetIds, allTargets, student, learningResources, opportunities]);

  // Handle toggling career target selection preference
  const handleTogglePreference = async (targetId: string) => {
    try {
      setLoadError(null);
      const updated = await CareerService.toggleCareerTargetPreference(student.uid, targetId, {
        authUid: student.uid,
        role: 'STUDENT',
      });
      setPreferences(updated);
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to save career preference.');
    }
  };

  // Chart data: Required Skill Score vs Student Current Score
  const chartData = useMemo(() => {
    if (!analysis) return [];
    return analysis.gapResult.skills.map((skill) => ({
      name: skill.skillName,
      required: skill.requiredScore,
      student: skill.studentScore,
      gap: skill.gap,
      classification: skill.classification,
    }));
  }, [analysis]);

  return (
    <div className="space-y-4 pb-6" id="student-career-dashboard">
      {loadError && (
        <div role="alert" className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>{loadError}</span>
          <button type="button" onClick={loadCareerData} className="px-2.5 py-1 bg-[#1457D9] text-white rounded font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}
      {isLoading && (
        <div className="p-4 rounded-lg bg-white border border-[#DBE8F7] text-xs text-[#52627A]">
          Loading career target pathways...
        </div>
      )}
      {/* 1. Header / Context Card */}
      <div className="bg-white text-[#15243D] rounded-lg p-5 border border-[#DBE8F7] shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7]">
              <Compass className="w-3.5 h-3.5 text-[#1457D9]" />
              <span>Career Roadmap &amp; Targets</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#15243D]">
              Career Target Discovery
            </h1>
            <p className="text-xs sm:text-sm text-[#52627A] max-w-2xl leading-relaxed">
              Explore career targets, measure your current skill coverage against role expectations, and find focused learning paths.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-[#F8FBFE] p-3 rounded-lg border border-[#DBE8F7]">
            <div className="text-right pr-3 border-r border-[#DBE8F7]">
              <p className="text-xs text-[#52627A]">Selected Targets</p>
              <p className="text-lg font-bold text-[#15243D] tabular-nums">
                {preferences.selectedTargetIds.length}
              </p>
            </div>
            <button
              id="btn-toggle-comparison"
              onClick={() => setIsComparing(!isComparing)}
              disabled={preferences.selectedTargetIds.length < 2}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors ${isComparing
                  ? 'bg-[#1457D9] text-white'
                  : preferences.selectedTargetIds.length < 2
                    ? 'bg-[#F1F6FC] text-[#8D9CAE] cursor-not-allowed border border-[#DBE8F7]'
                    : 'bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] cursor-pointer'
                }`}
              title={
                preferences.selectedTargetIds.length < 2
                  ? 'Select at least 2 career targets to enable side-by-side comparison'
                  : 'Compare your selected career paths'
              }
            >
              <Layers className="w-4 h-4" />
              <span>{isComparing ? 'Close Comparison' : 'Compare Targets'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Side-by-Side Target Comparison View (If enabled) */}
      {isComparing && comparisonAnalyses.length >= 2 && (
        <div
          id="career-comparison-matrix"
          className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-4 sm:p-4.5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#DBE8F7] pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#15243D] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#1457D9]" />
                <span>Career Targets Factual Comparison</span>
              </h2>
              <p className="text-xs text-[#52627A] mt-0.5">
                Objective comparison based strictly on current student skill coverage. No arbitrary rankings.
              </p>
            </div>
            <button
              onClick={() => setIsComparing(false)}
              className="text-xs text-[#52627A] hover:text-[#15243D] font-medium"
            >
              Dismiss Matrix
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {comparisonAnalyses.map((item) => (
              <div
                key={item.careerTargetId}
                className={`p-5 rounded-lg border transition ${item.careerTargetId === selectedTargetId
                    ? 'border-[#1457D9] bg-[#EAF4FF]/20 ring-1 ring-[#1457D9]'
                    : 'border-[#DBE8F7] bg-[#F8FBFE]/50'
                  }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h3 className="font-bold text-[#15243D] text-base">{item.careerTitle}</h3>
                  <button
                    onClick={() => setSelectedTargetId(item.careerTargetId)}
                    className="text-xs font-semibold text-[#1457D9] hover:text-[#1457D9]"
                  >
                    View Details
                  </button>
                </div>

                <div className="space-y-3 text-xs text-[#52627A]">
                  <div className="flex justify-between py-1.5 border-b border-[#DBE8F7]/60">
                    <span className="text-[#52627A]">Current Skill Coverage</span>
                    <span className="font-bold text-[#15243D]">
                      {item.readinessSummary.skillCoveragePercentage}%
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#DBE8F7]/60">
                    <span className="text-[#52627A]">Strong Skills</span>
                    <span className="font-bold text-emerald-600">
                      {item.readinessSummary.strongCount} /{' '}
                      {item.readinessSummary.totalRequiredSkills}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#DBE8F7]/60">
                    <span className="text-[#52627A]">Needs Improvement</span>
                    <span className="font-bold text-amber-600">
                      {item.readinessSummary.improvementCount}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#DBE8F7]/60">
                    <span className="text-[#52627A]">Major Gaps</span>
                    <span className="font-bold text-rose-600">
                      {item.readinessSummary.majorGapCount}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#DBE8F7]/60">
                    <span className="text-[#52627A]">Learning Resources</span>
                    <span className="font-semibold text-[#15243D]">
                      {item.readinessSummary.availableLearningResourcesCount} available
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-[#52627A]">Matching Opportunities</span>
                    <span className="font-semibold text-[#1457D9]">
                      {item.readinessSummary.matchingOpportunitiesCount} published
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Career Targets Exploration & Search Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#15243D] flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#1457D9]" />
              <span>Available Career Targets</span>
            </h2>
            <p className="text-xs text-[#52627A]">
              Select one or multiple targets to track your personal skill alignment.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Filter Pill */}
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-[#DBE8F7] text-xs">
              <button
                id="filter-targets-all"
                onClick={() => setFilterTrack('ALL')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${filterTrack === 'ALL'
                    ? 'bg-white text-[#15243D] shadow-xs'
                    : 'text-[#52627A] hover:text-[#15243D]'
                  }`}
              >
                All Targets ({allTargets.length})
              </button>
              <button
                id="filter-targets-exploring"
                onClick={() => setFilterTrack('EXPLORING')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${filterTrack === 'EXPLORING'
                    ? 'bg-white text-[#1457D9] shadow-xs'
                    : 'text-[#52627A] hover:text-[#15243D]'
                  }`}
              >
                Selected ({preferences.selectedTargetIds.length})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-48 sm:w-64">
              <Search className="w-4 h-4 text-[#52627A] absolute left-3 top-2.5" />
              <input
                id="input-career-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search targets or skills..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#DBE8F7] text-xs text-[#15243D] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9]"
              />
            </div>
          </div>
        </div>

        {/* Career Targets Horizontal Grid / Cards */}
        {filteredTargets.length === 0 ? (
          <div className="bg-white rounded-lg border border-[#DBE8F7] p-8 text-center text-[#52627A] text-sm">
            <Compass className="w-8 h-8 mx-auto text-[#52627A] mb-2" />
            <p className="font-semibold text-[#15243D]">No career targets are currently available.</p>
            <p className="text-xs text-[#52627A] mt-1">
              Try adjusting your search query or filter criteria.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredTargets.map((target) => {
              const isSelected = preferences.selectedTargetIds.includes(target.id);
              const isActive = target.id === selectedTargetId;

              return (
                <div
                  key={target.id}
                  id={`career-target-card-${target.id}`}
                  onClick={() => setSelectedTargetId(target.id)}
                  className={`p-4 rounded-lg border cursor-pointer transition flex flex-col justify-between ${isActive
                      ? 'border-[#1457D9] bg-white ring-2 ring-[#1457D9]/20 shadow-xs'
                      : 'border-[#DBE8F7] bg-white hover:border-slate-300 hover:shadow-xs'
                    }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-[#15243D]">
                        {target.requiredSkills.length} Required Skills
                      </span>
                      <button
                        type="button"
                        id={`btn-bookmark-target-${target.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePreference(target.id);
                        }}
                        className={`p-1 rounded-md transition ${isSelected
                            ? 'text-[#1457D9] hover:text-[#1457D9] bg-[#EAF4FF]'
                            : 'text-[#52627A] hover:text-[#52627A]'
                          }`}
                        title={isSelected ? 'Remove from selected targets' : 'Add to selected targets'}
                      >
                        {isSelected ? (
                          <BookmarkCheck className="w-4 h-4 fill-[#1457D9]" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <h3 className="font-bold text-[#15243D] text-sm leading-snug line-clamp-1">
                      {target.title}
                    </h3>
                    <p className="text-xs text-[#52627A] line-clamp-2 leading-relaxed">
                      {target.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#DBE8F7] flex items-center justify-between text-xs">
                    <span className="text-[#52627A] font-medium">
                      {isSelected ? (
                        <span className="text-[#1457D9] font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Selected
                        </span>
                      ) : (
                        'Click to inspect'
                      )}
                    </span>
                    <span className="text-[#1457D9] font-semibold flex items-center gap-0.5">
                      Analyze <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Active Career Target Detailed Fit & Gap Analysis */}
      {!currentTarget || !analysis ? (
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-12 text-center text-[#52627A]">
          <Info className="w-8 h-8 mx-auto text-[#52627A] mb-2" />
          <p className="font-semibold text-[#15243D]">
            Select a career target to view your preparation overview.
          </p>
        </div>
      ) : (
        <div className="space-y-4" id="active-career-analysis-section">
          {/* Active Target Banner */}
          <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-4.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
                  Active Career Target
                </span>
                {preferences.selectedTargetIds.includes(currentTarget.id) && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> In Your Target List
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#15243D]">{currentTarget.title}</h2>
              <p className="text-xs sm:text-sm text-[#52627A] mt-1 max-w-3xl leading-relaxed">
                {currentTarget.description}
              </p>
              {currentTarget.qualification && (
                <p className="text-xs text-[#52627A] mt-2 flex items-center gap-1.5">
                  <FileCheck className="w-3.5 h-3.5 text-[#52627A]" />
                  <span>Standard Qualification: {currentTarget.qualification}</span>
                </p>
              )}
            </div>

            <button
              id="btn-toggle-active-preference"
              onClick={() => handleTogglePreference(currentTarget.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer ${preferences.selectedTargetIds.includes(currentTarget.id)
                  ? 'bg-[#F1F6FC] hover:bg-[#DBE8F7] text-[#15243D] border border-[#DBE8F7]'
                  : 'bg-[#1457D9] hover:bg-[#1048B8] text-white shadow-xs'
                }`}
            >
              {preferences.selectedTargetIds.includes(currentTarget.id) ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-[#1457D9]" />
                  <span>Selected in Target List</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  <span>Add to My Career Targets</span>
                </>
              )}
            </button>
          </div>

          {/* 5. Career Readiness / Preparation Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white p-3 sm:p-3.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-0.5">
              <p className="text-xs font-medium text-[#52627A]">Current Skill Coverage</p>
              <p className="text-xl sm:text-2xl font-bold text-[#1457D9]">
                {analysis.readinessSummary.skillCoveragePercentage}%
              </p>
              <p className="text-[11px] text-[#52627A]">Deterministic coverage</p>
            </div>

            <div className="bg-white p-3 sm:p-3.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-0.5">
              <p className="text-xs font-medium text-[#52627A]">Strong Skills</p>
              <p className="text-xl sm:text-2xl font-bold text-emerald-600">
                {analysis.readinessSummary.strongCount}
              </p>
              <p className="text-[11px] text-[#52627A]">Score &ge; required</p>
            </div>

            <div className="bg-white p-3 sm:p-3.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-0.5">
              <p className="text-xs font-medium text-[#52627A]">Needs Improvement</p>
              <p className="text-xl sm:text-2xl font-bold text-amber-600">
                {analysis.readinessSummary.improvementCount}
              </p>
              <p className="text-[11px] text-[#52627A]">1–15 pts below target</p>
            </div>

            <div className="bg-white p-3 sm:p-3.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-0.5">
              <p className="text-xs font-medium text-[#52627A]">Major Gaps</p>
              <p className="text-xl sm:text-2xl font-bold text-rose-600">
                {analysis.readinessSummary.majorGapCount}
              </p>
              <p className="text-[11px] text-[#52627A]">&gt;15 pts / missing</p>
            </div>

            <div className="bg-white p-3 sm:p-3.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-0.5">
              <p className="text-xs font-medium text-[#52627A]">Learning Resources</p>
              <p className="text-xl sm:text-2xl font-bold text-[#15243D]">
                {analysis.readinessSummary.availableLearningResourcesCount}
              </p>
              <p className="text-[11px] text-[#52627A]">Recommended learning</p>
            </div>

            <div className="bg-white p-3 sm:p-3.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-0.5">
              <p className="text-xs font-medium text-[#52627A]">Matching Jobs</p>
              <p className="text-xl sm:text-2xl font-bold text-[#1457D9]">
                {analysis.readinessSummary.matchingOpportunitiesCount}
              </p>
              <p className="text-[11px] text-[#52627A]">Published opportunities</p>
            </div>
          </div>

          {/* 6. Career Skill Requirements vs Current Student Score (Recharts & Grid) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Chart: Required Score vs Student Score */}
            <div className="lg:col-span-6 bg-white p-4 sm:p-4.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-[#15243D] text-sm flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#1457D9]" />
                    <span>Required Skill vs Student Skill Comparison</span>
                  </h3>
                  <p className="text-xs text-[#52627A]">
                    Direct benchmark comparison using existing Skill Gap rules.
                  </p>
                </div>
              </div>

              <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
                {chartData.map((item) => {
                  const studentPct = Math.min(Math.max(item.student, 0), 100);
                  const requiredPct = Math.min(Math.max(item.required, 0), 100);
                  const isMet = item.student >= item.required;

                  return (
                    <div key={item.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#15243D]">{item.name}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-[#52627A]">
                            Required: <strong className="text-[#15243D]">{item.required}</strong>
                          </span>
                          <span
                            className={`font-bold ${isMet
                                ? 'text-emerald-700'
                                : item.student >= item.required - 15
                                  ? 'text-amber-700'
                                  : 'text-rose-700'
                              }`}
                          >
                            You: {item.student}
                          </span>
                        </div>
                      </div>

                      <div className="w-full bg-slate-100 h-3 rounded relative overflow-hidden">
                        {/* Required benchmark indicator marker */}
                        <div
                          className="bg-[#1457D9] h-full rounded transition-all duration-300"
                          style={{ width: `${studentPct}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-1 bg-slate-900 z-10"
                          style={{ left: `calc(${requiredPct}% - 2px)` }}
                          title={`Required: ${item.required}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-3.5 text-xs text-[#52627A] pt-2 border-t border-[#DBE8F7]">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-3 bg-slate-900 rounded-xs" />
                  <span>Required Benchmark</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-[#1457D9] rounded-xs" />
                  <span>Your Verified Score</span>
                </div>
              </div>
            </div>

            {/* Categorized Skills Breakdown (Strong / Needs Improvement / Major Gaps) */}
            <div className="lg:col-span-6 bg-white p-4 sm:p-4.5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-3">
              <h3 className="font-bold text-[#15243D] text-sm flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#1457D9]" />
                <span>Skill Alignment Details</span>
              </h3>

              <div className="space-y-2.5 max-h-68 overflow-y-auto pr-1">
                {analysis.gapResult.skills.map((skill) => {
                  const isStrong = skill.classification === 'Strong';
                  const isImprovement = skill.classification === 'Needs Improvement';

                  return (
                    <div
                      key={skill.skillName}
                      className="p-3 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE]/50 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#15243D]">{skill.skillName}</span>
                          <span
                            className={`px-2 py-0.5 rounded font-semibold text-[10px] ${isStrong
                                ? 'bg-emerald-100 text-emerald-800'
                                : isImprovement
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                          >
                            {skill.classification}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#52627A]">
                          {isStrong ? (
                            'Exceeds or meets benchmark'
                          ) : (
                            <span>
                              {skill.gap} point{skill.gap === 1 ? '' : 's'} gap
                              {skill.studentScore === 0 ? ' (Skill not tested)' : ''}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="font-bold text-[#15243D]">
                          {skill.studentScore} <span className="text-[#52627A] font-normal">/ {skill.requiredScore}</span>
                        </div>
                        <span className="text-[10px] text-[#52627A]">Score / Target</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 7. Recommended Learning Resources for Identified Gaps */}
          <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-xs p-4 sm:p-4.5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#EDF4FC]">
              <div>
                <h3 className="font-semibold text-[#15243D] text-sm sm:text-base flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#1457D9]" />
                  <span>Recommended Learning Resources</span>
                </h3>
                <p className="text-xs text-[#52627A]">
                  Curated resources from authoritative documentation addressing verified career skill gaps.
                </p>
              </div>
            </div>

            {analysis.recommendations.recommendations.length === 0 ? (
              <div className="p-6 text-center bg-emerald-50/50 rounded-lg border border-emerald-100">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto mb-1.5" />
                <p className="text-sm font-bold text-emerald-900">
                  Full Skill Coverage for this Target
                </p>
                <p className="text-xs text-emerald-700 mt-0.5">
                  You already meet all benchmark required scores for {currentTarget.title}.
                </p>
              </div>
            ) : (() => {
              const skillsWithResources = analysis.recommendedResources.filter((g) => g.resources.length > 0);
              const skillsWithoutResources = analysis.recommendedResources.filter((g) => g.resources.length === 0);

              return (
                <div className="space-y-3">
                  {skillsWithResources.map((group) => (
                    <div
                      key={group.skillName}
                      className="p-3.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE]/60 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#15243D] text-xs sm:text-sm">{group.skillName}</span>
                        <span className="text-[11px] font-semibold text-[#1457D9] bg-[#EAF4FF] px-2 py-0.5 rounded border border-[#DBE8F7]">
                          {group.resources.length} {group.resources.length === 1 ? 'module' : 'modules'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {group.resources.map((res) => (
                          <div
                            key={res.id}
                            className="p-2.5 bg-white rounded-lg border border-[#DBE8F7] flex flex-col justify-between hover:border-[#1457D9] transition shadow-2xs"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h4 className="text-xs font-bold text-[#15243D] line-clamp-1">
                                  {res.title}
                                </h4>
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-[#52627A] shrink-0">
                                  {res.resourceType}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#52627A] line-clamp-1 mt-0.5">
                                {res.description}
                              </p>
                            </div>

                            <div className="mt-2 pt-1.5 border-t border-[#EDF4FC] flex items-center justify-between text-xs">
                              <span className="text-[#52627A] text-[10px] font-medium">
                                {res.provider}
                              </span>
                              <div className="flex items-center gap-2">
                                {onNavigateToLearning && (
                                  <button
                                    type="button"
                                    onClick={() => onNavigateToLearning(res.id)}
                                    className="text-xs font-bold text-[#1457D9] hover:underline cursor-pointer"
                                  >
                                    Open Course
                                  </button>
                                )}
                                <a
                                  href={res.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1 text-[#52627A] hover:text-[#1457D9] transition cursor-pointer"
                                  title="Open official documentation"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {skillsWithoutResources.length > 0 && (
                    <div className="p-3 bg-[#F8FBFE] border border-dashed border-[#DBE8F7] rounded-lg flex items-center gap-2 text-xs text-[#52627A]">
                      <Info className="w-4 h-4 text-[#52627A] shrink-0" />
                      <span>
                        Curated modules pending for:{' '}
                        <strong className="text-[#15243D]">
                          {skillsWithoutResources.map((g) => g.skillName).join(', ')}
                        </strong>
                        . Self-study documentation reference recommended.
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* 8. Matching Published Opportunities */}
          <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-xs p-4 sm:p-4.5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-[#15243D] text-base flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-[#1457D9]" />
                  <span>Matching Industry Opportunities</span>
                </h3>
                <p className="text-xs text-[#52627A] mt-0.5">
                  Published internships and full-time roles aligning with {currentTarget.title}, evaluated with the deterministic 50/15/15/10/5/5 matching engine.
                </p>
              </div>
            </div>

            {analysis.matchingOpportunities.length === 0 ? (
              <div className="p-5 sm:p-6 text-center bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
                <Briefcase className="w-8 h-8 text-[#52627A] mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#15243D]">
                  No published opportunities currently match this career target.
                </p>
                <p className="text-xs text-[#52627A] mt-1">
                  Check back soon as industry partners post new positions regularly.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis.matchingOpportunities.map(({ opportunity, matchResult }) => {
                  return (
                    <div
                      key={opportunity.id}
                      className="p-3.5 sm:p-4 rounded-lg border border-[#DBE8F7] bg-white hover:border-[#DBE8F7] hover:shadow-xs transition flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-semibold text-[#1457D9]">
                              {opportunity.type} · {opportunity.workplaceType}
                            </span>
                            <h4 className="font-bold text-[#15243D] text-base line-clamp-1">
                              {opportunity.title}
                            </h4>
                            <p className="text-xs text-[#52627A]">{opportunity.companyName}</p>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-xs font-bold px-2.5 py-1 rounded bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
                              {matchResult.overallScore}% Match
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-[#52627A] line-clamp-2 leading-relaxed">
                          {opportunity.description}
                        </p>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {(opportunity.requiredSkills || []).map((s) => (
                            <span
                              key={s.name}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-[#15243D] font-medium"
                            >
                              {s.name} ({s.score})
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#DBE8F7] flex items-center justify-between text-xs">
                        <span className="text-[#52627A]">{opportunity.location}</span>
                        {onNavigateToOpportunity && (
                          <button
                            id={`btn-view-opp-${opportunity.id}`}
                            onClick={() => onNavigateToOpportunity(opportunity.id)}
                            className="font-bold text-[#1457D9] hover:text-[#1457D9] flex items-center gap-1"
                          >
                            <span>Review & Apply</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

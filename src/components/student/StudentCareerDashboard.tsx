/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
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
import { CareerTarget, CareerAnalysisResult } from '../../types/career';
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
  // Available career targets
  const allTargets = useMemo(() => CareerService.getActiveCareerTargets(), []);

  // Student saved preferences (supports multiple exploration targets)
  const [preferences, setPreferences] = useState(() =>
    CareerService.getStudentPreferences(student.uid, {
      authUid: student.uid,
      role: 'STUDENT',
    })
  );

  // Active selected target for in-depth inspection
  const [selectedTargetId, setSelectedTargetId] = useState<string>(() => {
    if (preferences.selectedTargetIds.length > 0) {
      return preferences.selectedTargetIds[0];
    }
    return allTargets[0]?.id || '';
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTrack, setFilterTrack] = useState<'ALL' | 'EXPLORING'>('ALL');
  const [isComparing, setIsComparing] = useState(false);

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
    return CareerService.analyzeCareerFit(student, currentTarget);
  }, [student, currentTarget]);

  // Comparison analyses if comparing
  const comparisonAnalyses = useMemo(() => {
    if (!isComparing || preferences.selectedTargetIds.length === 0) return [];
    return preferences.selectedTargetIds
      .map((id) => allTargets.find((t) => t.id === id))
      .filter((t): t is CareerTarget => Boolean(t))
      .map((target) => CareerService.analyzeCareerFit(student, target));
  }, [isComparing, preferences.selectedTargetIds, allTargets, student]);

  // Handle toggling career target selection preference
  const handleTogglePreference = async (targetId: string) => {
    const updated = await CareerService.toggleCareerTargetPreference(student.uid, targetId, {
      authUid: student.uid,
      role: 'STUDENT',
    });
    setPreferences(updated);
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
    <div className="space-y-8 pb-12" id="student-career-dashboard">
      {/* 1. Header / Context Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              <Compass className="w-3.5 h-3.5 text-indigo-400" />
              <span>Career Guidance & Alignment</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Personalized Career Target Discovery
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              Explore industry career targets, evaluate your verified skill coverage against factual
              hiring benchmarks, and identify high-impact learning paths and matching opportunities.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
            <div className="text-right pr-3 border-r border-slate-700">
              <p className="text-xs text-slate-400">Selected Targets</p>
              <p className="text-lg font-bold text-white">
                {preferences.selectedTargetIds.length}
              </p>
            </div>
            <button
              id="btn-toggle-comparison"
              onClick={() => setIsComparing(!isComparing)}
              disabled={preferences.selectedTargetIds.length < 2}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                isComparing
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : preferences.selectedTargetIds.length < 2
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-600'
              }`}
              title={
                preferences.selectedTargetIds.length < 2
                  ? 'Select at least 2 career targets to enable factual side-by-side comparison'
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
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-600" />
                <span>Career Targets Factual Comparison</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Objective comparison based strictly on current student skill coverage. No arbitrary rankings.
              </p>
            </div>
            <button
              onClick={() => setIsComparing(false)}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              Dismiss Matrix
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {comparisonAnalyses.map((item) => (
              <div
                key={item.careerTargetId}
                className={`p-5 rounded-xl border transition ${
                  item.careerTargetId === selectedTargetId
                    ? 'border-indigo-500 bg-indigo-50/20 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h3 className="font-bold text-slate-900 text-base">{item.careerTitle}</h3>
                  <button
                    onClick={() => setSelectedTargetId(item.careerTargetId)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    View Details
                  </button>
                </div>

                <div className="space-y-3 text-xs text-slate-600">
                  <div className="flex justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Current Skill Coverage</span>
                    <span className="font-bold text-slate-900">
                      {item.readinessSummary.skillCoveragePercentage}%
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Strong Skills</span>
                    <span className="font-bold text-emerald-600">
                      {item.readinessSummary.strongCount} /{' '}
                      {item.readinessSummary.totalRequiredSkills}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Needs Improvement</span>
                    <span className="font-bold text-amber-600">
                      {item.readinessSummary.improvementCount}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Major Gaps</span>
                    <span className="font-bold text-rose-600">
                      {item.readinessSummary.majorGapCount}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Learning Resources</span>
                    <span className="font-semibold text-slate-800">
                      {item.readinessSummary.availableLearningResourcesCount} available
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Matching Opportunities</span>
                    <span className="font-semibold text-indigo-700">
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
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Compass className="w-5 h-5 text-indigo-600" />
              <span>Available Career Targets</span>
            </h2>
            <p className="text-xs text-slate-500">
              Select one or multiple targets to track your personal skill alignment.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Filter Pill */}
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
              <button
                id="filter-targets-all"
                onClick={() => setFilterTrack('ALL')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${
                  filterTrack === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Targets ({allTargets.length})
              </button>
              <button
                id="filter-targets-exploring"
                onClick={() => setFilterTrack('EXPLORING')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${
                  filterTrack === 'EXPLORING'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Selected ({preferences.selectedTargetIds.length})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-48 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                id="input-career-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search targets or skills..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Career Targets Horizontal Grid / Cards */}
        {filteredTargets.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
            <Compass className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <p className="font-semibold text-slate-700">No career targets are currently available.</p>
            <p className="text-xs text-slate-500 mt-1">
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
                  className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                    isActive
                      ? 'border-indigo-600 bg-white ring-2 ring-indigo-500/20 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {target.requiredSkills.length} Required Skills
                      </span>
                      <button
                        type="button"
                        id={`btn-bookmark-target-${target.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTogglePreference(target.id);
                        }}
                        className={`p-1 rounded-md transition ${
                          isSelected
                            ? 'text-indigo-600 hover:text-indigo-800 bg-indigo-50'
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                        title={isSelected ? 'Remove from selected targets' : 'Add to selected targets'}
                      >
                        {isSelected ? (
                          <BookmarkCheck className="w-4 h-4 fill-indigo-600" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-1">
                      {target.title}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {target.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">
                      {isSelected ? (
                        <span className="text-indigo-600 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Selected
                        </span>
                      ) : (
                        'Click to inspect'
                      )}
                    </span>
                    <span className="text-indigo-600 font-semibold flex items-center gap-0.5">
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
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          <Info className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <p className="font-semibold text-slate-700">
            Select a career target to view your preparation overview.
          </p>
        </div>
      ) : (
        <div className="space-y-8" id="active-career-analysis-section">
          {/* Active Target Banner */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                  Active Career Target
                </span>
                {preferences.selectedTargetIds.includes(currentTarget.id) && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> In Your Target List
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{currentTarget.title}</h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
                {currentTarget.description}
              </p>
              {currentTarget.qualification && (
                <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                  <FileCheck className="w-3.5 h-3.5 text-slate-400" />
                  <span>Standard Qualification: {currentTarget.qualification}</span>
                </p>
              )}
            </div>

            <button
              id="btn-toggle-active-preference"
              onClick={() => handleTogglePreference(currentTarget.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition shrink-0 ${
                preferences.selectedTargetIds.includes(currentTarget.id)
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
              }`}
            >
              {preferences.selectedTargetIds.includes(currentTarget.id) ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-indigo-600 fill-indigo-600" />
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
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <p className="text-xs font-medium text-slate-500">Current Skill Coverage</p>
              <p className="text-2xl font-bold text-indigo-600">
                {analysis.readinessSummary.skillCoveragePercentage}%
              </p>
              <p className="text-[11px] text-slate-400">Deterministic coverage</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <p className="text-xs font-medium text-slate-500">Strong Skills</p>
              <p className="text-2xl font-bold text-emerald-600">
                {analysis.readinessSummary.strongCount}
              </p>
              <p className="text-[11px] text-slate-400">Score &ge; required</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <p className="text-xs font-medium text-slate-500">Needs Improvement</p>
              <p className="text-2xl font-bold text-amber-600">
                {analysis.readinessSummary.improvementCount}
              </p>
              <p className="text-[11px] text-slate-400">1–15 pts below target</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <p className="text-xs font-medium text-slate-500">Major Gaps</p>
              <p className="text-2xl font-bold text-rose-600">
                {analysis.readinessSummary.majorGapCount}
              </p>
              <p className="text-[11px] text-slate-400">&gt;15 pts / missing</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <p className="text-xs font-medium text-slate-500">Learning Resources</p>
              <p className="text-2xl font-bold text-slate-800">
                {analysis.readinessSummary.availableLearningResourcesCount}
              </p>
              <p className="text-[11px] text-slate-400">Targeted remediation</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <p className="text-xs font-medium text-slate-500">Matching Jobs</p>
              <p className="text-2xl font-bold text-indigo-700">
                {analysis.readinessSummary.matchingOpportunitiesCount}
              </p>
              <p className="text-[11px] text-slate-400">Published opportunities</p>
            </div>
          </div>

          {/* 6. Career Skill Requirements vs Current Student Score (Recharts & Grid) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Chart: Required Score vs Student Score */}
            <div className="lg:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-600" />
                    <span>Required Skill vs Student Skill Comparison</span>
                  </h3>
                  <p className="text-xs text-slate-500">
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
                        <span className="font-semibold text-slate-800">{item.name}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-slate-500">
                            Required: <strong className="text-slate-700">{item.required}</strong>
                          </span>
                          <span
                            className={`font-bold ${
                              isMet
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

                      <div className="w-full bg-slate-100 h-3 rounded-full relative overflow-hidden">
                        {/* Required benchmark indicator marker */}
                        <div
                          className="bg-indigo-600 h-full rounded-full transition-all duration-300"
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

              <div className="flex items-center justify-center gap-6 text-xs text-slate-500 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-3 bg-slate-900 rounded-xs" />
                  <span>Required Benchmark</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-indigo-600 rounded-xs" />
                  <span>Your Verified Score</span>
                </div>
              </div>
            </div>

            {/* Categorized Skills Breakdown (Strong / Needs Improvement / Major Gaps) */}
            <div className="lg:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                <span>Skill Alignment Details</span>
              </h3>

              <div className="space-y-2.5 max-h-68 overflow-y-auto pr-1">
                {analysis.gapResult.skills.map((skill) => {
                  const isStrong = skill.classification === 'Strong';
                  const isImprovement = skill.classification === 'Needs Improvement';

                  return (
                    <div
                      key={skill.skillName}
                      className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{skill.skillName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                              isStrong
                                ? 'bg-emerald-100 text-emerald-800'
                                : isImprovement
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {skill.classification}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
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
                        <div className="font-bold text-slate-800">
                          {skill.studentScore} <span className="text-slate-400 font-normal">/ {skill.requiredScore}</span>
                        </div>
                        <span className="text-[10px] text-slate-400">Score / Target</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 7. Recommended Learning Resources for Identified Gaps */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                  <span>Targeted Learning Remediation</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Curated resources from authoritative documentation and tutorials addressing your career skill gaps.
                </p>
              </div>
            </div>

            {analysis.recommendations.recommendations.length === 0 ? (
              <div className="p-8 text-center bg-emerald-50/50 rounded-xl border border-emerald-100">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-emerald-900">
                  Full Skill Coverage for this Target
                </p>
                <p className="text-xs text-emerald-700 mt-1">
                  You already meet all benchmark required scores for {currentTarget.title}.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {analysis.recommendedResources.map((group) => {
                  const hasResources = group.resources.length > 0;

                  return (
                    <div
                      key={group.skillName}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800 text-sm">{group.skillName}</span>
                          <span className="text-xs text-slate-500">
                            ({group.resources.length} available resource{group.resources.length === 1 ? '' : 's'})
                          </span>
                        </div>
                      </div>

                      {!hasResources ? (
                        <p className="text-xs text-slate-500 italic">
                          No learning resource is currently available for this skill.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {group.resources.map((res) => (
                            <div
                              key={res.id}
                              className="p-3 bg-white rounded-lg border border-slate-200 flex flex-col justify-between"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="text-xs font-bold text-slate-900 line-clamp-1">
                                    {res.title}
                                  </h4>
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                                    {res.resourceType}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">
                                  {res.description}
                                </p>
                              </div>

                              <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                                <span className="text-slate-400 text-[10px]">
                                  {res.provider}
                                </span>
                                <div className="flex items-center gap-2">
                                  {onNavigateToLearning && (
                                    <button
                                      onClick={() => onNavigateToLearning(res.id)}
                                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                                    >
                                      Open Course
                                    </button>
                                  )}
                                  <a
                                    href={res.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="p-1 text-slate-400 hover:text-slate-700"
                                    title="Open official documentation"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 8. Matching Published Opportunities */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-indigo-600" />
                  <span>Matching Industry Opportunities</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Published internships and full-time roles aligning with {currentTarget.title}, evaluated with the deterministic 50/15/15/10/5/5 matching engine.
                </p>
              </div>
            </div>

            {analysis.matchingOpportunities.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200">
                <Briefcase className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">
                  No published opportunities currently match this career target.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Check back soon as industry partners post new positions regularly.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis.matchingOpportunities.map(({ opportunity, matchResult }) => {
                  return (
                    <div
                      key={opportunity.id}
                      className="p-5 rounded-xl border border-slate-200 bg-white hover:border-indigo-200 hover:shadow-xs transition flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600">
                              {opportunity.type} · {opportunity.workplaceType}
                            </span>
                            <h4 className="font-bold text-slate-900 text-base line-clamp-1">
                              {opportunity.title}
                            </h4>
                            <p className="text-xs text-slate-600">{opportunity.companyName}</p>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                              {matchResult.overallScore}% Match
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {opportunity.description}
                        </p>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {opportunity.requiredSkills.map((s) => (
                            <span
                              key={s.name}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium"
                            >
                              {s.name} ({s.score})
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-500">{opportunity.location}</span>
                        {onNavigateToOpportunity && (
                          <button
                            id={`btn-view-opp-${opportunity.id}`}
                            onClick={() => onNavigateToOpportunity(opportunity.id)}
                            className="font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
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

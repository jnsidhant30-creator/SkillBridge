import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  PlayCircle,
  Search,
  Sparkles,
  TrendingUp,
  AlertCircle,
  Layers,
  ChevronRight,
  Target,
  Check,
} from 'lucide-react';
import { Student } from '../../types/user';
import { Opportunity } from '../../types/opportunity';
import {
  LearningProgress,
  LearningResource,
  LearningResourceType,
  RecommendedLearningItem,
  RequirementSource,
} from '../../types/learning';
import { LearningService } from '../../services/learningService';
import { OpportunityService } from '../../services/opportunityService';
import { ResourceDetailModal } from './ResourceDetailModal';

interface LearningDashboardProps {
  student: Student;
  opportunities?: Opportunity[];
  initialResourceId?: string;
  onNavigateToOpportunity?: (oppId: string) => void;
}

type TabType = 'recommended' | 'in_progress' | 'completed' | 'all';

export const LearningDashboard: React.FC<LearningDashboardProps> = ({
  student,
  opportunities = [],
  initialResourceId,
  onNavigateToOpportunity,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('recommended');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState('ALL');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<LearningResourceType | 'ALL'>('ALL');
  const [selectedDifficultyFilter, setSelectedDifficultyFilter] = useState('ALL');

  // Requirement source selector (Opportunity or Target)
  const publishedOpportunities = useMemo(() => {
    return OpportunityService.getPublishedOpportunities();
  }, [opportunities]);

  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    publishedOpportunities[0]?.id || ''
  );

  // Selected resource for modal detail view
  const [selectedResource, setSelectedResource] = useState<LearningResource | null>(() => {
    if (initialResourceId) {
      return LearningService.getLearningResourceById(initialResourceId) || null;
    }
    return null;
  });

  // Learning progress for current student
  const [progressList, setProgressList] = useState<LearningProgress[]>(() => {
    return LearningService.getMyLearningProgress(student.uid);
  });

  // Success toast/message state
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const refreshProgress = () => {
    setProgressList(LearningService.getMyLearningProgress(student.uid));
  };

  // Active requirement source object
  const requirementSource = useMemo<RequirementSource | undefined>(() => {
    if (!selectedSourceId) return undefined;
    const opp = publishedOpportunities.find((o) => o.id === selectedSourceId);
    if (!opp) return undefined;
    return {
      type: 'OPPORTUNITY',
      id: opp.id,
      title: `${opp.title} (${opp.companyName})`,
    };
  }, [selectedSourceId, publishedOpportunities]);

  // Recommendations calculated deterministically via skillGapEngine & recommendationEngine
  const recommendationData = useMemo(() => {
    if (!requirementSource) {
      return {
        recommendations: [],
        notice: 'Select an opportunity or career target to generate skill-gap-based learning recommendations.',
      };
    }
    return LearningService.getRecommendedResources(student, requirementSource);
  }, [student, requirementSource]);

  // All active resources available in catalog
  const allActiveResources = useMemo(() => {
    return LearningService.getActiveLearningResources();
  }, []);

  // Filtered resources for "All Resources" catalog tab
  const filteredCatalogResources = useMemo(() => {
    return LearningService.getActiveLearningResources({
      skill: selectedSkillFilter,
      resourceType: selectedTypeFilter,
      difficulty: selectedDifficultyFilter,
      search: searchQuery,
    });
  }, [selectedSkillFilter, selectedTypeFilter, selectedDifficultyFilter, searchQuery]);

  // Distinct skills for filter dropdown
  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    allActiveResources.forEach((r) => set.add(r.skillName));
    return Array.from(set).sort();
  }, [allActiveResources]);

  // Progress lookup map by resourceId
  const progressMap = useMemo(() => {
    const map = new Map<string, LearningProgress>();
    progressList.forEach((p) => map.set(p.resourceId, p));
    return map;
  }, [progressList]);

  // In-progress and completed lists
  const inProgressResources = useMemo(() => {
    const list: { resource: LearningResource; progress: LearningProgress }[] = [];
    progressList
      .filter((p) => p.status === 'IN_PROGRESS')
      .forEach((p) => {
        const res = LearningService.getLearningResourceById(p.resourceId);
        if (res && res.isActive) {
          list.push({ resource: res, progress: p });
        }
      });
    return list;
  }, [progressList]);

  const completedResources = useMemo(() => {
    const list: { resource: LearningResource; progress: LearningProgress }[] = [];
    progressList
      .filter((p) => p.status === 'COMPLETED')
      .forEach((p) => {
        const res = LearningService.getLearningResourceById(p.resourceId);
        if (res) {
          list.push({ resource: res, progress: p });
        }
      });
    return list;
  }, [progressList]);

  // Action handlers
  const handleStartResource = (resourceId: string) => {
    try {
      LearningService.startLearningResource(student.uid, student.uid, resourceId);
      refreshProgress();
      setFeedbackMessage('Resource marked as In Progress. Happy learning!');
      setTimeout(() => setFeedbackMessage(null), 4000);
      if (selectedResource && selectedResource.id === resourceId) {
        setSelectedResource({ ...selectedResource });
      }
    } catch (err: any) {
      setFeedbackMessage(err.message || 'Failed to start learning resource');
      setTimeout(() => setFeedbackMessage(null), 4000);
    }
  };

  const handleCompleteResource = (resourceId: string) => {
    try {
      const result = LearningService.completeLearningResource(student.uid, student.uid, resourceId);
      refreshProgress();
      setFeedbackMessage(
        `Learning evidence recorded for ${result.evidence.resourceTitle}. Skill proficiency score remains unchanged per academic guidelines.`
      );
      setTimeout(() => setFeedbackMessage(null), 6000);
      if (selectedResource && selectedResource.id === resourceId) {
        setSelectedResource({ ...selectedResource });
      }
    } catch (err: any) {
      setFeedbackMessage(err.message || 'Failed to complete learning resource');
      setTimeout(() => setFeedbackMessage(null), 4000);
    }
  };

  return (
    <div id="learning-dashboard-container" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 to-indigo-950 p-6 sm:p-8 rounded-2xl text-white shadow-xl border border-slate-800">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase tracking-wider">
              SkillBridge Ecosystem
            </span>
            <span className="text-xs text-slate-400 font-medium">Phase 8</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Learning & Skill Development
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            Close skill gaps against real industry requirements using authoritative, verified learning materials. Learning completions are tracked as self-directed academic evidence.
          </p>
        </div>

        {/* Quick Counters */}
        <div className="flex items-center gap-3">
          <div className="bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700/80 text-center min-w-[90px]">
            <p className="text-2xl font-black text-blue-400">{inProgressResources.length}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">In Progress</p>
          </div>
          <div className="bg-slate-800/80 px-4 py-3 rounded-xl border border-slate-700/80 text-center min-w-[90px]">
            <p className="text-2xl font-black text-emerald-400">{completedResources.length}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Completed</p>
          </div>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedbackMessage && (
        <div
          id="learning-feedback-toast"
          className="p-4 rounded-xl bg-slate-900 text-slate-100 text-sm font-medium border border-indigo-500/50 shadow-lg flex items-center justify-between animate-fade-in"
        >
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
          <button
            onClick={() => setFeedbackMessage(null)}
            className="text-slate-400 hover:text-white text-xs underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-8 overflow-x-auto text-sm font-semibold" aria-label="Tabs">
          <button
            id="tab-recommended-learning"
            onClick={() => setActiveTab('recommended')}
            className={`pb-4 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition ${
              activeTab === 'recommended'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Recommended Learning</span>
            {recommendationData.recommendations.length > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-indigo-100 text-indigo-700">
                {recommendationData.recommendations.length}
              </span>
            )}
          </button>

          <button
            id="tab-in-progress"
            onClick={() => setActiveTab('in_progress')}
            className={`pb-4 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition ${
              activeTab === 'in_progress'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <PlayCircle className="w-4 h-4" />
            <span>In Progress</span>
            {inProgressResources.length > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700">
                {inProgressResources.length}
              </span>
            )}
          </button>

          <button
            id="tab-completed"
            onClick={() => setActiveTab('completed')}
            className={`pb-4 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition ${
              activeTab === 'completed'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Completed</span>
            {completedResources.length > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700">
                {completedResources.length}
              </span>
            )}
          </button>

          <button
            id="tab-all-resources"
            onClick={() => setActiveTab('all')}
            className={`pb-4 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition ${
              activeTab === 'all'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>All Resources</span>
            <span className="ml-2 px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700">
              {allActiveResources.length}
            </span>
          </button>
        </nav>
      </div>

      {/* ========================================================================= */}
      {/* 1. RECOMMENDED LEARNING TAB */}
      {/* ========================================================================= */}
      {activeTab === 'recommended' && (
        <div className="space-y-6">
          {/* Requirement Source Picker */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <label htmlFor="requirement-source-select" className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Target className="w-4 h-4 text-indigo-600" />
                <span>Requirement Benchmark Source</span>
              </label>
              <p className="text-xs text-slate-500">
                Skill gaps and prioritized recommendations are calculated against real required skills.
              </p>
            </div>

            <div className="min-w-[280px] sm:min-w-[340px]">
              <select
                id="requirement-source-select"
                value={selectedSourceId}
                onChange={(e) => setSelectedSourceId(e.target.value)}
                className="w-full text-sm font-semibold rounded-xl border-slate-300 text-slate-800 bg-slate-50 focus:border-indigo-500 focus:ring-indigo-500 py-2.5 px-3 border shadow-sm"
              >
                <option value="">-- Select Opportunity Benchmark --</option>
                {publishedOpportunities.map((opp) => (
                  <option key={opp.id} value={opp.id}>
                    {opp.title} · {opp.companyName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active Requirement Notice */}
          {requirementSource && (
            <div className="flex items-center justify-between p-3.5 bg-indigo-50/60 rounded-xl border border-indigo-200 text-xs text-indigo-900">
              <div className="flex items-center space-x-2">
                <span className="font-semibold">Benchmarking against:</span>
                <span className="font-bold underline text-indigo-950">{requirementSource.title}</span>
              </div>
              {onNavigateToOpportunity && requirementSource.id && (
                <button
                  onClick={() => onNavigateToOpportunity(requirementSource.id!)}
                  className="font-medium text-indigo-700 hover:text-indigo-900 underline inline-flex items-center"
                >
                  <span>View Posting</span>
                  <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                </button>
              )}
            </div>
          )}

          {/* Empty / Notice State */}
          {(!requirementSource || recommendationData.recommendations.length === 0) && (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                {recommendationData.notice || 'No Skill Gaps Identified'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {requirementSource
                  ? 'All required skills for this benchmark meet or exceed required thresholds (classified as Strong).'
                  : 'Select an opportunity or career target to generate skill-gap-based learning recommendations.'}
              </p>
            </div>
          )}

          {/* Recommended Items Grid */}
          {recommendationData.recommendations.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {recommendationData.recommendations.map((item, idx) => {
                const progress = item.resource ? progressMap.get(item.resource.id) : undefined;
                const isCompleted = progress?.status === 'COMPLETED';
                const isInProgress = progress?.status === 'IN_PROGRESS';

                return (
                  <div
                    key={`${item.skill}-${idx}`}
                    id={`recommendation-card-${idx}`}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 hover:border-indigo-300 transition flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      {/* Skill & Severity Badge Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900">{item.skill}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                item.priority === 'HIGH'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {item.priority} Priority
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            {item.gapSeverity}: {item.gapPoints} points gap (Current: {item.studentScore} / Req: {item.requiredScore})
                          </p>
                        </div>

                        {isCompleted ? (
                          <span className="px-2 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>Evidence Logged</span>
                          </span>
                        ) : isInProgress ? (
                          <span className="px-2 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            In Progress
                          </span>
                        ) : null}
                      </div>

                      {/* Explanation */}
                      <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        {item.reason}
                      </p>

                      {/* Real Resource Section */}
                      {item.resource ? (
                        <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/30 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900">
                              Curated Resource
                            </span>
                            <span className="text-xs text-slate-500">
                              {item.resource.resourceType}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 leading-snug">
                            {item.resource.title}
                          </h4>
                          {item.resource.provider && (
                            <p className="text-xs text-slate-500">
                              {item.resource.provider}
                            </p>
                          )}
                          <div className="flex items-center gap-3 text-xs text-slate-500 pt-1">
                            {item.resource.difficulty && (
                              <span className="font-medium text-slate-700">{item.resource.difficulty}</span>
                            )}
                            {item.resource.estimatedHours && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                {item.resource.estimatedHours} hrs
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 text-center">
                          No learning resources are currently available for this skill.
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    {item.resource && (
                      <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                        <button
                          onClick={() => setSelectedResource(item.resource!)}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
                        >
                          View Details
                        </button>

                        <div className="flex items-center space-x-2">
                          {!isCompleted && !isInProgress && (
                            <button
                              id={`btn-rec-start-${idx}`}
                              onClick={() => handleStartResource(item.resource!.id)}
                              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-sm inline-flex items-center space-x-1"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>Start</span>
                            </button>
                          )}
                          {isInProgress && (
                            <button
                              id={`btn-rec-complete-${idx}`}
                              onClick={() => handleCompleteResource(item.resource!.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow-sm inline-flex items-center space-x-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark Done</span>
                            </button>
                          )}
                          <a
                            href={item.resource.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-indigo-600 hover:bg-slate-50 transition"
                            title="Open external resource"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. IN PROGRESS TAB */}
      {/* ========================================================================= */}
      {activeTab === 'in_progress' && (
        <div className="space-y-6">
          {inProgressResources.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-500 mx-auto flex items-center justify-center">
                <PlayCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">No Resources In Progress</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Explore recommended learning or browse the catalog to start developing targeted skills.
              </p>
              <button
                onClick={() => setActiveTab('all')}
                className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition shadow-sm"
              >
                Browse All Resources
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {inProgressResources.map(({ resource, progress }) => (
                <div
                  key={resource.id}
                  id={`card-in-progress-${resource.id}`}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {resource.skillName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        In Progress
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">{resource.title}</h3>
                    {resource.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">{resource.description}</p>
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                      <span>{resource.provider}</span>
                      {progress.startedAt && (
                        <span>Started {new Date(progress.startedAt).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
                    >
                      <span>Continue Learning</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      id={`btn-complete-inprogress-${resource.id}`}
                      onClick={() => handleCompleteResource(resource.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow-sm inline-flex items-center space-x-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Completed</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. COMPLETED TAB */}
      {/* ========================================================================= */}
      {activeTab === 'completed' && (
        <div className="space-y-6">
          {/* Academic Policy Reminder */}
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-amber-950">Self-Directed Learning Evidence Log</p>
              <p className="text-amber-800 leading-relaxed">
                Resources recorded below represent self-directed study activity. In alignment with academic integrity guidelines, resource completion is recorded as educational evidence and does not automatically alter your skill proficiency score or grant verified institutional status.
              </p>
            </div>
          </div>

          {completedResources.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-500 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">No Completed Resources Yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Once you finish a tutorial or curriculum module, mark it complete to log learning evidence.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {completedResources.map(({ resource, progress }) => (
                <div
                  key={resource.id}
                  id={`card-completed-${resource.id}`}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {resource.skillName}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>Evidence Logged</span>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{resource.title}</h3>
                  {resource.description && (
                    <p className="text-xs text-slate-600 line-clamp-2">{resource.description}</p>
                  )}

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>{resource.provider}</span>
                    {progress.completedAt && (
                      <span className="font-medium text-emerald-700">
                        Finished {new Date(progress.completedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. ALL RESOURCES CATALOG TAB */}
      {/* ========================================================================= */}
      {activeTab === 'all' && (
        <div className="space-y-6">
          {/* Filters & Search Toolbar */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  id="input-catalog-search"
                  type="text"
                  placeholder="Search resources by title, skill, or provider..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl text-xs border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 border"
                />
              </div>

              {/* Skill Filter */}
              <select
                id="select-catalog-skill"
                value={selectedSkillFilter}
                onChange={(e) => setSelectedSkillFilter(e.target.value)}
                className="text-xs rounded-xl border-slate-300 py-2 px-3 border bg-slate-50 font-medium text-slate-700"
              >
                <option value="ALL">All Skills</option>
                {availableSkills.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {/* Resource Type Filter */}
              <select
                id="select-catalog-type"
                value={selectedTypeFilter}
                onChange={(e) => setSelectedTypeFilter(e.target.value as any)}
                className="text-xs rounded-xl border-slate-300 py-2 px-3 border bg-slate-50 font-medium text-slate-700"
              >
                <option value="ALL">All Types</option>
                <option value="DOCUMENTATION">Documentation</option>
                <option value="TUTORIAL">Tutorial</option>
                <option value="COURSE">Course</option>
                <option value="BOOK">Book</option>
                <option value="VIDEO">Video</option>
                <option value="PROJECT">Project</option>
              </select>

              {/* Difficulty Filter */}
              <select
                id="select-catalog-difficulty"
                value={selectedDifficultyFilter}
                onChange={(e) => setSelectedDifficultyFilter(e.target.value)}
                className="text-xs rounded-xl border-slate-300 py-2 px-3 border bg-slate-50 font-medium text-slate-700"
              >
                <option value="ALL">All Difficulties</option>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>
          </div>

          {/* Catalog Grid */}
          {filteredCatalogResources.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">No resources match your filters</h3>
              <p className="text-xs text-slate-500">
                Try adjusting your search terms or filter selections.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCatalogResources.map((res) => {
                const progress = progressMap.get(res.id);
                const isCompleted = progress?.status === 'COMPLETED';
                const isInProgress = progress?.status === 'IN_PROGRESS';

                return (
                  <div
                    key={res.id}
                    id={`catalog-card-${res.id}`}
                    onClick={() => setSelectedResource(res)}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 hover:border-indigo-400 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {res.skillName}
                        </span>
                        {isCompleted ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Completed
                          </span>
                        ) : isInProgress ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            In Progress
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
                            {res.resourceType}
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                        {res.title}
                      </h4>
                      {res.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {res.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="truncate max-w-[140px]">{res.provider}</span>
                      {res.estimatedHours && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {res.estimatedHours}h
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Resource Detail Modal */}
      {selectedResource && (
        <ResourceDetailModal
          resource={selectedResource}
          progress={progressMap.get(selectedResource.id)}
          onClose={() => setSelectedResource(null)}
          onStart={(id) => handleStartResource(id)}
          onComplete={(id) => handleCompleteResource(id)}
        />
      )}
    </div>
  );
};

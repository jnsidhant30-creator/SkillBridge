import React, { useEffect, useState, useMemo } from 'react';
import {
 BookOpen,
 CheckCircle2,
 Clock,
 ExternalLink,
 Filter,
 PlayCircle,
 Search,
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
import { FirestoreDataService } from '../../lib/firestoreService';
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

  const [allActiveResources, setAllActiveResources] = useState<LearningResource[]>([]);
  const [publishedOpportunities, setPublishedOpportunities] = useState<Opportunity[]>(
    opportunities.filter((o) => o.status === 'PUBLISHED')
  );
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    opportunities.find((o) => o.status === 'PUBLISHED')?.id || ''
  );
  const [selectedResource, setSelectedResource] = useState<LearningResource | null>(null);
  const [progressList, setProgressList] = useState<LearningProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const loadLearningData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [resources, progress, remoteOpps] = await Promise.all([
        LearningService.fetchActiveLearningResources(),
        LearningService.fetchMyLearningProgress(student.uid),
        opportunities.length > 0
          ? Promise.resolve(opportunities.filter((o) => o.status === 'PUBLISHED'))
          : FirestoreDataService.getPublishedOpportunities(50),
      ]);
      setAllActiveResources(resources);
      setProgressList(progress);
      setPublishedOpportunities(remoteOpps);
      setSelectedSourceId((prev) => prev || remoteOpps[0]?.id || '');
      if (initialResourceId) {
        const matched = resources.find((r) => r.id === initialResourceId) || null;
        if (matched) setSelectedResource(matched);
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load learning catalog or progress.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (student?.uid) {
      loadLearningData();
    }
  }, [student?.uid]);

  const refreshProgress = async () => {
    const progress = await LearningService.fetchMyLearningProgress(student.uid);
    setProgressList(progress);
  };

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

  const recommendationData = useMemo(() => {
    if (!requirementSource) {
      return {
        recommendations: [],
        notice: 'Select an opportunity or career target to generate skill-gap-based learning recommendations.',
      };
    }
    return LearningService.computeRecommendedResources(
      student,
      requirementSource,
      publishedOpportunities,
      allActiveResources
    );
  }, [student, requirementSource, publishedOpportunities, allActiveResources]);

  const filteredCatalogResources = useMemo(() => {
    return allActiveResources.filter((r) => {
      if (selectedSkillFilter !== 'ALL' && r.skillName.trim().toLowerCase() !== selectedSkillFilter.trim().toLowerCase()) {
        return false;
      }
      if (selectedTypeFilter !== 'ALL' && r.resourceType !== selectedTypeFilter) {
        return false;
      }
      if (selectedDifficultyFilter !== 'ALL' && r.difficulty !== selectedDifficultyFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          r.title.toLowerCase().includes(q) ||
          r.skillName.toLowerCase().includes(q) ||
          (r.provider && r.provider.toLowerCase().includes(q)) ||
          (r.description && r.description.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [allActiveResources, selectedSkillFilter, selectedTypeFilter, selectedDifficultyFilter, searchQuery]);

  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    allActiveResources.forEach((r) => set.add(r.skillName));
    return Array.from(set).sort();
  }, [allActiveResources]);

  const progressMap = useMemo(() => {
    const map = new Map<string, LearningProgress>();
    progressList.forEach((p) => map.set(p.resourceId, p));
    return map;
  }, [progressList]);

  const resourceById = useMemo(
    () => new Map(allActiveResources.map((r) => [r.id, r])),
    [allActiveResources]
  );

  const inProgressResources = useMemo(() => {
    const list: { resource: LearningResource; progress: LearningProgress }[] = [];
    progressList
      .filter((p) => p.status === 'IN_PROGRESS')
      .forEach((p) => {
        const res = resourceById.get(p.resourceId);
        if (res && res.isActive) {
          list.push({ resource: res, progress: p });
        }
      });
    return list;
  }, [progressList, resourceById]);

  const completedResources = useMemo(() => {
    const list: { resource: LearningResource; progress: LearningProgress }[] = [];
    progressList
      .filter((p) => p.status === 'COMPLETED')
      .forEach((p) => {
        const res = resourceById.get(p.resourceId);
        if (res) {
          list.push({ resource: res, progress: p });
        }
      });
    return list;
  }, [progressList, resourceById]);

  const handleStartResource = async (resourceId: string) => {
    try {
      await LearningService.startLearningResourceAsync(student.uid, student.uid, resourceId);
      await refreshProgress();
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

  const handleCompleteResource = async (resourceId: string) => {
    try {
      const result = await LearningService.completeLearningResourceAsync(student.uid, student.uid, resourceId);
      await refreshProgress();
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
 <div id="learning-dashboard-container" className="w-full space-y-4">
 {loadError && (
   <div role="alert" className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
     <span>{loadError}</span>
     <button type="button" onClick={loadLearningData} className="px-2.5 py-1 bg-[#1457D9] text-white rounded font-semibold cursor-pointer">
       Retry
     </button>
   </div>
 )}
 {isLoading && (
   <div className="p-4 rounded-lg bg-white border border-[#DBE8F7] text-xs text-[#52627A]">
     Loading learning catalog and progress...
   </div>
 )}
 {/* Header Banner */}
 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-lg text-[#15243D] shadow-2xs border border-[#DBE8F7]">
 <div className="space-y-1.5">
 <div className="flex items-center space-x-2">
 <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7]">
 Learning Hub
 </span>
 </div>
 <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#15243D]">
 Learning &amp; Skill Development
 </h1>
 <p className="text-sm text-[#52627A] max-w-2xl leading-relaxed">
 Close skill gaps against active industry requirements using curated learning materials. Completions are recorded as study history.
 </p>
 </div>

 {/* Quick Counters */}
 <div className="flex items-center gap-3">
 <div className="bg-[#F8FBFE] px-4 py-3 rounded-lg border border-[#DBE8F7] text-center min-w-[95px]">
 <p className="text-2xl font-bold text-[#1457D9] tabular-nums">{inProgressResources.length}</p>
 <p className="text-[11px] font-semibold text-[#52627A]">In Progress</p>
 </div>
 <div className="bg-emerald-50 px-4 py-3 rounded-lg border border-emerald-200 text-center min-w-[95px]">
 <p className="text-2xl font-bold text-emerald-700 tabular-nums">{completedResources.length}</p>
 <p className="text-[11px] font-semibold text-emerald-800">Completed</p>
 </div>
 </div>
 </div>

 {/* Feedback Toast */}
 {feedbackMessage && (
 <div
 id="learning-feedback-toast"
 className="p-3.5 rounded-lg bg-emerald-50 text-emerald-900 text-sm font-medium border border-emerald-200 flex items-center justify-between"
 >
 <div className="flex items-center space-x-2.5">
 <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
 <span>{feedbackMessage}</span>
 </div>
 <button
 onClick={() => setFeedbackMessage(null)}
 className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold underline ml-4 cursor-pointer"
 >
 Dismiss
 </button>
 </div>
 )}

 {/* Tab Navigation */}
 <div className="border-b border-[#DBE8F7]">
 <nav className="flex space-x-8 overflow-x-auto text-sm font-semibold" aria-label="Tabs">
 <button
 id="tab-recommended-learning"
 onClick={() => setActiveTab('recommended')}
 className={`pb-3.5 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition-colors cursor-pointer ${
 activeTab === 'recommended'
 ? 'border-[#1457D9] text-[#1457D9]'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <BookOpen className="w-4 h-4" />
 <span>Recommended Learning</span>
 {recommendationData.recommendations.length > 0 && (
 <span className="ml-2 px-2 py-0.5 rounded-md text-xs bg-[#EFF6FF] text-[#1457D9] border border-[#BFDBFE]">
 {recommendationData.recommendations.length}
 </span>
 )}
 </button>

 <button
 id="tab-in-progress"
 onClick={() => setActiveTab('in_progress')}
 className={`pb-4 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition ${
 activeTab === 'in_progress'
 ? 'border-[#1457D9] text-[#1457D9]'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <PlayCircle className="w-4 h-4" />
 <span>In Progress</span>
 {inProgressResources.length > 0 && (
 <span className="ml-2 px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700">
 {inProgressResources.length}
 </span>
 )}
 </button>

 <button
 id="tab-completed"
 onClick={() => setActiveTab('completed')}
 className={`pb-4 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition ${
 activeTab === 'completed'
 ? 'border-[#1457D9] text-[#1457D9]'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <CheckCircle2 className="w-4 h-4" />
 <span>Completed</span>
 {completedResources.length > 0 && (
 <span className="ml-2 px-2 py-0.5 rounded text-xs bg-emerald-100 text-emerald-700">
 {completedResources.length}
 </span>
 )}
 </button>

 <button
 id="tab-all-resources"
 onClick={() => setActiveTab('all')}
 className={`pb-4 px-1 border-b-2 flex items-center space-x-2 whitespace-nowrap transition ${
 activeTab === 'all'
 ? 'border-[#1457D9] text-[#1457D9]'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <BookOpen className="w-4 h-4" />
 <span>All Resources</span>
 <span className="ml-2 px-2 py-0.5 rounded text-xs bg-slate-100 text-[#15243D]">
 {allActiveResources.length}
 </span>
 </button>
 </nav>
 </div>

 {/* ========================================================================= */}
 {/* 1. RECOMMENDED LEARNING TAB */}
 {/* ========================================================================= */}
 {activeTab === 'recommended' && (
 <div className="space-y-4">
 {/* Requirement Source Picker */}
 <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-[#DBE8F7] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
 <div className="space-y-1">
 <label htmlFor="requirement-source-select" className="text-xs font-bold text-[#15243D] flex items-center gap-1.5">
 <Target className="w-4 h-4 text-[#1457D9]" />
 <span>Requirement Benchmark Source</span>
 </label>
 <p className="text-xs text-[#52627A]">
 Skill gaps and prioritized recommendations are calculated against real required skills.
 </p>
 </div>

 <div className="min-w-[280px] sm:min-w-[340px]">
 <select
 id="requirement-source-select"
 value={selectedSourceId}
 onChange={(e) => setSelectedSourceId(e.target.value)}
 className="w-full text-sm font-semibold rounded-lg border-slate-300 text-[#15243D] bg-[#F8FBFE] focus:border-[#1457D9] focus:ring-[#1457D9] py-2.5 px-3 border shadow-sm"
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
 <div className="flex items-center justify-between p-3.5 bg-[#EAF4FF]/60 rounded-lg border border-[#DBE8F7] text-xs text-[#15243D]">
 <div className="flex items-center space-x-2">
 <span className="font-semibold">Benchmarking against:</span>
 <span className="font-bold underline text-[#15243D]">{requirementSource.title}</span>
 </div>
 {onNavigateToOpportunity && requirementSource.id && (
 <button
 onClick={() => onNavigateToOpportunity(requirementSource.id!)}
 className="font-medium text-[#1457D9] hover:text-[#1048B8] underline inline-flex items-center"
 >
 <span>View Posting</span>
 <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
 </button>
 )}
 </div>
 )}

 {/* Empty / Notice State */}
 {(!requirementSource || recommendationData.recommendations.length === 0) && (
 <div className="bg-white p-6 sm:p-8 rounded-lg border border-[#DBE8F7] text-center space-y-2.5">
 <div className="w-12 h-12 rounded-lg bg-slate-100 text-[#52627A] mx-auto flex items-center justify-center">
 <AlertCircle className="w-6 h-6" />
 </div>
 <h3 className="text-base font-bold text-[#15243D]">
 {recommendationData.notice || 'No Skill Gaps Identified'}
 </h3>
 <p className="text-xs text-[#52627A] max-w-md mx-auto">
 {requirementSource
 ? 'All required skills for this benchmark meet or exceed required thresholds (classified as Strong).'
 : 'Select an opportunity or career target to generate skill-gap-based learning recommendations.'}
 </p>
 </div>
 )}

 {/* Recommended Items Grid */}
 {recommendationData.recommendations.length > 0 && (
 <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
 {recommendationData.recommendations.map((item, idx) => {
 const progress = item.resource ? progressMap.get(item.resource.id) : undefined;
 const isCompleted = progress?.status === 'COMPLETED';
 const isInProgress = progress?.status === 'IN_PROGRESS';

 return (
 <div
 key={`${item.skill}-${idx}`}
 id={`recommendation-card-${idx}`}
 className="bg-white rounded-lg border border-[#DBE8F7] shadow-sm p-4 sm:p-4.5 space-y-3 hover:border-[#9DBFE8] transition flex flex-col justify-between"
 >
 <div className="space-y-3">
 {/* Skill & Severity Badge Header */}
 <div className="flex items-start justify-between gap-2">
 <div>
 <div className="flex items-center gap-2">
 <span className="text-base font-bold text-[#15243D]">{item.skill}</span>
 <span
 className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
 item.priority === 'HIGH'
 ? 'bg-rose-50 text-rose-700 border border-rose-200'
 : 'bg-amber-50 text-amber-700 border border-amber-200'
 }`}
 >
 {item.priority} Priority
 </span>
 </div>
 <p className="text-xs text-[#52627A] font-medium mt-0.5">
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
 <p className="text-xs text-[#52627A] bg-[#F8FBFE] p-2.5 rounded-lg border border-[#DBE8F7]">
 {item.reason}
 </p>

 {/* Real Resource Section */}
 {item.resource ? (
 <div className="p-3 rounded-lg border border-[#DBE8F7] bg-[#EAF4FF]/30 space-y-1.5">
 <div className="flex items-center justify-between">
 <span className="text-[11px] font-bold text-[#15243D]">
 Curated Resource
 </span>
 <span className="text-xs text-[#52627A]">
 {item.resource.resourceType}
 </span>
 </div>
 <h4 className="text-sm font-bold text-[#15243D] leading-snug">
 {item.resource.title}
 </h4>
 {item.resource.provider && (
 <p className="text-xs text-[#52627A]">
 {item.resource.provider}
 </p>
 )}
 <div className="flex items-center gap-3 text-xs text-[#52627A] pt-1">
 {item.resource.difficulty && (
 <span className="font-medium text-[#15243D]">{item.resource.difficulty}</span>
 )}
 {item.resource.estimatedHours && (
 <span className="flex items-center gap-1">
 <Clock className="w-3.5 h-3.5 text-[#52627A]" />
 {item.resource.estimatedHours} hrs
 </span>
 )}
 </div>
 </div>
 ) : (
 <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-[#F8FBFE] text-xs text-[#52627A] text-center">
 No learning resources are currently available for this skill.
 </div>
 )}
 </div>

 {/* Actions */}
 {item.resource && (
 <div className="pt-2 flex items-center justify-between border-t border-[#DBE8F7]">
 <button
 onClick={() => setSelectedResource(item.resource!)}
 className="text-xs font-semibold text-[#1457D9] hover:text-[#1457D9] transition"
 >
 View Details
 </button>

 <div className="flex items-center space-x-2">
 {!isCompleted && !isInProgress && (
 <button
 id={`btn-rec-start-${idx}`}
 onClick={() => handleStartResource(item.resource!.id)}
 className="px-3 py-1.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold transition-colors shadow-xs inline-flex items-center space-x-1 cursor-pointer"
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
 className="p-1.5 rounded-lg border border-[#DBE8F7] text-[#52627A] hover:text-[#1457D9] hover:bg-[#F8FBFE] transition"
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
 <div className="space-y-4">
 {inProgressResources.length === 0 ? (
 <div className="bg-white p-12 rounded-lg border border-[#DBE8F7] text-center space-y-3">
 <div className="w-12 h-12 rounded-lg bg-blue-50 text-blue-500 mx-auto flex items-center justify-center">
 <PlayCircle className="w-6 h-6" />
 </div>
 <h3 className="text-base font-bold text-[#15243D]">No Resources In Progress</h3>
 <p className="text-xs text-[#52627A] max-w-sm mx-auto">
 Explore recommended learning or browse the catalog to start developing targeted skills.
 </p>
 <button
 onClick={() => setActiveTab('all')}
 className="mt-2 px-4 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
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
 className="bg-white rounded-lg border border-[#DBE8F7] shadow-sm p-4 sm:p-4.5 space-y-3 flex flex-col justify-between"
 >
 <div className="space-y-3">
 <div className="flex items-center justify-between">
 <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
 {resource.skillName}
 </span>
 <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
 In Progress
 </span>
 </div>

 <h3 className="text-base font-bold text-[#15243D]">{resource.title}</h3>
 {resource.description && (
 <p className="text-xs text-[#52627A] line-clamp-2">{resource.description}</p>
 )}

 <div className="flex items-center justify-between text-xs text-[#52627A] pt-2 border-t border-[#DBE8F7]">
 <span>{resource.provider}</span>
 {progress.startedAt && (
 <span>Started {new Date(progress.startedAt).toLocaleDateString()}</span>
 )}
 </div>
 </div>

 <div className="pt-4 flex items-center justify-between border-t border-[#DBE8F7]">
 <a
 href={resource.url}
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#1457D9] hover:text-[#1457D9] transition"
 >
 <span>Continue Learning</span>
 <ExternalLink className="w-3.5 h-3.5" />
 </a>

 <button
 id={`btn-complete-inprogress-${resource.id}`}
 onClick={() => handleCompleteResource(resource.id)}
 className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition shadow-sm inline-flex items-center space-x-1"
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
 <div className="space-y-4">
 {/* Academic Policy Reminder */}
 <div className="p-4 rounded-lg bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start space-x-3">
 <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
 <div className="space-y-1">
 <p className="font-bold text-amber-950">Self-Directed Learning Evidence Log</p>
 <p className="text-amber-800 leading-relaxed">
 Resources recorded below represent self-directed study activity. In alignment with academic integrity guidelines, resource completion is recorded as educational evidence and does not automatically alter your skill proficiency score or grant verified institutional status.
 </p>
 </div>
 </div>

 {completedResources.length === 0 ? (
 <div className="bg-white p-12 rounded-lg border border-[#DBE8F7] text-center space-y-3">
 <div className="w-12 h-12 rounded-lg bg-emerald-50 text-emerald-500 mx-auto flex items-center justify-center">
 <CheckCircle2 className="w-6 h-6" />
 </div>
 <h3 className="text-base font-bold text-[#15243D]">No Completed Resources Yet</h3>
 <p className="text-xs text-[#52627A] max-w-sm mx-auto">
 Once you finish a tutorial or curriculum module, mark it complete to log learning evidence.
 </p>
 </div>
 ) : (
 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
 {completedResources.map(({ resource, progress }) => (
 <div
 key={resource.id}
 id={`card-completed-${resource.id}`}
 className="bg-white rounded-lg border border-[#DBE8F7] shadow-sm p-4 sm:p-4.5 space-y-3"
 >
 <div className="flex items-center justify-between">
 <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
 {resource.skillName}
 </span>
 <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
 <Check className="w-3.5 h-3.5" />
 <span>Evidence Logged</span>
 </span>
 </div>

 <h3 className="text-base font-bold text-[#15243D]">{resource.title}</h3>
 {resource.description && (
 <p className="text-xs text-[#52627A] line-clamp-2">{resource.description}</p>
 )}

 <div className="pt-3 border-t border-[#DBE8F7] flex items-center justify-between text-xs text-[#52627A]">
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
 <div className="space-y-4">
 {/* Filters & Search Toolbar */}
 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
 <div className="relative flex-1">
 <Search className="w-4 h-4 text-[#52627A] absolute left-3 top-3" />
 <input
 id="input-catalog-search"
 type="text"
 placeholder="Search resources by title, skill, or provider..."
 value={searchQuery}
 onChange={(e) => setSearchQuery(e.target.value)}
 className="w-full pl-9 pr-4 py-2 rounded-lg text-xs border-slate-300 focus:border-[#1457D9] focus:ring-[#1457D9] border"
 />
 </div>

 {/* Skill Filter */}
 <select
 id="select-catalog-skill"
 value={selectedSkillFilter}
 onChange={(e) => setSelectedSkillFilter(e.target.value)}
 className="text-xs rounded-lg border-slate-300 py-2 px-3 border bg-[#F8FBFE] font-medium text-[#15243D]"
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
 className="text-xs rounded-lg border-slate-300 py-2 px-3 border bg-[#F8FBFE] font-medium text-[#15243D]"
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
 className="text-xs rounded-lg border-slate-300 py-2 px-3 border bg-[#F8FBFE] font-medium text-[#15243D]"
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
 <div className="bg-white p-12 rounded-lg border border-[#DBE8F7] text-center space-y-2">
 <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
 <h3 className="text-sm font-bold text-[#15243D]">No resources match your filters</h3>
 <p className="text-xs text-[#52627A]">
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
 className="bg-white rounded-lg border border-[#DBE8F7] shadow-sm p-5 space-y-4 hover:border-[#75BFF0] hover:shadow-md transition cursor-pointer flex flex-col justify-between"
 >
 <div className="space-y-3">
 <div className="flex items-center justify-between">
 <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
 {res.skillName}
 </span>
 {isCompleted ? (
 <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
 Completed
 </span>
 ) : isInProgress ? (
 <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
 In Progress
 </span>
 ) : (
 <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-[#52627A]">
 {res.resourceType}
 </span>
 )}
 </div>

 <h4 className="text-sm font-bold text-[#15243D] line-clamp-2 leading-snug">
 {res.title}
 </h4>
 {res.description && (
 <p className="text-xs text-[#52627A] line-clamp-2 leading-relaxed">
 {res.description}
 </p>
 )}
 </div>

 <div className="pt-3 border-t border-[#DBE8F7] flex items-center justify-between text-xs text-[#52627A]">
 <span className="truncate max-w-[140px]">{res.provider}</span>
 {res.estimatedHours && (
 <span className="flex items-center gap-1">
 <Clock className="w-3.5 h-3.5 text-[#52627A]" />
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

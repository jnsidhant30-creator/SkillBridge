import React, { useEffect, useMemo, useState } from 'react';
import {
 AlertCircle,
 AlertTriangle,
 ArrowRight,
 Award,
 BookOpen,
 CheckCircle2,
 ChevronRight,
 Clock,
 ExternalLink,
 FileCheck2,
 HelpCircle,
 History,
 Layers,
 Lightbulb,
 RefreshCw,
 Search,
 Shield,
 ShieldAlert,
 ShieldCheck,
 Target,
 UserCheck,
} from 'lucide-react';
import { generateRecommendations } from '../../lib/recommendationEngine';
import { calculateSkillGaps } from '../../lib/skillGapEngine';
import {
 computeSkillOverviewMetrics,
 getEvidenceForSkill,
} from '../../lib/skillIntelligenceHelper';
import { AssessmentService } from '../../services/assessmentService';
import { AssessmentResult } from '../../types/assessment';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';

interface StudentSkillIntelligenceProps {
 student: Student;
 opportunities?: Opportunity[];
 onNavigateToAssessments?: (
 mode?: 'catalog' | 'instructions' | 'taking' | 'result' | 'history',
 assessmentId?: string
 ) => void;
 onNavigateToProfile?: () => void;
 onNavigateToAssessmentHistory?: () => void;
}

export const StudentSkillIntelligence: React.FC<StudentSkillIntelligenceProps> = ({
 student,
 opportunities = [],
 onNavigateToAssessments,
 onNavigateToProfile,
 onNavigateToAssessmentHistory,
}) => {
 // Requirement source selection: starts empty ("") so the dashboard adheres to Section 8:
 // "If no requirement source is currently available, show:
 // 'Skill gap analysis will appear when you select an opportunity or career target with defined skill requirements.'"
 const [selectedOppId, setSelectedOppId] = useState<string>('');
 const [assessmentResults, setAssessmentResults] = useState<AssessmentResult[]>([]);
 const [isLoadingResults, setIsLoadingResults] = useState<boolean>(true);
 const [loadError, setLoadError] = useState<string | null>(null);

 // Filter opportunities with valid, non-empty requiredSkills
 const benchmarkOpportunities = useMemo(() => {
 return (opportunities || []).filter(
 (opp) => Array.isArray(opp.requiredSkills) && opp.requiredSkills.length > 0
 );
 }, [opportunities]);

 // Load authoritative assessment results for the authenticated student
 const loadAssessmentResults = async () => {
 setIsLoadingResults(true);
 setLoadError(null);
 try {
 const results = await AssessmentService.getMyAssessmentResults();
 setAssessmentResults(results);
 } catch (err: any) {
 console.error('[StudentSkillIntelligence] Error fetching assessment results:', err);
 setLoadError(
 err.message || 'Failed to load assessment evidence. Please try again.'
 );
 } finally {
 setIsLoadingResults(false);
 }
 };

 useEffect(() => {
 loadAssessmentResults();
 }, [student.uid]);

 // Selected opportunity benchmark
 const selectedOpportunity = useMemo(() => {
 if (!selectedOppId) return null;
 return benchmarkOpportunities.find((o) => o.id === selectedOppId) || null;
 }, [selectedOppId, benchmarkOpportunities]);

 // Deterministic Skill Gap Analysis (only runs when a real requirement source exists)
 const gapResult = useMemo(() => {
 if (!selectedOpportunity || !selectedOpportunity.requiredSkills?.length) {
 return null;
 }
 return calculateSkillGaps(
 student.skills || [],
 selectedOpportunity.requiredSkills
 );
 }, [student.skills, selectedOpportunity]);

 // Deterministic Learning Recommendations (only runs when gaps are calculated)
 const recommendationResult = useMemo(() => {
 if (!gapResult) return null;
 return generateRecommendations(gapResult);
 }, [gapResult]);

 // Skill Overview Metrics calculated from actual data (no manufactured numbers)
 const metrics = useMemo(() => {
 return computeSkillOverviewMetrics(
 student.skills || [],
 assessmentResults,
 gapResult
 );
 }, [student.skills, assessmentResults, gapResult]);

 const handleNavigateHistory = () => {
 if (onNavigateToAssessmentHistory) {
 onNavigateToAssessmentHistory();
 } else if (onNavigateToAssessments) {
 onNavigateToAssessments('history');
 }
 };

 const handleViewResult = (result: AssessmentResult) => {
 if (onNavigateToAssessments) {
 onNavigateToAssessments('result', result.assessmentId);
 }
 };

 const handleTestSkill = () => {
 if (onNavigateToAssessments) {
 onNavigateToAssessments('catalog');
 }
 };

 return (
 <div className="space-y-4 pb-6">
 {/* Route & Breadcrumbs */}
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#52627A] border-b border-[#DBE8F7] pb-3">
 <div className="flex items-center space-x-2">
 <span>SkillBridge</span>
 <span>/</span>
 <span className="font-semibold text-[#1457D9]">
 Skill Intelligence
 </span>
 <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium border border-emerald-200">
 Authenticated Student
 </span>
 </div>

 <div className="flex items-center space-x-2">
 <button
 onClick={handleNavigateHistory}
 className="text-xs font-semibold text-[#1457D9] hover:text-[#1048B8] flex items-center space-x-1 cursor-pointer"
 >
 <History className="w-3.5 h-3.5" />
 <span>Assessment History</span>
 </button>
 </div>
 </div>

 {/* INTELLIGENCE FLOW BANNER */}
 <div className="bg-white rounded-lg p-5 text-[#15243D] shadow-2xs border border-[#DBE8F7]">
 <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
 <div className="space-y-1.5 max-w-3xl">
 <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] text-xs font-semibold">
 <ShieldCheck className="w-3.5 h-3.5 text-[#1457D9]" />
 <span>Skill Intelligence Overview</span>
 </div>
 <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#15243D]">
 Student Skill Intelligence
 </h1>
 <p className="text-xs sm:text-sm text-[#52627A] leading-relaxed">
 Connect your declared skills, assessment outcomes, competency gaps, and next learning steps in one view.
 </p>
 </div>

 <div className="flex items-center gap-3">
 <button
 onClick={handleTestSkill}
 className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold text-xs transition-colors shadow-xs cursor-pointer"
 >
 <FileCheck2 className="w-4 h-4" />
 <span>Take Assessment</span>
 </button>
 </div>
 </div>

 {/* 5-Step Progression Flow */}
 <div className="mt-4 pt-3 border-t border-[#DBE8F7] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-center">
 <div className="p-2.5 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]">
 <span className="text-[10px] text-[#52627A] font-semibold block">
 Step 1
 </span>
 <span className="text-xs font-semibold text-[#15243D] mt-0.5 block">
 MY SKILLS
 </span>
 </div>
 <div className="p-2.5 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]">
 <span className="text-[10px] text-[#52627A] font-semibold block">
 Step 2
 </span>
 <span className="text-xs font-semibold text-[#15243D] mt-0.5 block">
 ASSESSMENT EVIDENCE
 </span>
 </div>
 <div className="p-2.5 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]">
 <span className="text-[10px] text-[#52627A] font-semibold block">
 Step 3
 </span>
 <span className="text-xs font-semibold text-[#15243D] mt-0.5 block">
 SKILL GAP
 </span>
 </div>
 <div className="p-2.5 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]">
 <span className="text-[10px] text-[#52627A] font-semibold block">
 Step 4
 </span>
 <span className="text-xs font-semibold text-[#15243D] mt-0.5 block">
 LEARNING PATH
 </span>
 </div>
 <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 col-span-2 sm:col-span-1">
 <span className="text-[10px] text-emerald-700 font-semibold block">
 Step 5
 </span>
 <span className="text-xs font-semibold text-emerald-800 mt-0.5 block">
 ROLE READINESS
 </span>
 </div>
 </div>

 {/* Responsible Disclaimer */}
 <p className="text-[11px] text-[#52627A] mt-4 leading-normal">
 <span className="font-semibold text-[#15243D]">Notice:</span> SkillBridge
 skill intelligence provides deterministic competency tracking and objective gap
 analysis. Scores and gap diagnostics reflect assessed competencies and do not
 guarantee employment, placement, or interview selection.
 </p>
 </div>

 {/* SECTION A: SKILL OVERVIEW (Section 4) */}
 <section className="space-y-3" id="skill-overview-section">
 <div className="flex items-center justify-between">
 <div className="flex items-center space-x-2">
 <Layers className="w-5 h-5 text-[#1457D9]" />
 <h2 className="text-base font-bold text-[#15243D]">A. Skill Overview</h2>
 </div>
 <span className="text-xs text-[#52627A] font-medium">
 Computed strictly from authenticated student profile & assessment data
 </span>
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
 {/* 1. Total Skills */}
 <div className="bg-white rounded-lg p-3 sm:p-3.5 border border-[#DBE8F7] shadow-sm">
 <span className="text-xs font-semibold text-[#52627A] block">
 Total Skills
 </span>
 <p className="text-xl sm:text-2xl font-bold text-[#15243D] mt-1">
 {metrics.totalSkills}
 </p>
 <p className="text-[11px] text-[#52627A] mt-1">Self-declared in profile</p>
 </div>

 {/* 2. Assessed Skills */}
 <div className="bg-white rounded-lg p-3 sm:p-3.5 border border-[#DBE8F7] shadow-sm">
 <span className="text-xs font-semibold text-[#1457D9] block">
 Assessed Skills
 </span>
 <p className="text-xl sm:text-2xl font-bold text-[#15243D] mt-1">
 {metrics.assessedSkills}
 </p>
 <p className="text-[11px] text-[#52627A] mt-1">
 Backed by proctored tests
 </p>
 </div>

 {/* 3. Verified Skills */}
 <div className="bg-white rounded-lg p-3 sm:p-3.5 border border-[#DBE8F7] shadow-sm">
 <span className="text-xs font-semibold text-emerald-700 block">
 Verified Skills
 </span>
 <p className="text-xl sm:text-2xl font-bold text-emerald-900 mt-1">
 {metrics.verifiedSkills}
 </p>
 <p className="text-[11px] text-[#52627A] mt-1">
 {metrics.verifiedSkills > 0
 ? 'Institutionally validated'
 : '0 verified (Pending institution review)'}
 </p>
 </div>

 {/* 4. Skills Needing Improvement */}
 <div className="bg-white rounded-lg p-3 sm:p-3.5 border border-[#DBE8F7] shadow-sm">
 <span className="text-xs font-semibold text-amber-700 block">
 Needs Improvement
 </span>
 <p className="text-xl sm:text-2xl font-bold text-amber-900 mt-1">
 {metrics.skillsNeedingImprovement !== null
 ? metrics.skillsNeedingImprovement
 : '-'}
 </p>
 <p className="text-[11px] text-[#52627A] mt-1">
 {metrics.skillsNeedingImprovement !== null
 ? 'Gap: 1 - 15 points below'
 : 'Select benchmark below'}
 </p>
 </div>

 {/* 5. Major Skill Gaps */}
 <div className="bg-white rounded-lg p-3 sm:p-3.5 border border-[#DBE8F7] shadow-sm">
 <span className="text-xs font-semibold text-rose-700 block">
 Major Skill Gaps
 </span>
 <p className="text-xl sm:text-2xl font-bold text-rose-900 mt-1">
 {metrics.majorSkillGaps !== null ? metrics.majorSkillGaps : '-'}
 </p>
 <p className="text-[11px] text-[#52627A] mt-1">
 {metrics.majorSkillGaps !== null
 ? 'Gap: >15 points below'
 : 'Select benchmark below'}
 </p>
 </div>
 </div>
 </section>

 {/* SECTION B: MY SKILLS (Section 5) */}
 <section className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs overflow-hidden" id="my-skills-section">
 <div className="p-4 sm:p-5 border-b border-[#DBE8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
 <div>
 <div className="flex items-center space-x-2">
 <UserCheck className="w-5 h-5 text-[#1457D9]" />
 <h2 className="text-base font-bold text-[#15243D]">B. My Skills</h2>
 </div>
 <p className="text-xs text-[#52627A] mt-0.5">
 Self-declared profile skills coexisting with authoritative assessment
 evidence. Self-declared scores are never silently overwritten.
 </p>
 </div>

 <div className="flex items-center space-x-2">
 {onNavigateToProfile && (
 <button
 onClick={onNavigateToProfile}
 className="text-xs font-medium text-[#52627A] hover:text-[#15243D] px-3 py-1.5 rounded-lg border border-[#DBE8F7] hover:bg-[#F8FBFE] transition"
 >
 Edit Profile Skills
 </button>
 )}
 <button
 onClick={handleTestSkill}
 className="text-xs font-semibold text-[#1457D9] hover:text-[#1457D9] px-3 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#DCEBFF] transition"
 >
 Take Assessment
 </button>
 </div>
 </div>

 {/* Skills List / Table */}
 {!student.skills || student.skills.length === 0 ? (
 <div className="p-5 text-center">
 <HelpCircle className="w-8 h-8 text-[#52627A] mx-auto mb-2" />
 <p className="text-sm font-semibold text-[#15243D]">No skills on record yet</p>
 <p className="text-xs text-[#52627A] mt-1 max-w-md mx-auto">
 You have not self-declared any skills yet. Visit your profile to add skills
 and initiate skill intelligence tracking.
 </p>
 {onNavigateToProfile && (
 <button
 onClick={onNavigateToProfile}
 className="mt-4 px-4 py-2 rounded-lg bg-[#1457D9] text-white text-xs font-semibold hover:bg-[#1048B8] transition-colors cursor-pointer"
 >
 Go to Profile
 </button>
 )}
 </div>
 ) : (
 <div className="divide-y divide-slate-100">
 {(student.skills || []).map((skill) => {
 const evidence = getEvidenceForSkill(skill.name, assessmentResults);

 return (
 <div
 key={skill.name}
 className="p-3 sm:p-3.5 hover:bg-[#F8FBFE]/60 transition flex flex-col md:flex-row md:items-center justify-between gap-3"
 >
 {/* Left: Skill Identity & Status */}
 <div className="space-y-1.5 md:w-1/3">
 <div className="flex items-center space-x-2">
 <span className="font-bold text-sm text-[#15243D]">
 {skill.name}
 </span>
 {skill.category && (
 <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-[#52627A] border border-[#DBE8F7]">
 {skill.category}
 </span>
 )}
 </div>

 <div className="flex items-center space-x-2 text-xs">
 {skill.verified ? (
 <span className="inline-flex items-center space-x-1 text-emerald-700 font-semibold text-[11px] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
 <CheckCircle2 className="w-3 h-3" />
 <span>Verified</span>
 </span>
 ) : (
 <span className="inline-flex items-center space-x-1 text-[#52627A] font-medium text-[11px] bg-slate-100 px-2 py-0.5 rounded border border-[#DBE8F7]">
 <span>Not verified</span>
 </span>
 )}

 {evidence ? (
 <span className="inline-flex items-center space-x-1 text-[#1457D9] font-semibold text-[11px] bg-[#EAF4FF] px-2 py-0.5 rounded border border-[#DBE8F7]">
 <FileCheck2 className="w-3 h-3" />
 <span>Assessed</span>
 </span>
 ) : (
 <span className="text-[11px] text-[#52627A]">
 Unassessed
 </span>
 )}
 </div>
 </div>

 {/* Middle: Scores Comparison & Visual Indicator */}
 <div className="md:w-1/3 space-y-2">
 <div className="flex items-center justify-between text-xs">
 <span className="text-[#52627A]">
 Self-declared: <strong className="text-[#15243D]">{skill.score}/100</strong>
 </span>
 {evidence ? (
 <span className="text-[#1457D9] font-semibold">
 Assessment: <strong>{evidence.score}/100</strong>
 </span>
 ) : (
 <span className="text-[#52627A] text-[11px]">
 No assessment evidence
 </span>
 )}
 </div>

 {/* Progress Bar */}
 <div className="w-full bg-slate-100 h-2 rounded overflow-hidden relative">
 {/* Self-declared score */}
 <div
 className="bg-[#1457D9] h-full rounded transition-all duration-300"
 style={{ width: `${Math.min(skill.score, 100)}%` }}
 title={`Self-declared: ${skill.score}/100`}
 />
 {/* Assessment evidence overlay indicator if different */}
 {evidence && (
 <div
 className="absolute top-0 bottom-0 w-1 bg-amber-500 shadow"
 style={{
 left: `calc(${Math.min(evidence.score, 100)}% - 2px)`,
 }}
 title={`Assessment Score: ${evidence.score}/100`}
 />
 )}
 </div>
 </div>

 {/* Right: Evidence Details & Action */}
 <div className="md:w-1/3 flex items-center justify-between md:justify-end gap-3 text-xs">
 {evidence ? (
 <div className="text-right">
 <p className="text-[11px] font-medium text-[#15243D] truncate max-w-[200px]">
 {evidence.assessmentTitle}
 </p>
 <p className="text-[10px] text-[#52627A]">
 Attempt #{evidence.attemptNumber} ·{' '}
 {new Date(evidence.date).toLocaleDateString()}
 </p>
 </div>
 ) : (
 <span className="text-[11px] text-[#52627A] italic">
 Not yet assessed
 </span>
 )}

 <button
 onClick={handleTestSkill}
 className="px-3 py-1.5 rounded-lg border border-[#DBE8F7] text-[#1457D9] hover:bg-[#EAF4FF] font-semibold text-xs transition whitespace-nowrap"
 >
 {evidence ? 'Retake Test' : 'Test Skill'}
 </button>
 </div>
 </div>
 );
 })}
 </div>
 )}
 </section>

 {/* SECTION C: ASSESSMENT EVIDENCE (Section 6) */}
 <section className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs overflow-hidden" id="assessment-evidence-section">
 <div className="p-4 sm:p-5 border-b border-[#DBE8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
 <div>
 <div className="flex items-center space-x-2">
 <Award className="w-5 h-5 text-[#1457D9]" />
 <h2 className="text-base font-bold text-[#15243D]">
 C. Assessment Evidence
 </h2>
 </div>
 <p className="text-xs text-[#52627A] mt-0.5">
 Standardized proctored results with authoritative scoring. Answer keys are
 securely protected.
 </p>
 </div>

 <div className="flex items-center space-x-2">
 <button
 onClick={loadAssessmentResults}
 disabled={isLoadingResults}
 className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition disabled:opacity-50"
 title="Refresh assessment results"
 >
 <RefreshCw
 className={`w-4 h-4 ${isLoadingResults ? 'animate-spin' : ''}`}
 />
 </button>
 <button
 onClick={handleNavigateHistory}
 className="text-xs font-semibold text-[#1457D9] hover:text-[#1457D9] flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#EAF4FF] hover:bg-[#DCEBFF] transition"
 >
 <History className="w-3.5 h-3.5" />
 <span>View Full History</span>
 </button>
 </div>
 </div>

 {/* Loading state */}
 {isLoadingResults && (
 <div className="p-5 text-center space-y-2">
 <RefreshCw className="w-6 h-6 text-[#1457D9] animate-spin mx-auto" />
 <p className="text-xs text-[#52627A]">Loading authoritative assessment evidence...</p>
 </div>
 )}

 {/* Error state */}
 {!isLoadingResults && loadError && (
 <div className="p-6 text-center space-y-3">
 <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" />
 <p className="text-xs text-rose-700">{loadError}</p>
 <button
 onClick={loadAssessmentResults}
 className="px-3 py-1.5 rounded-lg bg-[#1457D9] text-white text-xs font-semibold hover:bg-[#1048B8] transition-colors cursor-pointer"
 >
 Retry
 </button>
 </div>
 )}

 {/* Empty state */}
 {!isLoadingResults && !loadError && assessmentResults.length === 0 && (
 <div className="p-8 text-center">
 <BookOpen className="w-8 h-8 text-[#52627A] mx-auto mb-2" />
 <p className="text-sm font-semibold text-[#15243D]">
 No assessment evidence on record yet
 </p>
 <p className="text-xs text-[#52627A] mt-1 max-w-md mx-auto">
 Take an assessment from the catalog to validate your skills with authoritative
 evidence that appears on your profile and dashboard.
 </p>
 <button
 onClick={handleTestSkill}
 className="mt-4 px-4 py-2 rounded-lg bg-[#1457D9] text-white text-xs font-semibold hover:bg-[#1048B8] transition-colors cursor-pointer"
 >
 Browse Assessment Catalog
 </button>
 </div>
 )}

 {/* Results List */}
 {!isLoadingResults && !loadError && assessmentResults.length > 0 && (
 <div className="divide-y divide-slate-100">
 {assessmentResults.map((result) => (
 <div
 key={result.id}
 className="p-4 sm:p-5 hover:bg-[#F8FBFE]/60 transition flex flex-col md:flex-row md:items-center justify-between gap-4"
 >
 <div className="space-y-1.5 md:w-1/2">
 <div className="flex items-center space-x-2">
 <span className="font-bold text-sm text-[#15243D]">
 {result.assessmentTitle || 'Skill Assessment'}
 </span>
 <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-[#52627A] border border-[#DBE8F7]">
 Attempt #{result.attemptNumber || 1}
 </span>
 </div>

 <div className="flex items-center space-x-3 text-xs text-[#52627A]">
 <span className="flex items-center space-x-1">
 <Clock className="w-3.5 h-3.5 text-[#52627A]" />
 <span>{new Date(result.submittedAt).toLocaleDateString()}</span>
 </span>
 <span>·</span>
 <span>
 {result.attemptedQuestions}/{result.totalQuestions} questions
 </span>
 </div>

 {/* Skills Assessed Chips */}
 {result.skillScores && result.skillScores.length > 0 && (
 <div className="flex flex-wrap gap-1.5 pt-1">
 {result.skillScores.map((s) => (
 <span
 key={s.skillName}
 className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-[#15243D] border border-[#DBE8F7]"
 >
 {s.skillName}:{' '}
 <strong className="text-[#15243D]">{s.score}%</strong>
 </span>
 ))}
 </div>
 )}
 </div>

 <div className="flex items-center justify-between md:justify-end gap-4">
 <div className="text-right">
 <span className="text-xs text-[#52627A] block">Overall Score</span>
 <span
 className={`text-xl font-extrabold ${
 result.overallScore >= 75
 ? 'text-emerald-700'
 : result.overallScore >= 60
 ? 'text-[#1457D9]'
 : 'text-amber-700'
 }`}
 >
 {result.overallScore} / 100
 </span>
 </div>

 <button
 onClick={() => handleViewResult(result)}
 className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-[#15243D] text-xs font-semibold flex items-center space-x-1 transition"
 >
 <span>View Result</span>
 <ChevronRight className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>
 ))}
 </div>
 )}
 </section>

 {/* SECTION D: SKILL GAP ANALYSIS (Section 7, 8, 9) */}
 <section className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs overflow-hidden" id="skill-gap-section">
 <div className="p-4 sm:p-5 border-b border-[#DBE8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div>
 <div className="flex items-center space-x-2">
 <Target className="w-5 h-5 text-[#1457D9]" />
 <h2 className="text-base font-bold text-[#15243D]">
 D. Skill Gap Analysis
 </h2>
 </div>
 <p className="text-xs text-[#52627A] mt-0.5">
 Deterministic skill comparison evaluated against a real industry requirement
 benchmark.
 </p>
 </div>

 {/* Requirement Source Selector (Section 8) */}
 <div className="flex items-center space-x-2">
 <label
 htmlFor="benchmark-select"
 className="text-xs font-semibold text-[#52627A] whitespace-nowrap"
 >
 Benchmark Requirement Source:
 </label>
 <select
 id="benchmark-select"
 value={selectedOppId}
 onChange={(e) => setSelectedOppId(e.target.value)}
 className="text-xs font-medium bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg px-3 py-1.5 text-[#15243D] focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9] focus:outline-none max-w-[240px]"
 >
 <option value="">-- Select a Requirement Benchmark --</option>
 {benchmarkOpportunities.map((opp) => (
 <option key={opp.id} value={opp.id}>
 {opp.title} ({opp.companyName})
 </option>
 ))}
 </select>
 </div>
 </div>

 {/* Empty State when no requirement source is selected (Section 8 MANDATORY) */}
 {!selectedOpportunity ? (
 <div className="p-6 text-center bg-[#F8FBFE]/50">
 <Target className="w-10 h-10 text-slate-300 mx-auto mb-3" />
 <h3 className="text-sm font-semibold text-[#15243D]">
 No Requirement Source Selected
 </h3>
 <p className="text-xs text-[#52627A] mt-2 max-w-lg mx-auto leading-relaxed">
 Skill gap analysis will appear when you select an opportunity or career target
 with defined skill requirements.
 </p>
 {benchmarkOpportunities.length > 0 ? (
 <div className="mt-4">
 <button
 onClick={() => setSelectedOppId(benchmarkOpportunities[0]?.id || '')}
 className="px-4 py-2 rounded-lg bg-[#1457D9] text-white text-xs font-semibold hover:bg-[#1048B8] transition-colors shadow-xs cursor-pointer"
 >
 Benchmark Against {benchmarkOpportunities[0]?.title}
 </button>
 </div>
 ) : (
 <p className="text-[11px] text-[#52627A] mt-3">
 (No published opportunity requirements currently available.)
 </p>
 )}
 </div>
 ) : (
 /* Deterministic Gap Breakdown Table (Section 7 & 9) */
 <div>
 {/* Opportunity benchmark info */}
 <div className="px-5 py-3 bg-[#F8FBFE] border-b border-[#DBE8F7] flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#52627A] gap-2">
 <div>
 <span>Benchmark: </span>
 <strong className="text-[#15243D]">{selectedOpportunity.title}</strong>
 <span> · {selectedOpportunity.companyName}</span>
 <span> ({selectedOpportunity.requiredSkills.length} required skills)</span>
 </div>
 <button
 onClick={() => setSelectedOppId('')}
 className="text-[#1457D9] hover:text-[#1457D9] font-semibold text-xs"
 >
 Clear Benchmark Selection
 </button>
 </div>

 {/* Gap Table */}
 <div className="overflow-x-auto">
 <table className="w-full text-left text-xs">
 <thead className="bg-[#F8FBFE] text-[#52627A] font-semibold border-b border-[#DBE8F7]">
 <tr>
 <th className="py-2.5 px-3.5">Required Skill</th>
 <th className="py-3 px-4 text-center">Student Score</th>
 <th className="py-3 px-4 text-center">Required Score</th>
 <th className="py-3 px-4 text-center">Deterministic Gap</th>
 <th className="py-2.5 px-3.5">Status</th>
 <th className="py-2.5 px-3.5">Fulfillment Visual</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {gapResult?.skills.map((detail) => (
 <tr
 key={detail.skillName}
 className="hover:bg-[#F8FBFE]/60 transition"
 >
 <td className="py-2.5 px-3.5 font-semibold text-[#15243D]">
 {detail.skillName}
 {detail.studentScore === 0 && (
 <span className="ml-2 text-[10px] text-rose-600 font-medium">
 (Missing skill)
 </span>
 )}
 </td>
 <td className="py-2.5 px-3.5 text-center font-bold text-[#15243D]">
 {detail.studentScore}
 </td>
 <td className="py-2.5 px-3.5 text-center text-[#52627A] font-medium">
 {detail.requiredScore}
 </td>
 <td className="py-2.5 px-3.5 text-center">
 <span
 className={`inline-block px-2.5 py-0.5 rounded font-bold ${
 detail.gap === 0
 ? 'bg-emerald-100 text-emerald-800'
 : detail.gap <= 15
 ? 'bg-amber-100 text-amber-800'
 : 'bg-rose-100 text-rose-800'
 }`}
 >
 {detail.gap > 0 ? `-${detail.gap} pts` : '0 pts (Met)'}
 </span>
 </td>
 <td className="py-2.5 px-3.5">
 <span
 className={`px-2.5 py-0.5 rounded text-[11px] font-semibold ${
 detail.classification === 'Strong'
 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
 : detail.classification === 'Needs Improvement'
 ? 'bg-amber-50 text-amber-700 border border-amber-200'
 : 'bg-rose-50 text-rose-700 border border-rose-200'
 }`}
 >
 {detail.classification}
 </span>
 </td>
 <td className="py-2.5 px-3.5 w-44">
 <div className="w-full bg-slate-200 h-2 rounded overflow-hidden">
 <div
 className={`h-full rounded ${
 detail.classification === 'Strong'
 ? 'bg-emerald-500'
 : detail.classification === 'Needs Improvement'
 ? 'bg-amber-500'
 : 'bg-rose-500'
 }`}
 style={{
 width: `${Math.min(
 (detail.studentScore / (detail.requiredScore || 1)) * 100,
 100
 )}%`,
 }}
 />
 </div>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 </div>
 )}
 </section>

 {/* SECTION E: LEARNING RECOMMENDATIONS (Section 10) */}
 <section className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-5 space-y-4" id="learning-recommendations-section">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <div className="flex items-center space-x-2">
 <Lightbulb className="w-5 h-5 text-amber-500" />
 <h2 className="text-base font-bold text-[#15243D]">
 E. Learning Recommendations
 </h2>
 </div>
 <span className="text-xs text-[#52627A] font-medium">
 Learning priorities sorted by severity and gap size
 </span>
 </div>

 {/* When no benchmark selected */}
 {!selectedOpportunity ? (
 <div className="p-4 text-center bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
 <Lightbulb className="w-8 h-8 text-slate-300 mx-auto mb-2" />
 <p className="text-xs text-[#52627A]">
 Learning recommendations are derived from benchmark skill gaps. Select an
 opportunity benchmark in Section D to generate learning priorities.
 </p>
 </div>
 ) : recommendationResult && recommendationResult.recommendations.length === 0 ? (
 /* When all requirements are met */
 <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center space-x-2">
 <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
 <span>
 All required competencies for this benchmark are met or exceeded (gap = 0).
 No gap actions required.
 </span>
 </div>
 ) : (
 /* Recommendations Cards (Strictly formatted per Section 10) */
 <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
 {recommendationResult?.recommendations.map((rec, idx) => (
 <div
 key={rec.skillName}
 className="p-3 sm:p-3.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE]/50 flex flex-col justify-between space-y-2.5"
 >
 <div>
 <div className="flex items-center justify-between gap-2 mb-1.5">
 <span className="font-bold text-xs text-[#15243D]">
 {idx + 1}. {rec.skillName}
 </span>
 <span
 className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
 rec.priority === 'HIGH'
 ? 'bg-rose-100 text-rose-800 border border-rose-200'
 : 'bg-amber-100 text-amber-800 border border-amber-200'
 }`}
 >
 {rec.priority} Priority
 </span>
 </div>

 <p className="text-xs text-[#52627A] leading-normal">{rec.reason}</p>

 {/* Mandated Section 10 notice: Do not invent fake courses */}
 <div className="mt-2.5 p-2 rounded bg-white border border-[#DBE8F7] text-[11px] text-[#52627A] flex items-center space-x-1.5">
 <BookOpen className="w-3.5 h-3.5 text-[#52627A] shrink-0" />
 <span>No verified learning resources are available for this skill yet.</span>
 </div>
 </div>

 <div className="pt-2.5 border-t border-[#DBE8F7] flex items-center justify-between text-[11px]">
 <span className="text-[#52627A]">
 Current: <strong className="text-[#15243D]">{rec.studentScore}</strong> · Required:{' '}
 <strong className="text-[#15243D]">{rec.requiredScore}</strong> (Gap:{' '}
 <strong className="text-rose-600">-{rec.gap} pts</strong>)
 </span>

 <button
 onClick={handleTestSkill}
 className="font-semibold text-[#1457D9] hover:text-[#1457D9] flex items-center space-x-1"
 >
 <span>Test Skill</span>
 <ArrowRight className="w-3 h-3" />
 </button>
 </div>
 </div>
 ))}
 </div>
 )}
 </section>
 </div>
 );
};

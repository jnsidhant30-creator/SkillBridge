import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  Filter,
  GraduationCap,
  Info,
  Layers,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { Opportunity, normalizeOpportunity } from '../../types/opportunity';
import { Student } from '../../types/user';
import { Application } from '../../types/application';
import { OpportunityMatchResult } from '../../types/matching';
import { MatchingService } from '../../services/matchingService';
import { ApplicationService } from '../../services/applicationService';
import { calculateMatchScore } from '../../lib/matchingEngine';
import { calculateSkillGaps } from '../../lib/skillGapEngine';

interface StudentOpportunitiesViewProps {
  student: Student;
  opportunities: Opportunity[];
  applications: Application[];
  onApplicationSubmitted: () => void;
  initialOpportunityId?: string;
  onNavigateToCatalog?: () => void;
}

export const StudentOpportunitiesView: React.FC<StudentOpportunitiesViewProps> = ({
  student,
  opportunities,
  applications,
  onApplicationSubmitted,
  initialOpportunityId,
  onNavigateToCatalog,
}) => {
  const [selectedOppId, setSelectedOppId] = useState<string | null>(
    initialOpportunityId || null
  );

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'ALL' | 'INTERNSHIP' | 'JOB'>('ALL');
  const [selectedLocation, setSelectedLocation] = useState('ALL');
  const [selectedSkill, setSelectedSkill] = useState('ALL');
  const [scoreRange, setScoreRange] = useState<'ALL' | '80_PLUS' | '60_79' | 'UNDER_60'>('ALL');
  const [sortBy, setSortBy] = useState<'MATCH_SCORE' | 'DEADLINE' | 'NEWEST'>('MATCH_SCORE');
  const [expandedBreakdownId, setExpandedBreakdownId] = useState<string | null>(null);

  // Application submission state
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccessOppId, setApplySuccessOppId] = useState<string | null>(null);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [coverLetterText, setCoverLetterText] = useState('');
  const [resumeOption, setResumeOption] = useState<'PROFILE' | 'CUSTOM'>('PROFILE');
  const [customResumeName, setCustomResumeName] = useState<string | null>(null);
  const [customResumeUrl, setCustomResumeUrl] = useState<string | null>(null);
  const [modalApplyError, setModalApplyError] = useState<string | null>(null);

  // Match Intelligence State for the active detail view
  const [matchResult, setMatchResult] = useState<OpportunityMatchResult | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);

  // ----------------------------------------------------
  // STEP 1C MANDATE: Restrict students to PUBLISHED only
  // Discard DRAFT, ARCHIVED, CLOSED, or inactive items
  // ----------------------------------------------------
  const publishedOpportunities = useMemo(() => {
    return (opportunities || [])
      .map(normalizeOpportunity)
      .filter((opp) => opp.status === 'PUBLISHED');
  }, [opportunities]);

  // Sync initialOpportunityId changes from parent / URL
  useEffect(() => {
    if (initialOpportunityId) {
      setSelectedOppId(initialOpportunityId);
    }
  }, [initialOpportunityId]);

  // Handle URL history state synchronization
  const handleSelectOpportunity = (oppId: string) => {
    setSelectedOppId(oppId);
    setApplyError(null);
    if (typeof window !== 'undefined' && window.history) {
      window.history.pushState(null, '', `/student/opportunities/${oppId}`);
    }
  };

  const handleBackToCatalog = () => {
    setSelectedOppId(null);
    setApplyError(null);
    if (typeof window !== 'undefined' && window.history) {
      window.history.pushState(null, '', '/student/opportunities');
    }
    if (onNavigateToCatalog) {
      onNavigateToCatalog();
    }
  };

  // Check if requested opportunity exists in published catalog
  const rawOpp = (opportunities || []).find((o) => o.id === selectedOppId);
  const selectedOpp = publishedOpportunities.find((o) => o.id === selectedOppId) || null;
  const isForbiddenUnpublished = !!rawOpp && rawOpp.status !== 'PUBLISHED';

  // Whenever selectedOpp changes, authoritatively fetch match result using MatchingService
  useEffect(() => {
    if (!selectedOpp) {
      setMatchResult(null);
      setMatchError(null);
      setMatchLoading(false);
      return;
    }

    let isMounted = true;
    const fetchAuthoritativeMatch = async () => {
      setMatchLoading(true);
      setMatchError(null);
      setMatchResult(null); // Clear previous result to prevent score flashing

      try {
        const result = await MatchingService.calculateOpportunityMatch(selectedOpp.id);
        if (isMounted) {
          setMatchResult(result);
        }
      } catch (err: any) {
        console.error('[StudentOpportunitiesView] Error calculating match:', err);
        if (isMounted) {
          setMatchError(
            err.message || 'Unable to calculate match score. Please try again.'
          );
        }
      } finally {
        if (isMounted) {
          setMatchLoading(false);
        }
      }
    };

    fetchAuthoritativeMatch();

    return () => {
      isMounted = false;
    };
  }, [selectedOpp?.id, student.uid]);

  // Authoritative Application submission
  const handleApply = async (
    opp: Opportunity,
    options?: { coverLetter?: string; resumeUrl?: string }
  ) => {
    setIsApplying(true);
    setApplyError(null);
    setModalApplyError(null);
    try {
      await ApplicationService.applyForOpportunityAuthoritative(student, opp, options);
      setApplySuccessOppId(opp.id);
      setShowApplyModal(false);
      setCoverLetterText('');
      setCustomResumeName(null);
      setCustomResumeUrl(null);
      onApplicationSubmitted();
    } catch (err: any) {
      console.error('[StudentOpportunitiesView] Application submission error:', err);
      const errMsg = err.message || 'Unable to submit application.';
      setApplyError(errMsg);
      setModalApplyError(errMsg);
    } finally {
      setIsApplying(false);
    }
  };

  // ----------------------------------------------------
  // EXTRACT FILTER DROPDOWN OPTIONS
  // ----------------------------------------------------
  const uniqueLocations = useMemo(() => {
    const locSet = new Set<string>();
    publishedOpportunities.forEach((o) => {
      if (o.location) locSet.add(o.location);
    });
    return Array.from(locSet).sort();
  }, [publishedOpportunities]);

  const uniqueSkills = useMemo(() => {
    const skillSet = new Set<string>();
    publishedOpportunities.forEach((o) => {
      o.requiredSkills.forEach((s) => {
        if (s.name) skillSet.add(s.name);
      });
    });
    return Array.from(skillSet).sort();
  }, [publishedOpportunities]);

  // Pre-calculate deterministic matches for list view cards
  const opportunitiesWithMatch = useMemo(() => {
    return publishedOpportunities.map((opp) => {
      const existingApp = applications.find(
        (a) => a.opportunityId === opp.id && a.studentId === student.uid
      );
      // Run deterministic matching formula (50/15/15/10/5/5 locked)
      const match = calculateMatchScore(student, opp);

      return {
        opp,
        isApplied: !!existingApp || applySuccessOppId === opp.id,
        application: existingApp,
        match,
      };
    });
  }, [publishedOpportunities, applications, student, applySuccessOppId]);

  // Filter based on user controls
  const filtered = useMemo(() => {
    return opportunitiesWithMatch
      .filter(({ opp, match }) => {
        // Type filter
        if (selectedType !== 'ALL' && opp.type !== selectedType) return false;

        // Location filter
        if (selectedLocation !== 'ALL' && opp.location !== selectedLocation) return false;

        // Skill filter
        if (
          selectedSkill !== 'ALL' &&
          !opp.requiredSkills.some(
            (s) => s.name.toLowerCase() === selectedSkill.toLowerCase()
          )
        ) {
          return false;
        }

        // Score Range filter
        if (scoreRange === '80_PLUS' && match.overallScore < 80) return false;
        if (scoreRange === '60_79' && (match.overallScore < 60 || match.overallScore >= 80))
          return false;
        if (scoreRange === 'UNDER_60' && match.overallScore >= 60) return false;

        // Search Query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = opp.title.toLowerCase().includes(q);
          const matchCompany = opp.companyName.toLowerCase().includes(q);
          const matchLocation = opp.location.toLowerCase().includes(q);
          const matchSkill = opp.requiredSkills.some((s) =>
            s.name.toLowerCase().includes(q)
          );
          if (!matchTitle && !matchCompany && !matchLocation && !matchSkill) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'MATCH_SCORE') {
          return b.match.overallScore - a.match.overallScore;
        }
        if (sortBy === 'DEADLINE') {
          const deadlineA = a.opp.applicationDeadline || a.opp.deadline || '9999-12-31';
          const deadlineB = b.opp.applicationDeadline || b.opp.deadline || '9999-12-31';
          return deadlineA.localeCompare(deadlineB);
        }
        if (sortBy === 'NEWEST') {
          const dateA = a.opp.createdAt || '';
          const dateB = b.opp.createdAt || '';
          return dateB.localeCompare(dateA);
        }
        return 0;
      });
  }, [
    opportunitiesWithMatch,
    selectedType,
    selectedLocation,
    selectedSkill,
    scoreRange,
    searchQuery,
    sortBy,
  ]);

  // ----------------------------------------------------
  // UNPUBLISHED / FORBIDDEN OPPORTUNITY HANDLER
  // ----------------------------------------------------
  if (selectedOppId && !selectedOpp) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Opportunity Unavailable
          </h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            {isForbiddenUnpublished
              ? `This opportunity is in "${rawOpp?.status}" status. In compliance with SkillBridge access rules, students are strictly permitted to view only PUBLISHED opportunities.`
              : 'The requested opportunity could not be found or has been closed/archived.'}
          </p>
          <div className="pt-2">
            <button
              id="back-to-catalog-unavailable-btn"
              onClick={handleBackToCatalog}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Published Opportunities</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // DETAIL VIEW: /student/opportunities/:opportunityId
  // ----------------------------------------------------
  if (selectedOpp) {
    const existingApp =
      applications.find(
        (a) => a.opportunityId === selectedOpp.id && a.studentId === student.uid
      ) ||
      (applySuccessOppId === selectedOpp.id
        ? ApplicationService.getStudentApplication(student.uid, selectedOpp.id)
        : undefined);
    const isApplied = !!existingApp;

    // Server/client deadline comparison
    const deadlineStr = selectedOpp.applicationDeadline || selectedOpp.deadline;
    let isDeadlinePassed = false;
    if (deadlineStr) {
      const deadlineTime =
        deadlineStr.length === 10
          ? new Date(`${deadlineStr}T23:59:59.999Z`).getTime()
          : new Date(deadlineStr).getTime();
      if (!isNaN(deadlineTime) && deadlineTime < Date.now()) {
        isDeadlinePassed = true;
      }
    }

    // Opportunity-specific gaps calculated strictly with skillGapEngine
    const skillGaps = calculateSkillGaps(
      student.skills || [],
      (selectedOpp.requiredSkills || []).map((s) => ({ name: s.name, score: s.score }))
    );

    return (
      <div className="space-y-6 max-w-5xl mx-auto pb-12">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <button
            id="back-to-opportunities-btn"
            onClick={handleBackToCatalog}
            className="inline-flex items-center space-x-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Opportunities Catalog</span>
          </button>
          <span className="text-[11px] font-mono text-slate-400">
            /student/opportunities/{selectedOpp.id}
          </span>
        </div>

        {/* Error notification banner if application fails */}
        {applyError && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start justify-between">
            <span>{applyError}</span>
            <button
              onClick={() => setApplyError(null)}
              className="text-rose-500 hover:text-rose-700 ml-2"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Opportunity Header Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start space-x-4">
              {selectedOpp.companyLogo ? (
                <img
                  src={selectedOpp.companyLogo}
                  alt={selectedOpp.companyName}
                  className="w-14 h-14 rounded-xl object-cover border border-slate-100 shadow-sm shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-lg shrink-0">
                  {selectedOpp.companyName.charAt(0)}
                </div>
              )}
              <div className="space-y-1">
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <h1 className="text-xl font-bold text-slate-900">
                    {selectedOpp.title}
                  </h1>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      selectedOpp.type === 'INTERNSHIP'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-purple-100 text-purple-800'
                    }`}
                  >
                    {selectedOpp.type}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                    {selectedOpp.status}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-600">
                  {selectedOpp.companyName}
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                  <span className="inline-flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {selectedOpp.location} ({selectedOpp.workplaceType || 'HYBRID'})
                    </span>
                  </span>
                  {selectedOpp.stipend && (
                    <span className="inline-flex items-center space-x-1 font-semibold text-slate-700">
                      <span>{selectedOpp.stipend}</span>
                    </span>
                  )}
                  {selectedOpp.duration && (
                    <span className="inline-flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{selectedOpp.duration}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Application Action Button */}
            <div className="shrink-0 flex items-center sm:flex-col sm:items-end gap-2">
              {isApplied ? (
                <div className="flex flex-col items-end gap-1.5">
                  <button
                    id={`detail-applied-btn-${selectedOpp.id}`}
                    disabled
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-emerald-50 text-emerald-700 font-semibold text-xs border border-emerald-200 cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Application Submitted</span>
                  </button>
                  <div className="flex items-center space-x-1.5 text-[11px] text-slate-500">
                    <span>Status:</span>
                    <span className="font-bold text-slate-800 px-2 py-0.5 rounded bg-slate-100 uppercase text-[10px]">
                      {existingApp?.status?.replace('_', ' ') || 'APPLIED'}
                    </span>
                  </div>
                </div>
              ) : isDeadlinePassed ? (
                <div className="flex flex-col items-end gap-1">
                  <button
                    id={`detail-deadline-btn-${selectedOpp.id}`}
                    disabled
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-slate-100 text-slate-500 font-semibold text-xs border border-slate-200 cursor-not-allowed"
                  >
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Deadline Passed</span>
                  </button>
                  <span className="text-[11px] text-rose-500">Applications are closed</span>
                </div>
              ) : (
                <div className="flex flex-col items-end gap-1.5">
                  <button
                    id={`detail-apply-btn-${selectedOpp.id}`}
                    onClick={() => {
                      setModalApplyError(null);
                      setShowApplyModal(true);
                    }}
                    disabled={isApplying}
                    className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs shadow-sm transition inline-flex items-center space-x-1.5"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Apply Now</span>
                  </button>
                  {(selectedOpp.applicationDeadline || selectedOpp.deadline) && (
                    <span className="text-[11px] text-slate-400 flex items-center space-x-1">
                      <Calendar className="w-3 h-3" />
                      <span>Deadline: {selectedOpp.applicationDeadline || selectedOpp.deadline}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ==================================================== */}
        {/* MATCH INTELLIGENCE SECTION                           */}
        {/* ==================================================== */}
        <div
          id="match-intelligence-section"
          className="bg-white rounded-xl border border-indigo-100 shadow-sm overflow-hidden"
        >
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-base font-bold text-white tracking-wide">
                    Verified Match Score
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-indigo-500/30 text-indigo-300 text-[10px] font-mono uppercase">
                    50/15/15/10/5/5 Deterministic Engine
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Authoritative deterministic evaluation matching your verified student profile against published opportunity requirements.
                </p>
              </div>

              {/* Refresh Action */}
              <button
                onClick={() => {
                  setMatchResult(null);
                  setMatchLoading(true);
                  MatchingService.calculateOpportunityMatch(selectedOpp.id)
                    .then((res) => setMatchResult(res))
                    .catch((err) => setMatchError(err.message))
                    .finally(() => setMatchLoading(false));
                }}
                disabled={matchLoading}
                className="inline-flex items-center space-x-1 text-xs text-indigo-300 hover:text-white px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${matchLoading ? 'animate-spin' : ''}`} />
                <span>Recalculate</span>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Loading State */}
            {matchLoading && (
              <div
                id="match-loading-state"
                className="py-12 text-center space-y-3 bg-slate-50 rounded-xl border border-slate-100"
              >
                <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-sm font-medium text-slate-700">
                  Calculating authoritative match...
                </p>
                <p className="text-xs text-slate-400">
                  Validating credentials, skill levels, eligibility, and weighted contributions.
                </p>
              </div>
            )}

            {/* Error State */}
            {!matchLoading && matchError && (
              <div
                id="match-error-state"
                className="p-5 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-3"
              >
                <p className="text-sm font-semibold text-rose-800">
                  Unable to calculate match score. Please try again.
                </p>
                <p className="text-xs text-rose-600">{matchError}</p>
                <button
                  onClick={() => {
                    setMatchError(null);
                    setMatchLoading(true);
                    MatchingService.calculateOpportunityMatch(selectedOpp.id)
                      .then((res) => setMatchResult(res))
                      .catch((err) => setMatchError(err.message))
                      .finally(() => setMatchLoading(false));
                  }}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                >
                  Retry Calculation
                </button>
              </div>
            )}

            {/* Successful Loaded Match Intelligence */}
            {!matchLoading && !matchError && matchResult && (
              <div className="space-y-6">
                {/* Score Summary Box */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Total Match */}
                  <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-col justify-between space-y-2">
                    <span className="text-xs uppercase font-semibold text-indigo-300 tracking-wider">
                      Verified Match Score
                    </span>
                    <div>
                      <div className="text-4xl font-black text-white">
                        {matchResult.overallScore.toFixed(2)}%
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mt-3">
                        <div
                          className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(matchResult.overallScore, 100)}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Authoritative deterministic calculation
                    </span>
                  </div>

                  {/* Factual Explanation */}
                  <div className="md:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-2">
                    <div>
                      <span className="text-xs uppercase font-bold text-slate-500 tracking-wider">
                        Score Explanation & Alignment
                      </span>
                      <p
                        id="match-explanation-text"
                        className="text-sm font-medium text-slate-800 mt-2 leading-relaxed"
                      >
                        {matchResult.explanation}
                      </p>
                    </div>
                    <p className="text-[11px] text-slate-500 italic">
                      Deterministic diagnostics derived exclusively from your verified profile and published opportunity prerequisites. No AI alterations.
                    </p>
                  </div>
                </div>

                {/* 6 Weighted Components Breakdown */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Formula Breakdown (50 / 15 / 15 / 10 / 5 / 5)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    {/* Skill Match */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 text-center space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        Skill Match
                      </span>
                      <div className="text-lg font-bold text-indigo-600">
                        {matchResult.breakdown.skillScore.toFixed(2)}
                      </div>
                      <span className="text-[10px] text-slate-400 block font-medium">
                        / 50 max (50%)
                      </span>
                    </div>

                    {/* Qualification */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 text-center space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        Qualification
                      </span>
                      <div className="text-lg font-bold text-slate-800">
                        {matchResult.breakdown.qualificationScore.toFixed(2)}
                      </div>
                      <span className="text-[10px] text-slate-400 block font-medium">
                        / 15 max (15%)
                      </span>
                    </div>

                    {/* Interest */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 text-center space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        Interest
                      </span>
                      <div className="text-lg font-bold text-slate-800">
                        {matchResult.breakdown.interestScore.toFixed(2)}
                      </div>
                      <span className="text-[10px] text-slate-400 block font-medium">
                        / 15 max (15%)
                      </span>
                    </div>

                    {/* Experience */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 text-center space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        Experience
                      </span>
                      <div className="text-lg font-bold text-slate-800">
                        {matchResult.breakdown.experienceScore.toFixed(2)}
                      </div>
                      <span className="text-[10px] text-slate-400 block font-medium">
                        / 10 max (10%)
                      </span>
                    </div>

                    {/* Location */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 text-center space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        Location
                      </span>
                      <div className="text-lg font-bold text-slate-800">
                        {matchResult.breakdown.locationScore.toFixed(2)}
                      </div>
                      <span className="text-[10px] text-slate-400 block font-medium">
                        / 5 max (5%)
                      </span>
                    </div>

                    {/* Certification */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 text-center space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        Certification
                      </span>
                      <div className="text-lg font-bold text-slate-800">
                        {matchResult.breakdown.certificationScore.toFixed(2)}
                      </div>
                      <span className="text-[10px] text-slate-400 block font-medium">
                        / 5 max (5%)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Per-Skill Contribution Breakdown */}
                {matchResult.skillBreakdown && matchResult.skillBreakdown.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Technical Skills Alignment ({matchResult.skillBreakdown.length} Required Skills)
                    </h3>
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                      <div className="grid grid-cols-12 gap-2 bg-slate-50 px-4 py-2 text-[11px] font-bold text-slate-600 border-b border-slate-200">
                        <span className="col-span-4">Required Skill</span>
                        <span className="col-span-2 text-center">Required</span>
                        <span className="col-span-2 text-center">Your Score</span>
                        <span className="col-span-2 text-center">Status</span>
                        <span className="col-span-2 text-right">Contribution</span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {matchResult.skillBreakdown.map((item, idx) => {
                          const skillTitle = item.name || item.requiredSkill || `Skill ${idx + 1}`;
                          const isSatisfied = item.status === 'Strong Match' || item.studentScore >= item.requiredScore;
                          const contributionScore = item.weightedContribution ?? item.contribution ?? 0;

                          return (
                            <div
                              key={skillTitle}
                              className="grid grid-cols-12 gap-2 px-4 py-2.5 items-center text-xs"
                            >
                              <span className="col-span-4 font-semibold text-slate-800">
                                {skillTitle}
                              </span>
                              <span className="col-span-2 text-center text-slate-500 font-mono text-[11px]">
                                {item.requiredScore}
                              </span>
                              <span className="col-span-2 text-center font-mono font-semibold text-slate-700 text-[11px]">
                                {item.studentScore}
                              </span>
                              <div className="col-span-2 text-center">
                                {isSatisfied ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Satisfied
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                    Gap ({item.gap})
                                  </span>
                                )}
                              </div>
                              <span className="col-span-2 text-right font-mono font-bold text-indigo-600 text-[11px]">
                                +{contributionScore.toFixed(2)} pts
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Strengths & Gaps Analysis */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {/* Strengths */}
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 block">
                      Profile Strengths
                    </span>
                    <ul className="space-y-1 text-xs text-emerald-900">
                      {matchResult.strengths.map((str, idx) => (
                        <li key={idx} className="flex items-start space-x-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{str}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Gaps */}
                  <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-800 block">
                      Identified Gaps & Prerequisites
                    </span>
                    {matchResult.gaps.length > 0 ? (
                      <ul className="space-y-1 text-xs text-amber-900">
                        {matchResult.gaps.map((gap, idx) => (
                          <li key={idx} className="flex items-start space-x-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                            <span>{gap}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-emerald-700 font-medium">
                        No critical qualification or skill gaps identified for this opportunity!
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Opportunity Description & Eligibility Details */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Main Description */}
          <div className="md:col-span-2 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Role Overview & Responsibilities
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {selectedOpp.description}
            </p>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h4 className="text-xs font-bold text-slate-800">
                Prerequisite Technical Skills
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedOpp.requiredSkills.map((s) => (
                  <span
                    key={s.name}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-medium"
                  >
                    <span>{s.name}</span>
                    <span className="text-slate-400 font-mono text-[10px]">
                      (min {s.score})
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Eligibility Criteria Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Eligibility Criteria
            </h3>
            <div className="space-y-3 text-xs text-slate-700">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Qualification</span>
                <span className="font-semibold text-slate-800">
                  {selectedOpp.eligibility?.minDegree || 'Any Degree'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Allowed Branches</span>
                <span className="font-semibold text-slate-800 text-right max-w-[140px]">
                  {selectedOpp.eligibility?.branches?.length
                    ? selectedOpp.eligibility.branches.join(', ')
                    : 'Open to all'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Minimum Experience</span>
                <span className="font-semibold text-slate-800">
                  {selectedOpp.minExp !== undefined
                    ? `${selectedOpp.minExp} Year(s)`
                    : selectedOpp.eligibility?.minExperienceYears
                    ? `${selectedOpp.eligibility.minExperienceYears} Year(s)`
                    : 'Fresher / 0 yrs'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Certifications</span>
                <span className="font-semibold text-slate-800 text-right max-w-[140px]">
                  {selectedOpp.requiredCertifications?.length
                    ? selectedOpp.requiredCertifications.join(', ')
                    : selectedOpp.eligibility?.requiredCertifications?.length
                    ? selectedOpp.eligibility.requiredCertifications.join(', ')
                    : selectedOpp.eligibility?.minCerts
                    ? `${selectedOpp.eligibility.minCerts} required`
                    : 'None required'}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-500">Location</span>
                <span className="font-semibold text-slate-800 text-right max-w-[140px]">
                  {selectedOpp.location} ({selectedOpp.workplaceType || 'HYBRID'})
                </span>
              </div>
              <div className="flex justify-between pb-1">
                <span className="text-slate-500">Application Deadline</span>
                <span className="font-semibold text-slate-800 text-right max-w-[140px]">
                  {selectedOpp.applicationDeadline || selectedOpp.deadline || 'Ongoing'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ==================================================== */}
        {/* PHASE 5: APPLY CONFIRMATION MODAL                    */}
        {/* ==================================================== */}
        {showApplyModal && selectedOpp && (
          <div
            id="apply-confirmation-modal-backdrop"
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <div
              id="apply-confirmation-modal"
              className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden my-8"
            >
              {/* Modal Header */}
              <div className="p-5 bg-slate-900 text-white flex items-start justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-400">
                    Apply Now
                  </span>
                  <h2 className="text-base font-bold text-white mt-0.5">
                    {selectedOpp.title}
                  </h2>
                  <p className="text-xs text-slate-300">
                    {selectedOpp.companyName} · {selectedOpp.location} ({selectedOpp.type})
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowApplyModal(false);
                    setModalApplyError(null);
                  }}
                  disabled={isApplying}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {modalApplyError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start space-x-2">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="flex-1">{modalApplyError}</div>
                  </div>
                )}

                {/* Candidate & Match Snapshot */}
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Candidate:</span>
                    <span className="font-semibold text-slate-800">{student.fullName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Verified Email:</span>
                    <span className="text-slate-700 font-mono text-[11px]">{student.email}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-medium">Academic Program:</span>
                    <span className="text-slate-700">
                      {student.degree || 'Degree'} ({student.branch || 'General'})
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/80">
                    <span className="text-slate-500 font-medium">Deterministic Match Score:</span>
                    <span className="font-bold text-indigo-600">
                      {matchResult?.overallScore
                        ? `${matchResult.overallScore.toFixed(1)}% Verified`
                        : 'Authoritatively Evaluated'}
                    </span>
                  </div>
                </div>

                {/* Optional Cover Note */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                    <span>Cover Note / Statement of Purpose</span>
                    <span className="text-[11px] text-slate-400 font-normal">Optional</span>
                  </label>
                  <textarea
                    id="apply-cover-letter-input"
                    rows={3}
                    value={coverLetterText}
                    onChange={(e) => setCoverLetterText(e.target.value)}
                    placeholder="Briefly introduce your qualifications, interest in this role, or project highlights..."
                    className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  />
                </div>

                {/* Resume Option */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800 block">
                    Resume Selection
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition">
                      <input
                        type="radio"
                        name="resumeOption"
                        checked={resumeOption === 'PROFILE'}
                        onChange={() => setResumeOption('PROFILE')}
                        className="text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="flex-1 text-xs">
                        <span className="font-semibold text-slate-800 block">
                          Use Verified Profile Resume
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {student.resumeUrl
                            ? student.resumeUrl.split('/').pop() || 'Primary_Resume.pdf'
                            : 'Primary Student Dossier attached'}
                        </span>
                      </div>
                      <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                    </label>

                    <label className="flex items-center space-x-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition">
                      <input
                        type="radio"
                        name="resumeOption"
                        checked={resumeOption === 'CUSTOM'}
                        onChange={() => setResumeOption('CUSTOM')}
                        className="text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="flex-1 text-xs">
                        <span className="font-semibold text-slate-800 block">
                          Upload Tailored Resume (PDF)
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {customResumeName || 'Max 10MB, PDF format'}
                        </span>
                      </div>
                      <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                    </label>

                    {resumeOption === 'CUSTOM' && (
                      <div className="pl-6 pt-1">
                        <input
                          id="apply-resume-file-input"
                          type="file"
                          accept=".pdf,application/pdf"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              if (file.size > 10 * 1024 * 1024) {
                                setModalApplyError('Resume file size must be less than 10MB.');
                                return;
                              }
                              setCustomResumeName(file.name);
                              setCustomResumeUrl(URL.createObjectURL(file));
                              setModalApplyError(null);
                            }
                          }}
                          className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Status Notice */}
                <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-100 text-[11px] text-indigo-900 space-y-0.5">
                  <span className="font-bold block">Authoritative Initial Status:</span>
                  <span>
                    Your application will be submitted directly to <strong>APPLIED</strong> status. Track status progression in My Applications.
                  </span>
                </div>

                {/* Modal Actions */}
                <div className="flex items-center justify-end space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowApplyModal(false);
                      setModalApplyError(null);
                    }}
                    disabled={isApplying}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    id="modal-confirm-apply-btn"
                    type="button"
                    disabled={isApplying}
                    onClick={() => {
                      const effectiveResume =
                        resumeOption === 'CUSTOM'
                          ? customResumeUrl || customResumeName || undefined
                          : student.resumeUrl;
                      handleApply(selectedOpp, {
                        coverLetter: coverLetterText,
                        resumeUrl: effectiveResume,
                      });
                    }}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition inline-flex items-center space-x-2"
                  >
                    {isApplying ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5" />
                        <span>Confirm & Submit Application</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ----------------------------------------------------
  // CATALOG VIEW: /student/opportunities
  // ----------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Header & Global Notification */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-bold text-slate-900">
                Student Opportunity Discovery
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                Published Opportunities
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Explore active internships and jobs with on-the-fly deterministic match scoring and complete prerequisite gap diagnostics.
            </p>
          </div>

          <div className="flex items-center space-x-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 shrink-0">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span className="font-medium">
              Showing {filtered.length} of {publishedOpportunities.length} published
            </span>
          </div>
        </div>

        {/* Global Error Banner */}
        {applyError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center justify-between">
            <span>{applyError}</span>
            <button
              onClick={() => setApplyError(null)}
              className="text-rose-600 hover:text-rose-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Search & Main Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="opportunity-search-input"
              type="text"
              placeholder="Search by title, company, skill, or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Type Toggle */}
          <div className="md:col-span-3 flex gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
            {(['ALL', 'INTERNSHIP', 'JOB'] as const).map((type) => (
              <button
                key={type}
                id={`type-filter-${type.toLowerCase()}`}
                onClick={() => setSelectedType(type)}
                className={`flex-1 py-1 text-center rounded-md text-xs font-semibold transition ${
                  selectedType === type
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {type === 'ALL' ? 'All' : type === 'INTERNSHIP' ? 'Internships' : 'Jobs'}
              </button>
            ))}
          </div>

          {/* Sorting */}
          <div className="md:col-span-4 flex items-center space-x-2">
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
              Sort:
            </span>
            <select
              id="sort-by-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="MATCH_SCORE">Verified Match Score (Highest first)</option>
              <option value="DEADLINE">Application Deadline (Soonest first)</option>
              <option value="NEWEST">Newest Posted</option>
            </select>
          </div>
        </div>

        {/* Secondary Filter Row: Location, Skill, Match Score Range */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
          {/* Location Dropdown */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Location
            </label>
            <select
              id="location-filter-select"
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Locations</option>
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {/* Skill Dropdown */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Required Skill
            </label>
            <select
              id="skill-filter-select"
              value={selectedSkill}
              onChange={(e) => setSelectedSkill(e.target.value)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Skills</option>
              {uniqueSkills.map((sk) => (
                <option key={sk} value={sk}>
                  {sk}
                </option>
              ))}
            </select>
          </div>

          {/* Score Range Dropdown */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Match Score Range
            </label>
            <select
              id="score-range-filter-select"
              value={scoreRange}
              onChange={(e) => setScoreRange(e.target.value as any)}
              className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Scores</option>
              <option value="80_PLUS">80% and Above (Strong Match)</option>
              <option value="60_79">60% – 79% (Moderate Match)</option>
              <option value="UNDER_60">Below 60%</option>
            </select>
          </div>
        </div>
      </div>

      {/* Opportunities Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-3 shadow-sm">
          <Filter className="w-8 h-8 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">
            No Published Opportunities Match Your Criteria
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try adjusting your search query, location filter, or match score threshold to discover more published opportunities.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedType('ALL');
              setSelectedLocation('ALL');
              setSelectedSkill('ALL');
              setScoreRange('ALL');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 text-xs font-semibold transition"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(({ opp, isApplied, match }) => {
            const isBreakdownExpanded = expandedBreakdownId === opp.id;
            const minExpDisplay =
              opp.minExp !== undefined
                ? `${opp.minExp} yr${opp.minExp === 1 ? '' : 's'} min exp`
                : opp.eligibility?.minExperienceYears !== undefined
                ? `${opp.eligibility.minExperienceYears} yr${opp.eligibility.minExperienceYears === 1 ? '' : 's'} min exp`
                : 'Fresher / 0 yrs';
            const qualificationDisplay = opp.eligibility?.minDegree || 'Any Degree';
            const deadlineDisplay = opp.applicationDeadline || opp.deadline || 'Ongoing';

            return (
              <div
                key={opp.id}
                id={`opportunity-card-${opp.id}`}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:border-indigo-300 transition flex flex-col justify-between"
              >
                <div className="space-y-3.5">
                  {/* Card Header: Logo, Title, Badges */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start space-x-3">
                      {opp.companyLogo ? (
                        <img
                          src={opp.companyLogo}
                          alt={opp.companyName}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-100 shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0">
                          {opp.companyName.charAt(0)}
                        </div>
                      )}
                      <div>
                        <h3
                          id={`opp-title-${opp.id}`}
                          className="font-bold text-slate-900 text-sm hover:text-indigo-600 cursor-pointer transition"
                          onClick={() => handleSelectOpportunity(opp.id)}
                        >
                          {opp.title}
                        </h3>
                        <p className="text-xs text-slate-500 font-medium">
                          {opp.companyName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          opp.type === 'INTERNSHIP'
                            ? 'bg-blue-50 text-blue-700 border border-blue-100'
                            : 'bg-purple-50 text-purple-700 border border-purple-100'
                        }`}
                      >
                        {opp.type}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                        {opp.status}
                      </span>
                    </div>
                  </div>

                  {/* Core Requirements Bar: Location, Min Exp, Qualification, Deadline */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="flex items-center space-x-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{opp.location}</span>
                    </div>
                    <div className="flex items-center space-x-1.5 truncate">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{minExpDisplay}</span>
                    </div>
                    <div className="flex items-center space-x-1.5 truncate">
                      <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{qualificationDisplay}</span>
                    </div>
                    <div className="flex items-center space-x-1.5 truncate">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{deadlineDisplay}</span>
                    </div>
                  </div>

                  {/* Required Skills Chips */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Required Skills
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {opp.requiredSkills.slice(0, 4).map((skill) => (
                        <span
                          key={skill.name}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                        >
                          {skill.name} ({skill.score})
                        </span>
                      ))}
                      {opp.requiredSkills.length > 4 && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-50 text-slate-400 text-[10px] font-mono">
                          +{opp.requiredSkills.length - 4} more
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ==================================================== */}
                  {/* DETERMINISTIC MATCH SCORE BLOCK                     */}
                  {/* ==================================================== */}
                  <div className="bg-indigo-50/60 border border-indigo-100 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                        <span className="text-xs font-bold text-slate-800">
                          Verified Match Score
                        </span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-black text-indigo-700">
                          {match.overallScore.toFixed(2)}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBreakdownId(isBreakdownExpanded ? null : opp.id)
                          }
                          className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center space-x-0.5"
                        >
                          <span>{isBreakdownExpanded ? 'Hide' : 'Breakdown'}</span>
                          {isBreakdownExpanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-indigo-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(match.overallScore, 100)}%` }}
                      />
                    </div>

                    {/* 6-Component Breakdown preview */}
                    {isBreakdownExpanded && (
                      <div className="pt-2 border-t border-indigo-100/70 grid grid-cols-3 gap-1.5 text-[10px] text-slate-700">
                        <div className="bg-white/90 p-1.5 rounded border border-indigo-100 text-center">
                          <span className="text-slate-400 block">Skill (50%)</span>
                          <span className="font-bold text-indigo-700">
                            {match.breakdown.skillScore.toFixed(2)}
                          </span>
                        </div>
                        <div className="bg-white/90 p-1.5 rounded border border-indigo-100 text-center">
                          <span className="text-slate-400 block">Qual (15%)</span>
                          <span className="font-bold text-slate-800">
                            {match.breakdown.qualificationScore.toFixed(2)}
                          </span>
                        </div>
                        <div className="bg-white/90 p-1.5 rounded border border-indigo-100 text-center">
                          <span className="text-slate-400 block">Interest (15%)</span>
                          <span className="font-bold text-slate-800">
                            {match.breakdown.interestScore.toFixed(2)}
                          </span>
                        </div>
                        <div className="bg-white/90 p-1.5 rounded border border-indigo-100 text-center">
                          <span className="text-slate-400 block">Exp (10%)</span>
                          <span className="font-bold text-slate-800">
                            {match.breakdown.experienceScore.toFixed(2)}
                          </span>
                        </div>
                        <div className="bg-white/90 p-1.5 rounded border border-indigo-100 text-center">
                          <span className="text-slate-400 block">Loc (5%)</span>
                          <span className="font-bold text-slate-800">
                            {match.breakdown.locationScore.toFixed(2)}
                          </span>
                        </div>
                        <div className="bg-white/90 p-1.5 rounded border border-indigo-100 text-center">
                          <span className="text-slate-400 block">Cert (5%)</span>
                          <span className="font-bold text-slate-800">
                            {match.breakdown.certificationScore.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <button
                    id={`view-details-btn-${opp.id}`}
                    onClick={() => handleSelectOpportunity(opp.id)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center space-x-1"
                  >
                    <span>View Details</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  {isApplied ? (
                    <button
                      id={`card-applied-btn-${opp.id}`}
                      disabled
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold text-xs border border-emerald-200 cursor-not-allowed opacity-90"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Application Submitted</span>
                    </button>
                  ) : (
                    <button
                      id={`card-apply-btn-${opp.id}`}
                      onClick={() => handleApply(opp)}
                      disabled={isApplying}
                      className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs shadow-sm transition inline-flex items-center space-x-1"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{isApplying ? 'Submitting...' : 'Apply Now'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

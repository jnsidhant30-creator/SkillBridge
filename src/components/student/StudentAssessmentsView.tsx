import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  HelpCircle,
  History,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { AssessmentService } from '../../services/assessmentService';
import {
  AnswerSubmission,
  AssessmentResult,
  ClientAssessment,
} from '../../types/assessment';
import { Student } from '../../types/user';

export interface StudentAssessmentsViewProps {
  student: Student;
  assessments?: any[];
  onProfileUpdated?: (student: Student) => void;
  initialMode?: 'catalog' | 'instructions' | 'taking' | 'result' | 'history';
  initialAssessmentId?: string;
  onNavigateRoute?: (path: string) => void;
}

export type AssessmentViewMode = 'catalog' | 'instructions' | 'taking' | 'result' | 'history';

export const StudentAssessmentsView: React.FC<StudentAssessmentsViewProps> = ({
  student,
  initialMode = 'catalog',
  initialAssessmentId,
  onNavigateRoute,
}) => {
  const [viewMode, setViewMode] = useState<AssessmentViewMode>(initialMode);
  const [publishedAssessments, setPublishedAssessments] = useState<ClientAssessment[]>([]);
  const [activeAssessment, setActiveAssessment] = useState<ClientAssessment | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number>(0);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<AssessmentResult | null>(null);
  const [myResults, setMyResults] = useState<AssessmentResult[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Load published assessments and student's past results
  const loadData = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const assessmentsList = await AssessmentService.getPublishedAssessments();
      setPublishedAssessments(assessmentsList);

      const resultsList = await AssessmentService.getMyAssessmentResults();
      setMyResults(resultsList);

      // Handle initial route targeting a specific assessment
      if (initialAssessmentId) {
        const found = assessmentsList.find((a) => a.id === initialAssessmentId);
        if (found) {
          setActiveAssessment(found);
          if (initialMode === 'result') {
            const resultForAss = resultsList.find((r) => r.assessmentId === initialAssessmentId);
            if (resultForAss) {
              setActiveResult(resultForAss);
              setViewMode('result');
            } else {
              setViewMode('instructions');
            }
          } else if (initialMode === 'instructions') {
            setViewMode('instructions');
          } else if (initialMode === 'taking') {
            setViewMode('taking');
            setTimeRemainingSeconds(Math.max(1, found.durationMinutes) * 60);
          }
        } else {
          // If not in catalog, try to fetch directly
          try {
            const fetched = await AssessmentService.getPublishedAssessment(initialAssessmentId);
            if (fetched) {
              setActiveAssessment(fetched);
              if (initialMode === 'result') {
                const res = resultsList.find((r) => r.assessmentId === initialAssessmentId);
                if (res) setActiveResult(res);
              }
              setViewMode(initialMode || 'instructions');
            } else {
              setErrorMessage(`Assessment "${initialAssessmentId}" is either unpublished or does not exist.`);
              setViewMode('catalog');
            }
          } catch (e: any) {
            setErrorMessage(e.message || 'Assessment unavailable.');
            setViewMode('catalog');
          }
        }
      } else if (initialMode) {
        setViewMode(initialMode);
      }
    } catch (err: any) {
      console.error('[StudentAssessmentsView] Error loading data:', err);
      // Fallback to sync local cache
      const cached = AssessmentService.getPublishedAssessmentsSync();
      setPublishedAssessments(cached);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [student.uid, initialAssessmentId, initialMode]);

  // Sync route navigation
  const navigateTo = (mode: AssessmentViewMode, assessmentId?: string) => {
    setViewMode(mode);
    setErrorMessage(null);
    if (!onNavigateRoute) return;

    if (mode === 'catalog') {
      onNavigateRoute('/student/assessments');
    } else if (mode === 'history') {
      onNavigateRoute('/student/assessment-history');
    } else if (mode === 'instructions' && assessmentId) {
      onNavigateRoute(`/student/assessments/${assessmentId}`);
    } else if (mode === 'taking' && assessmentId) {
      onNavigateRoute(`/student/assessments/${assessmentId}`);
    } else if (mode === 'result' && assessmentId) {
      onNavigateRoute(`/student/assessments/${assessmentId}/result`);
    }
  };

  // Timer countdown for active assessment
  useEffect(() => {
    if (viewMode !== 'taking' || !activeAssessment) return;

    if (timeRemainingSeconds <= 0) return;

    const timer = setInterval(() => {
      setTimeRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [viewMode, activeAssessment, timeRemainingSeconds]);

  // Open instructions for an assessment
  const handleSelectAssessment = (assessment: ClientAssessment) => {
    setActiveAssessment(assessment);
    setErrorMessage(null);
    navigateTo('instructions', assessment.id);
  };

  // Start the active assessment from instructions
  const handleBeginAssessment = () => {
    if (!activeAssessment) return;
    setCurrentQuestionIndex(0);
    setAnswers({});
    setFlaggedQuestions({});
    setTimeRemainingSeconds(Math.max(1, activeAssessment.durationMinutes) * 60);
    setShowSubmitConfirm(false);
    setErrorMessage(null);
    setViewMode('taking');
  };

  // Select an option
  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  // Toggle flag for a question
  const handleToggleFlag = (questionId: string) => {
    setFlaggedQuestions((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  // Submit assessment answers
  const handleSubmitAssessment = async () => {
    if (!activeAssessment || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    const submissions: AnswerSubmission[] = Object.entries(answers).map(
      ([questionId, selectedOptionIndex]) => ({
        questionId,
        selectedOptionIndex,
      })
    );

    try {
      const result = await AssessmentService.submitAssessment({
        assessmentId: activeAssessment.id,
        answers: submissions,
      });

      setActiveResult(result);
      setShowSubmitConfirm(false);
      navigateTo('result', activeAssessment.id);

      // Refresh student's results list
      const updatedResults = await AssessmentService.getMyAssessmentResults();
      setMyResults(updatedResults);
    } catch (err: any) {
      console.error('[StudentAssessmentsView] Submission failed:', err);
      setErrorMessage(err.message || 'Failed to submit assessment. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format seconds to MM:SS
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remSecs.toString().padStart(2, '0')}`;
  };

  // Get student's previous results for an assessment
  const getAssessmentAttempts = (assessmentId: string) => {
    return myResults.filter((r) => r.assessmentId === assessmentId);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner Navigation & View Tabs */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-tight">
                Skill Competency Assessments
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Objective benchmark assessments evaluating core engineering competencies.
              </p>
            </div>
          </div>
        </div>

        {/* View Mode Switcher */}
        {viewMode !== 'taking' && (
          <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
            <button
              id="tab-catalog"
              onClick={() => navigateTo('catalog')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition ${
                viewMode === 'catalog'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Catalog ({publishedAssessments.length})</span>
            </button>
            <button
              id="tab-history"
              onClick={() => navigateTo('history')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition ${
                viewMode === 'history'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5 text-slate-500" />
              <span>My History ({myResults.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-3 text-rose-800 text-xs">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 font-medium">{errorMessage}</div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-600 font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* VIEW 1: CATALOG OF PUBLISHED ASSESSMENTS (/student/assessments) */}
      {viewMode === 'catalog' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <div className="animate-spin w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full mx-auto mb-3" />
              <p className="text-xs text-slate-500 font-medium">Loading published assessments...</p>
            </div>
          ) : publishedAssessments.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="font-bold text-slate-800 text-sm">No Published Assessments Available</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                There are currently no published benchmark assessments. Accredited institutional assessments will appear here once published.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {publishedAssessments.map((ass) => {
                const pastAttempts = getAssessmentAttempts(ass.id);
                const latestAttempt = pastAttempts[0];
                const bestScore = pastAttempts.reduce(
                  (max, att) => Math.max(max, att.overallScore),
                  0
                );

                return (
                  <div
                    key={ass.id}
                    id={`assessment-card-${ass.id}`}
                    className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-3.5">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {ass.category || 'Competency'}
                        </span>
                        <span className="flex items-center space-x-1 text-xs font-semibold text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{ass.durationMinutes} min</span>
                        </span>
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h3 className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition">
                          {ass.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                          {ass.description}
                        </p>
                      </div>

                      {/* Tested Skills */}
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                          Skills Covered:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(ass.skills && ass.skills.length > 0
                            ? ass.skills
                            : (ass.skillsCovered || []).map((s) => ({ skillName: s, weight: 0 }))
                          ).map((sw, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200/60"
                            >
                              {sw.skillName}
                              {sw.weight && sw.weight > 0 ? ` (${sw.weight}%)` : ''}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Attempt Status Info */}
                      <div className="pt-2">
                        {pastAttempts.length > 0 ? (
                          <div className="flex items-center justify-between text-xs bg-emerald-50/70 border border-emerald-100 px-2.5 py-1.5 rounded-lg">
                            <span className="text-emerald-800 font-medium">
                              {pastAttempts.length} attempt{pastAttempts.length > 1 ? 's' : ''} recorded
                            </span>
                            <span className="font-bold text-emerald-700">
                              Best: {bestScore}%
                            </span>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400 italic">
                            Not yet attempted
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 font-medium">
                        {ass.questions.length} Questions
                      </span>
                      <div className="flex items-center space-x-1.5">
                        {pastAttempts.length > 0 && latestAttempt && (
                          <button
                            id={`btn-view-result-${ass.id}`}
                            onClick={() => {
                              setActiveAssessment(ass);
                              setActiveResult(latestAttempt);
                              navigateTo('result', ass.id);
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs transition"
                          >
                            Last Result
                          </button>
                        )}
                        <button
                          id={`btn-start-${ass.id}`}
                          onClick={() => handleSelectAssessment(ass)}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition flex items-center space-x-1.5"
                        >
                          <span>{pastAttempts.length > 0 ? 'Retake' : 'Start'}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: ASSESSMENT INSTRUCTIONS BRIEFING */}
      {viewMode === 'instructions' && activeAssessment && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <button
              onClick={() => navigateTo('catalog')}
              className="flex items-center space-x-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back to Assessments</span>
            </button>
            <span className="text-[11px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              {activeAssessment.category || 'Standard Assessment'}
            </span>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              {activeAssessment.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
              {activeAssessment.description}
            </p>
          </div>

          {/* Key Specifications Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px] font-medium">Duration</span>
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                {activeAssessment.durationMinutes} Minutes
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px] font-medium">Total Questions</span>
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1 mt-0.5">
                <FileText className="w-3.5 h-3.5 text-indigo-600" />
                {activeAssessment.questions.length} Items
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px] font-medium">Passing Threshold</span>
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1 mt-0.5">
                <Award className="w-3.5 h-3.5 text-indigo-600" />
                70% Benchmark
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px] font-medium">Attempts Logged</span>
              <span className="font-bold text-slate-900 text-sm flex items-center gap-1 mt-0.5">
                <History className="w-3.5 h-3.5 text-indigo-600" />
                {getAssessmentAttempts(activeAssessment.id).length} Prior
              </span>
            </div>
          </div>

          {/* Tested Skills */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Evaluated Skills & Competency Weightings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(activeAssessment.skills && activeAssessment.skills.length > 0
                ? activeAssessment.skills
                : (activeAssessment.skillsCovered || []).map((s) => ({ skillName: s, weight: 0 }))
              ).map((sw, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200/70 text-xs"
                >
                  <span className="font-semibold text-slate-800">{sw.skillName}</span>
                  <span className="font-bold text-indigo-600">
                    {sw.weight && sw.weight > 0 ? `${sw.weight}% Weight` : 'Even Weight'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Proctored Exam Instructions */}
          <div className="bg-amber-50/70 border border-amber-200/80 p-4 rounded-xl space-y-2.5 text-xs text-amber-950">
            <div className="flex items-center space-x-2 font-bold text-amber-900">
              <ShieldAlert className="w-4 h-4 text-amber-700" />
              <span>Important Assessment Rules & Instructions</span>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-amber-900/90 leading-relaxed">
              <li>
                <strong>Timer:</strong> Once you click "Start Assessment", the {activeAssessment.durationMinutes}-minute countdown will begin immediately.
              </li>
              <li>
                <strong>Question Navigation:</strong> You can jump between questions and change your selected options at any time prior to submission.
              </li>
              <li>
                <strong>Flagging:</strong> You can flag questions for later review using the flag button in the upper right.
              </li>
              <li>
                <strong>Authoritative Scoring:</strong> Client responses are securely submitted and evaluated server-side. Scores are immutable once submitted.
              </li>
              <li>
                <strong>Evidence vs. Verification:</strong> Completing this assessment attaches objective benchmark performance evidence to your skill profile. It does <em>not</em> automatically verify skills; verification requires institutional or proctored certification.
              </li>
            </ul>
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
            <button
              onClick={() => navigateTo('catalog')}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              id="start-assessment-begin-btn"
              onClick={handleBeginAssessment}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md hover:shadow-lg transition flex items-center space-x-2"
            >
              <span>Start Assessment</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* VIEW 3: TAKING THE ACTIVE ASSESSMENT (/student/assessments/:assessmentId) */}
      {viewMode === 'taking' && activeAssessment && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
          {/* Proctored Header */}
          <div className="bg-slate-900 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-indigo-500 text-white">
                  Active Proctored Benchmark
                </span>
                <span className="text-xs text-slate-400">
                  {activeAssessment.category || 'Competency'}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white mt-1">
                {activeAssessment.title}
              </h2>
            </div>

            {/* Timer & Exit */}
            <div className="flex items-center space-x-3">
              <div
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl font-mono font-bold text-xs shadow-sm ${
                  timeRemainingSeconds < 180
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse'
                    : 'bg-slate-800 text-slate-200 border border-slate-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-indigo-400" />
                <span>{formatTime(timeRemainingSeconds)}</span>
              </div>

              <button
                onClick={() => {
                  if (
                    Object.keys(answers).length === 0 ||
                    window.confirm('Are you sure you want to exit? Your answers for this in-progress attempt will be discarded.')
                  ) {
                    navigateTo('catalog');
                    setActiveAssessment(null);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                Exit
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 h-1.5">
            <div
              className="bg-indigo-600 h-full transition-all duration-300"
              style={{
                width: `${(Object.keys(answers).length / Math.max(1, activeAssessment.questions.length)) * 100}%`,
              }}
            />
          </div>

          {/* Question Navigation Bar (Pill selector) */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center space-x-1.5">
              {activeAssessment.questions.map((q, idx) => {
                const isAnswered = answers[q.id] !== undefined;
                const isFlagged = flaggedQuestions[q.id];
                const isCurrent = currentQuestionIndex === idx;

                let pillClass = 'bg-white text-slate-600 border-slate-200 hover:border-slate-400';
                if (isCurrent) {
                  pillClass = 'ring-2 ring-indigo-600 bg-indigo-50 font-bold text-indigo-900 border-indigo-400';
                } else if (isFlagged) {
                  pillClass = 'bg-amber-50 text-amber-800 border-amber-300 font-semibold';
                } else if (isAnswered) {
                  pillClass = 'bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold';
                }

                return (
                  <button
                    key={q.id}
                    id={`jump-q-${idx + 1}`}
                    onClick={() => setCurrentQuestionIndex(idx)}
                    className={`w-7 h-7 rounded-lg border text-xs flex items-center justify-center transition ${pillClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-slate-500 whitespace-nowrap font-medium flex items-center space-x-2">
              <span className="font-bold text-slate-800">
                {Object.keys(answers).length}
              </span>{' '}
              <span>of {activeAssessment.questions.length} answered</span>
            </div>
          </div>

          {/* Current Question View */}
          {activeAssessment.questions[currentQuestionIndex] && (
            <div className="p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
              {(() => {
                const q = activeAssessment.questions[currentQuestionIndex];
                const isFlagged = flaggedQuestions[q.id];

                return (
                  <div className="space-y-6">
                    {/* Question Header */}
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                          Question {currentQuestionIndex + 1} of {activeAssessment.questions.length}
                        </span>
                        <div className="flex items-center space-x-2 mt-1">
                          <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full border border-indigo-100">
                            {q.skillName}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">
                            {q.points} Point{q.points > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleFlag(q.id)}
                        className={`flex items-center space-x-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition ${
                          isFlagged
                            ? 'bg-amber-50 text-amber-700 border-amber-300'
                            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Flag className={`w-3.5 h-3.5 ${isFlagged ? 'fill-amber-500 text-amber-500' : ''}`} />
                        <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
                      </button>
                    </div>

                    {/* Question Prompt */}
                    <div className="text-sm sm:text-base font-semibold text-slate-900 leading-relaxed">
                      {q.question}
                    </div>

                    {/* Options List */}
                    <div className="space-y-2.5">
                      {q.options.map((optionText, optIdx) => {
                        const isSelected = answers[q.id] === optIdx;

                        return (
                          <label
                            key={optIdx}
                            id={`option-${q.id}-${optIdx}`}
                            onClick={() => handleSelectOption(q.id, optIdx)}
                            className={`flex items-center space-x-3.5 p-3.5 rounded-xl border text-xs sm:text-sm cursor-pointer transition-all ${
                              isSelected
                                ? 'border-indigo-600 bg-indigo-50/80 text-indigo-950 font-semibold shadow-sm ring-1 ring-indigo-500/30'
                                : 'border-slate-200 bg-white hover:bg-slate-50/80 text-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`question-${q.id}`}
                              checked={isSelected}
                              onChange={() => handleSelectOption(q.id, optIdx)}
                              className="w-4 h-4 text-indigo-600 focus:ring-indigo-500 border-slate-300"
                            />
                            <span className="flex-1">{optionText}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Navigation & Submission Controls */}
              <div className="pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                  disabled={currentQuestionIndex === 0}
                  className="flex items-center space-x-1 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center space-x-2">
                  {currentQuestionIndex < activeAssessment.questions.length - 1 ? (
                    <button
                      onClick={() =>
                        setCurrentQuestionIndex((prev) =>
                          Math.min(activeAssessment.questions.length - 1, prev + 1)
                        )
                      }
                      className="flex items-center space-x-1 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : null}

                  <button
                    id="submit-assessment-btn"
                    onClick={() => setShowSubmitConfirm(true)}
                    className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Review & Submit</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Submission Confirmation Modal */}
          {showSubmitConfirm && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl p-6 max-w-md w-full border border-slate-200 shadow-2xl space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Submit Assessment?
                    </h3>
                    <p className="text-xs text-slate-500">
                      Authoritative server-side evaluation
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 space-y-2 text-xs text-slate-700">
                  <div className="flex justify-between">
                    <span>Total Questions:</span>
                    <span className="font-bold">{activeAssessment.questions.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Questions Answered:</span>
                    <span className="font-bold text-emerald-700">
                      {Object.keys(answers).length}
                    </span>
                  </div>
                  {activeAssessment.questions.length - Object.keys(answers).length > 0 && (
                    <div className="flex justify-between text-amber-700 font-semibold bg-amber-50 p-2 rounded-lg border border-amber-200">
                      <span>Unattempted Questions:</span>
                      <span>
                        {activeAssessment.questions.length - Object.keys(answers).length}
                      </span>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  Once submitted, your answers will be graded by the backend service. You will receive an immediate competency breakdown and evidence record.
                </p>

                <div className="flex items-center justify-end space-x-2 pt-2">
                  <button
                    onClick={() => setShowSubmitConfirm(false)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Back to Test
                  </button>
                  <button
                    id="confirm-submit-button"
                    onClick={handleSubmitAssessment}
                    disabled={isSubmitting}
                    className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-md transition"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Evaluating...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm & Submit</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 4: RESULT VIEW (/student/assessments/:assessmentId/result) */}
      {viewMode === 'result' && activeResult && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-6 sm:p-8 space-y-6 max-w-4xl mx-auto">
          {/* Header & Overall Score */}
          <div className="text-center space-y-3 pb-6 border-b border-slate-100">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto shadow-sm">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider font-bold text-indigo-600">
                Attempt #{activeResult.attemptNumber} Complete
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                {activeResult.assessmentTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Submitted on {new Date(activeResult.submittedAt).toLocaleDateString()} at{' '}
                {new Date(activeResult.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>

            {/* Score Big Display */}
            <div className="flex items-baseline justify-center space-x-1">
              <span className="text-5xl font-black text-indigo-600">
                {activeResult.overallScore}%
              </span>
            </div>

            <p className="text-xs font-semibold text-slate-600">
              {activeResult.correctAnswersCount} of {activeResult.totalQuestions} Questions Correct
            </p>

            {/* Critical Phase 2C Disclaimer Note */}
            <div className="p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-xl text-left max-w-xl mx-auto flex items-start space-x-2.5 text-xs text-indigo-950">
              <ShieldAlert className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-indigo-900 block">
                  Assessment Evidence Recorded · Status: ASSESSED
                </span>
                <span className="text-slate-600 leading-relaxed">
                  This score is recorded as objective assessment evidence in your canonical student skill profile. Note: Assessment evidence does <strong>not</strong> automatically set verified = true. Institutional verification requires proctored academic or industry certification.
                </span>
              </div>
            </div>
          </div>

          {/* Skill-Level Breakdown */}
          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider font-bold text-slate-500">
              Skill Competency Performance
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {activeResult.skillScores.map((scoreRec, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between"
                >
                  <div>
                    <span className="font-bold text-xs text-slate-900 block">
                      {scoreRec.skillName}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Earned {scoreRec.earnedPoints} of {scoreRec.totalPoints} pts
                      {scoreRec.weight ? ` · Weight: ${scoreRec.weight}%` : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-indigo-600 block">
                      {scoreRec.score}%
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      Benchmark Score
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Question-Level Feedback (Summary Only - Never leaks answer keys) */}
          {activeResult.questionResults && activeResult.questionResults.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-xs uppercase tracking-wider font-bold text-slate-500">
                Question Performance Summary
              </h3>
              <div className="space-y-2.5">
                {activeResult.questionResults.map((qr, qIdx) => (
                  <div
                    key={qr.questionId}
                    className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                      qr.isCorrect
                        ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-start space-x-2.5">
                      {qr.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-bold">
                          Question {qIdx + 1} ({qr.skillName})
                        </span>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {qr.selectedAnswer >= 0
                            ? `Selected Option #${qr.selectedAnswer + 1}`
                            : 'Unattempted'}
                          {' · '}
                          {qr.isCorrect ? 'Correct' : 'Incorrect'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right whitespace-nowrap font-semibold">
                      <span>
                        {qr.pointsEarned} / {qr.pointsPossible} pts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => navigateTo('history')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              View Assessment History
            </button>

            <div className="flex items-center space-x-2">
              {onNavigateRoute && (
                <button
                  onClick={() => onNavigateRoute('/student/profile')}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs transition"
                >
                  View in My Profile
                </button>
              )}
              {activeAssessment && (
                <button
                  onClick={() => handleSelectAssessment(activeAssessment)}
                  className="flex items-center space-x-1 px-4 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retake Test</span>
                </button>
              )}
              <button
                onClick={() => {
                  navigateTo('catalog');
                  setActiveAssessment(null);
                  setActiveResult(null);
                }}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-sm"
              >
                Back to Assessments
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 5: ASSESSMENT HISTORY (/student/assessment-history) */}
      {viewMode === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                My Assessment History & Audit Records
              </h3>
              <p className="text-xs text-slate-500">
                Official attempts and evaluated competency benchmarks for {student.fullName}.
              </p>
            </div>
            <button
              onClick={() => navigateTo('catalog')}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Browse Catalog
            </button>
          </div>

          {myResults.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <History className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="font-bold text-slate-800 text-sm">No Attempt History</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Completed assessment scores will be logged here with immutable audit records and skill-level breakdowns.
              </p>
              <button
                onClick={() => navigateTo('catalog')}
                className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Take Your First Assessment
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3">Assessment</th>
                      <th className="px-5 py-3">Attempt</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Score</th>
                      <th className="px-5 py-3">Skill Competencies</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myResults.map((res) => (
                      <tr key={res.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-5 py-4 font-bold text-slate-900">
                          {res.assessmentTitle}
                        </td>
                        <td className="px-5 py-4">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            Attempt #{res.attemptNumber}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-slate-500 whitespace-nowrap">
                          {new Date(res.submittedAt).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-bold text-sm text-indigo-600">
                            {res.overallScore}%
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {res.skillScores.map((sk, idx) => (
                              <span
                                key={idx}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700"
                              >
                                {sk.skillName}: {sk.score}%
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <button
                            id={`inspect-result-${res.id}`}
                            onClick={() => {
                              setActiveResult(res);
                              navigateTo('result', res.assessmentId);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-xs transition"
                          >
                            Inspect Breakdown
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};


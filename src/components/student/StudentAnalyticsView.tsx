import React, { useState, useEffect } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Info,
  Layers,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Legend,
} from 'recharts';
import { StudentAnalyticsService } from '../../services/studentAnalyticsService';
import { AnalyticsService } from '../../services/analyticsService';
import { ReportMetadata, StudentAnalyticsPayload } from '../../types/analytics';
import { Student, UserRole } from '../../types/user';

interface StudentAnalyticsViewProps {
  student?: Student;
  studentId?: string;
  userRole?: UserRole;
  onNavigateToCareerTarget?: () => void;
  onNavigateToLearning?: () => void;
  onNavigateToApplications?: () => void;
  onNavigateToGuidance?: () => void;
  onNavigateToAssessments?: () => void;
}

const COLORS = {
  primary: '#2563eb',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
  purple: '#8b5cf6',
  indigo: '#6366f1',
  slate: '#64748b',
};

const PIE_COLORS = ['#10b981', '#3b82f6', '#94a3b8', '#f59e0b', '#ef4444', '#8b5cf6'];

export const StudentAnalyticsView: React.FC<StudentAnalyticsViewProps> = ({
  student,
  studentId,
  userRole = 'STUDENT',
  onNavigateToCareerTarget,
  onNavigateToLearning,
  onNavigateToApplications,
  onNavigateToGuidance,
  onNavigateToAssessments,
}) => {
  const targetStudentId = student?.uid || studentId;
  const [analytics, setAnalytics] = useState<StudentAnalyticsPayload | null>(null);
  const [selectedReportType, setSelectedReportType] = useState<'SKILL_DEVELOPMENT' | 'CAREER_PREPARATION' | 'APPLICATION_SUMMARY'>('SKILL_DEVELOPMENT');
  const [previewReport, setPreviewReport] = useState<ReportMetadata | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);

  useEffect(() => {
    try {
      const data = StudentAnalyticsService.getStudentAnalytics(targetStudentId, undefined, userRole);
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load student analytics:', err);
    }
  }, [targetStudentId, userRole]);

  if (!analytics) {
    return (
      <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="animate-pulse flex flex-col items-center">
          <div className="h-8 w-48 bg-slate-200 dark:bg-slate-700 rounded mb-4"></div>
          <div className="h-4 w-64 bg-slate-200 dark:bg-slate-700 rounded"></div>
        </div>
      </div>
    );
  }

  const handleGenerateReport = (type: 'SKILL_DEVELOPMENT' | 'CAREER_PREPARATION' | 'APPLICATION_SUMMARY') => {
    setSelectedReportType(type);
    const report = StudentAnalyticsService.generateReport(type, studentId, undefined, userRole);
    setPreviewReport(report);
    setShowReportModal(true);
  };

  const handleDownloadCSV = () => {
    if (!previewReport) return;
    const csv = StudentAnalyticsService.exportReportToCSV(previewReport);
    AnalyticsService.triggerCSVDownload(csv, `${previewReport.reportId}.csv`);
  };

  const appStatusData = Object.entries(analytics.applications.statusCounts)
    .filter(([_, count]) => count > 0)
    .map(([status, count]) => ({
      name: status.replace(/_/g, ' '),
      count,
    }));

  const learningData = analytics.learning.statusDistribution
    .filter((d) => d.count > 0)
    .map((d) => ({
      name: d.status.replace(/_/g, ' '),
      value: d.count,
    }));

  return (
    <div id="student-analytics-view" className="space-y-6">
      {/* Header with Title and Report Action */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Personal Progress & Skill Analytics
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              Verified Real Data
            </span>
          </div>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            Real-time analytics on skill masteries, learning progress, application pipeline, and placement milestones.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            id="btn-export-student-reports"
            onClick={() => handleGenerateReport(selectedReportType)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Generate & Export Report
          </button>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm relative group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Skills Profiled</span>
            <Award className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{analytics.metrics.totalSkills}</span>
            <span className="text-xs text-slate-500 font-medium">({analytics.metrics.verifiedSkills} verified)</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Avg Score: <strong className="text-slate-700 dark:text-slate-200">{analytics.metrics.averageSkillScore}%</strong>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Assessments</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{analytics.metrics.assessmentsCompleted}</span>
            <span className="text-xs text-slate-500 font-medium">completed</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Avg Score: <strong className="text-slate-700 dark:text-slate-200">{analytics.metrics.averageAssessmentScore}%</strong>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Applications</span>
            <Briefcase className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{analytics.metrics.activeApplications}</span>
            <span className="text-xs text-slate-500 font-medium">of {analytics.applications.totalSubmitted} total</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Selection Rate: <strong className="text-slate-700 dark:text-slate-200">{analytics.applications.selectionRate}%</strong>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Placement Offers</span>
            <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">{analytics.placements.totalOffers}</span>
            <span className="text-xs text-slate-500 font-medium">offers</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Accepted: <strong className="text-slate-700 dark:text-slate-200">{analytics.placements.accepted}</strong> | Joined: <strong className="text-slate-700 dark:text-slate-200">{analytics.placements.joined}</strong>
          </p>
        </div>
      </div>

      {/* Skills Profile & Skill Gap Requirement Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Skill Score Distribution */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Profiled Skills Distribution</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Individual skill proficiency scores (%)</p>
            </div>
          </div>

          {analytics.skills.distribution.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              No skills added yet. Complete your profile or take assessments to populate this chart.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.skills.distribution} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="skill" tick={{ fontSize: 11 }} width={90} />
                  <Tooltip
                    formatter={(val: any) => [`${val}%`, 'Proficiency Score']}
                    contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="score" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Skill Gap Analysis vs Target Requirement */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Skill Gap Breakdown</h2>
              {analytics.skills.hasActiveRequirementSource && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-medium">
                  {analytics.skills.requirementSourceLabel}
                </span>
              )}
            </div>

            {!analytics.skills.hasActiveRequirementSource ? (
              <div className="p-6 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center my-auto">
                <Info className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Requirement Baseline Needed
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                  Skill gap analysis requires an active career target or target opportunity requirements to compute gaps accurately without fabricating baselines.
                </p>
                {onNavigateToCareerTarget && (
                  <button
                    onClick={onNavigateToCareerTarget}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <Target className="w-3.5 h-3.5" />
                    Select Career Target
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                    <span>Strong Skills ({analytics.skills.categoryBreakdown.strong.length})</span>
                    <span>Ready</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analytics.skills.categoryBreakdown.strong.length === 0 ? (
                      <span className="text-xs text-slate-400">None</span>
                    ) : (
                      analytics.skills.categoryBreakdown.strong.map((s) => (
                        <span
                          key={s.name}
                          className="px-2 py-0.5 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 rounded text-xs border border-emerald-200 dark:border-emerald-800 font-medium"
                        >
                          {s.name} ({s.score}%)
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    <span>Needs Improvement ({analytics.skills.categoryBreakdown.needsImprovement.length})</span>
                    <span>Actionable</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analytics.skills.categoryBreakdown.needsImprovement.length === 0 ? (
                      <span className="text-xs text-slate-400">None</span>
                    ) : (
                      analytics.skills.categoryBreakdown.needsImprovement.map((s) => (
                        <span
                          key={s.name}
                          className="px-2 py-0.5 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 rounded text-xs border border-amber-200 dark:border-amber-800 font-medium"
                        >
                          {s.name} ({s.score}%)
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-rose-700 dark:text-rose-400 mb-1">
                    <span>Major Gaps ({analytics.skills.categoryBreakdown.majorGap.length})</span>
                    <span>Priority Learning</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analytics.skills.categoryBreakdown.majorGap.length === 0 ? (
                      <span className="text-xs text-slate-400">None</span>
                    ) : (
                      analytics.skills.categoryBreakdown.majorGap.map((s) => (
                        <span
                          key={s.name}
                          className="px-2 py-0.5 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 rounded text-xs border border-rose-200 dark:border-rose-800 font-medium"
                        >
                          {s.name} ({s.score}%)
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>Readiness: <strong>{analytics.careerTarget?.readinessScore || 0}%</strong></span>
            {onNavigateToLearning && (
              <button
                onClick={onNavigateToLearning}
                className="text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1 cursor-pointer"
              >
                Go to Learning Hub <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Learning & Application Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Learning Analytics */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Learning Activity & Modules</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Self-paced development ({analytics.learning.totalTimeSpentMinutes} total study minutes)
              </p>
            </div>
            <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>

          {learningData.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              No learning modules enrolled yet. Visit the Learning page to enroll in skill-building modules.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={learningData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {learningData.map((_, idx) => (
                        <Cell key={`cell-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">Completed Modules</span>
                  <strong className="text-emerald-600 dark:text-emerald-400">{analytics.learning.completed}</strong>
                </div>
                <div className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">In Progress</span>
                  <strong className="text-blue-600 dark:text-blue-400">{analytics.learning.inProgress}</strong>
                </div>
                <div className="flex justify-between p-2 rounded bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">Not Started</span>
                  <strong className="text-slate-600 dark:text-slate-400">{analytics.learning.notStarted}</strong>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  * Note: Learning module completion reflects skill development effort and is not a hiring guarantee.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Application Pipeline & Outcomes */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Application Pipeline</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {analytics.applications.totalSubmitted} total applications submitted
              </p>
            </div>
            {onNavigateToApplications && (
              <button
                onClick={onNavigateToApplications}
                className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 cursor-pointer"
              >
                View Applications <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>

          {appStatusData.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              No submitted applications recorded yet.
            </div>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={appStatusData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Selection Rate:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {analytics.applications.selectionRate}%
              </strong>{' '}
              ({analytics.metrics.selectedApplications} / {analytics.applications.totalSubmitted})
            </span>
            <span>
              Interviews:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {analytics.interviews.scheduled} scheduled
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Placement Records List if any */}
      {analytics.placements.totalOffers > 0 && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Placement & Internship Offers</h2>
            <span className="text-xs font-semibold px-2.5 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 rounded-full border border-emerald-200 dark:border-emerald-800">
              {analytics.placements.totalOffers} Total Offers
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase bg-slate-50 dark:bg-slate-800/50 text-slate-500 border-y border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Role Title</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Offer Date</th>
                  <th className="py-3 px-4">Package / Stipend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {analytics.placements.offers.map((offer) => (
                  <tr key={offer.id}>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{offer.companyName}</td>
                    <td className="py-3 px-4">{offer.roleTitle}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {offer.placementType}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          offer.status === 'ACCEPTED' || offer.status === 'JOINED' || offer.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : offer.status === 'OFFERED'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                        }`}
                      >
                        {offer.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">{new Date(offer.offerDate).toLocaleDateString()}</td>
                    <td className="py-3 px-4">{offer.packageOrStipend || 'Competitive'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report Generation & Preview Modal */}
      {showReportModal && previewReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-lg">{previewReport.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{previewReport.scope} • Generated {new Date(previewReport.generatedAt).toLocaleString()}</p>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <div className="flex gap-2">
                {(['SKILL_DEVELOPMENT', 'CAREER_PREPARATION', 'APPLICATION_SUMMARY'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => handleGenerateReport(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedReportType === type
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {type.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>

              {previewReport.summaryNotes && (
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg text-xs text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {previewReport.summaryNotes}
                </div>
              )}

              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <tr>
                      {previewReport.dataHeaders.map((h, i) => (
                        <th key={i} className="py-2.5 px-3 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewReport.dataRows.length === 0 ? (
                      <tr>
                        <td colSpan={previewReport.dataHeaders.length} className="py-4 text-center text-slate-400">
                          No records match this report scope.
                        </td>
                      </tr>
                    ) : (
                      previewReport.dataRows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((val, cIdx) => (
                            <td key={cIdx} className="py-2 px-3 text-slate-700 dark:text-slate-300">
                              {String(val)}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3 bg-slate-50 dark:bg-slate-800/40">
              <button
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl cursor-pointer"
              >
                Close
              </button>
              <button
                id="btn-download-student-csv"
                onClick={handleDownloadCSV}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

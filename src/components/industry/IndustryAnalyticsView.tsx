import React, { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  Briefcase,
  Users,
  CheckCircle,
  FileSpreadsheet,
  Download,
  Calendar,
  Building2,
  TrendingUp,
  Award,
  Layers,
  MapPin,
  ChevronRight,
} from 'lucide-react';
import { IndustryAnalyticsService } from '../../services/industryAnalyticsService';
import { AnalyticsService } from '../../services/analyticsService';
import { IndustryAnalyticsPayload, ReportMetadata } from '../../types/analytics';
import { UserRole } from '../../types/user';

interface IndustryAnalyticsViewProps {
  industryId?: string;
  userRole?: UserRole;
  onNavigateToOpportunities?: () => void;
  onNavigateToRecruitment?: () => void;
}

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#6366f1'];

export const IndustryAnalyticsView: React.FC<IndustryAnalyticsViewProps> = ({
  industryId,
  userRole = 'INDUSTRY',
  onNavigateToOpportunities,
  onNavigateToRecruitment,
}) => {
  const [analytics, setAnalytics] = useState<IndustryAnalyticsPayload | null>(null);
  const [selectedReportType, setSelectedReportType] = useState<'RECRUITMENT_ACTIVITY' | 'SKILL_DEMAND'>('RECRUITMENT_ACTIVITY');
  const [previewReport, setPreviewReport] = useState<ReportMetadata | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);

  useEffect(() => {
    try {
      const data = IndustryAnalyticsService.getIndustryAnalytics(industryId, userRole);
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load industry analytics:', err);
    }
  }, [industryId, userRole]);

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

  const handleGenerateReport = (type: 'RECRUITMENT_ACTIVITY' | 'SKILL_DEMAND') => {
    setSelectedReportType(type);
    const report = IndustryAnalyticsService.generateReport(type, industryId, userRole);
    setPreviewReport(report);
    setShowReportModal(true);
  };

  const handleDownloadCSV = () => {
    if (!previewReport) return;
    const csv = IndustryAnalyticsService.exportReportToCSV(previewReport);
    AnalyticsService.triggerCSVDownload(csv, `${previewReport.reportId}.csv`);
  };

  const workModeData = analytics.opportunityBreakdown.byWorkMode.map((w) => ({
    name: w.workMode.replace(/_/g, ' '),
    value: w.count,
  }));

  const oppTypeData = analytics.opportunityBreakdown.byType.map((t) => ({
    name: t.type,
    value: t.count,
  }));

  return (
    <div id="industry-analytics-view" className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Enterprise Recruitment Intelligence & Talent Pipeline
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              {analytics.companyName}
            </span>
          </div>
          <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
            Real data analytics on opportunity postings, applicant funnel velocity, skill demand metrics, and placement completions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            id="btn-export-industry-reports"
            onClick={() => handleGenerateReport(selectedReportType)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Generate & Export Report
          </button>
        </div>
      </div>

      {/* Top Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Published Postings</span>
            <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.overview.publishedOpportunities}
            </span>
            <span className="text-xs text-slate-500 font-medium">active</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Drafts: {analytics.overview.draftOpportunities} | Closed: {analytics.overview.closedOpportunities}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Applications Received</span>
            <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.overview.totalApplicationsReceived}
            </span>
            <span className="text-xs text-slate-500 font-medium">candidates</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Under Review: {analytics.overview.applicationsUnderReview} | Shortlisted: {analytics.overview.shortlistedCandidates}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Interviews</span>
            <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.overview.interviewsScheduled}
            </span>
            <span className="text-xs text-slate-500 font-medium">scheduled</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Completed: {analytics.overview.interviewsCompleted} | Selected: {analytics.overview.selectedCandidates}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Placement Offers</span>
            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.overview.placementOffersExtended}
            </span>
            <span className="text-xs text-slate-500 font-medium">extended</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Accepted: {analytics.overview.placementOffersAccepted} | Joined: {analytics.overview.joinedPlacements}
          </p>
        </div>
      </div>

      {/* Recruitment Funnel Stages */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Candidate Recruitment Funnel</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              End-to-end recruitment stage conversion based on verified applicant statuses
            </p>
          </div>
          {onNavigateToRecruitment && (
            <button
              onClick={onNavigateToRecruitment}
              className="text-xs text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-1 cursor-pointer"
            >
              Open Recruitment Hub <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {analytics.recruitmentFunnel.map((stage, idx) => (
            <div
              key={stage.stage}
              className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Stage {idx + 1}</span>
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{stage.stage}</h3>
              </div>
              <div className="mt-3">
                <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{stage.count}</span>
                <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{stage.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Skill Demand vs Opportunity Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Skill Demand from Published Opportunities */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Enterprise Skill Demand</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Skills required by your active published opportunity postings
              </p>
            </div>
            <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>

          {analytics.skillDemand.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              No published opportunities with skill requirements found. Publish an opportunity with required skills to view demand analytics.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.skillDemand.slice(0, 8)} margin={{ top: 5, right: 20, left: -10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="skill" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val: any, name: any) => [
                      val,
                      name === 'requiredOpportunitiesCount' ? 'Required by # of Postings' : 'Avg Req Score (%)',
                    ]}
                    contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="requiredOpportunitiesCount" fill="#6366f1" name="Postings Requiring Skill" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Workplace Mode & Type Breakdown */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Posting Formats & Work Mode</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Distribution across active portfolio</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <span className="text-xs text-slate-500 font-medium">Work Modes</span>
                <div className="mt-2 space-y-1">
                  {analytics.opportunityBreakdown.byWorkMode.map((w) => (
                    <div key={w.workMode} className="flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300 capitalize">{w.workMode.toLowerCase()}</span>
                      <strong className="text-slate-900 dark:text-white">{w.count}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <span className="text-xs text-slate-500 font-medium">Opportunity Types</span>
                <div className="mt-2 space-y-1">
                  {analytics.opportunityBreakdown.byType.map((t) => (
                    <div key={t.type} className="flex justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300 capitalize">{t.type.toLowerCase()}</span>
                      <strong className="text-slate-900 dark:text-white">{t.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
              <span className="text-xs text-slate-500 font-medium">Top Locations</span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {analytics.opportunityBreakdown.byLocation.length === 0 ? (
                  <span className="text-xs text-slate-400">None specified</span>
                ) : (
                  analytics.opportunityBreakdown.byLocation.map((loc) => (
                    <span
                      key={loc.location}
                      className="px-2 py-0.5 bg-white dark:bg-slate-900 rounded text-xs border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1"
                    >
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {loc.location} ({loc.count})
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Report Generation & Modal */}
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
                {(['RECRUITMENT_ACTIVITY', 'SKILL_DEMAND'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => handleGenerateReport(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedReportType === type
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {type.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>

              {previewReport.summaryNotes && (
                <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 rounded-lg text-xs text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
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
                id="btn-download-industry-csv"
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

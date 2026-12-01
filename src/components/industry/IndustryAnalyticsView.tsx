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

const PIE_COLORS = ['#1457D9', '#059669', '#D97706', '#20BDF3', '#4B5F7B', '#0284C7'];

export const IndustryAnalyticsView: React.FC<IndustryAnalyticsViewProps> = ({
 industryId,
 userRole = 'INDUSTRY',
 onNavigateToOpportunities,
 onNavigateToRecruitment,
}) => {
 const [analytics, setAnalytics] = useState<IndustryAnalyticsPayload | null>(null);
 const [loadError, setLoadError] = useState<string | null>(null);
 const [selectedReportType, setSelectedReportType] = useState<'RECRUITMENT_ACTIVITY' | 'SKILL_DEMAND'>('RECRUITMENT_ACTIVITY');
 const [previewReport, setPreviewReport] = useState<ReportMetadata | null>(null);
 const [showReportModal, setShowReportModal] = useState(false);

 useEffect(() => {
 setLoadError(null);
 try {
 const data = IndustryAnalyticsService.getIndustryAnalytics(industryId, userRole);
 setAnalytics(data);
 } catch (err: any) {
 console.error('Failed to load industry analytics:', err);
 setLoadError(err?.message || 'Unable to load recruitment analytics.');
 }
 }, [industryId, userRole]);

 if (loadError) {
 return (
 <div role="alert" className="p-6 text-center bg-white rounded-lg border border-rose-200 space-y-2">
 <p className="text-sm font-semibold text-[#15243D]">Unable to load talent analytics</p>
 <p className="text-xs text-[#52627A]">{loadError}</p>
 </div>
 );
 }

 if (!analytics) {
 return (
 <div className="p-8 text-center bg-white rounded-lg border border-[#DBE8F7]">
 <p className="text-sm font-medium text-[#52627A]">Loading analytics...</p>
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
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
 <div>
 <div className="flex items-center gap-2">
 <h1 className="text-2xl font-bold text-[#15243D] tracking-tight">
 Enterprise Recruitment Intelligence & Talent Pipeline
 </h1>
 <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7] ">
 {analytics.companyName}
 </span>
 </div>
 <p className="text-[#52627A] text-sm mt-1">
 Real data analytics on opportunity postings, applicant funnel velocity, skill demand metrics, and placement completions.
 </p>
 </div>

 <div className="flex items-center gap-3">
 <button
 id="btn-export-industry-reports"
 onClick={() => handleGenerateReport(selectedReportType)}
 className="inline-flex items-center gap-2 px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white text-sm font-semibold rounded-md shadow-xs transition-colors cursor-pointer"
 >
 <FileSpreadsheet className="w-4 h-4" />
 Generate & Export Report
 </button>
 </div>
 </div>

 {/* Top Metrics Grid */}
 <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Published Postings</span>
 <Briefcase className="w-4 h-4 text-[#1457D9] " />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">
 {analytics.overview.publishedOpportunities}
 </span>
 <span className="text-xs text-[#52627A] font-medium">active</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Drafts: {analytics.overview.draftOpportunities} | Closed: {analytics.overview.closedOpportunities}
 </p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Applications Received</span>
 <Users className="w-4 h-4 text-blue-600 " />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">
 {analytics.overview.totalApplicationsReceived}
 </span>
 <span className="text-xs text-[#52627A] font-medium">candidates</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Under Review: {analytics.overview.applicationsUnderReview} | Shortlisted: {analytics.overview.shortlistedCandidates}
 </p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Interviews</span>
 <Calendar className="w-4 h-4 text-amber-600 " />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">
 {analytics.overview.interviewsScheduled}
 </span>
 <span className="text-xs text-[#52627A] font-medium">scheduled</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Completed: {analytics.overview.interviewsCompleted} | Selected: {analytics.overview.selectedCandidates}
 </p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Placement Offers</span>
 <CheckCircle className="w-4 h-4 text-emerald-600 " />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">
 {analytics.overview.placementOffersExtended}
 </span>
 <span className="text-xs text-[#52627A] font-medium">extended</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Accepted: {analytics.overview.placementOffersAccepted} | Joined: {analytics.overview.joinedPlacements}
 </p>
 </div>
 </div>

 {/* Recruitment Funnel Stages */}
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between mb-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D] ">Candidate Recruitment Funnel</h2>
 <p className="text-xs text-[#52627A] ">
 End-to-end recruitment stage conversion based on verified applicant statuses
 </p>
 </div>
 {onNavigateToRecruitment && (
 <button
 onClick={onNavigateToRecruitment}
 className="text-xs text-[#1457D9] hover:text-[#1457D9] font-semibold flex items-center gap-1 cursor-pointer"
 >
 Open Recruitment Hub <ChevronRight className="w-3 h-3" />
 </button>
 )}
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
 {analytics.recruitmentFunnel.map((stage, idx) => (
 <div
 key={stage.stage}
 className="p-3 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7] flex flex-col justify-between"
 >
 <div>
 <span className="text-[10px] uppercase font-bold tracking-wider text-[#52627A]">Stage {idx + 1}</span>
 <h3 className="text-xs font-semibold text-[#15243D] mt-0.5">{stage.stage}</h3>
 </div>
 <div className="mt-3">
 <span className="text-xl font-bold text-[#1457D9] ">{stage.count}</span>
 <p className="text-[10px] text-[#52627A] mt-0.5 line-clamp-2">{stage.description}</p>
 </div>
 </div>
 ))}
 </div>
 </div>

 {/* Skill Demand vs Opportunity Breakdowns */}
 <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
 {/* Left: Skill Demand from Published Opportunities */}
 <div className="lg:col-span-7 bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between mb-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D] ">Enterprise Skill Demand</h2>
 <p className="text-xs text-[#52627A] ">
 Skills required by your active published opportunity postings
 </p>
 </div>
 <Award className="w-5 h-5 text-[#1457D9] " />
 </div>

 {analytics.skillDemand.length === 0 ? (
 <div className="p-8 text-center text-[#52627A] text-sm">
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
 <div className="lg:col-span-5 bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between mb-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D] ">Posting Formats & Work Mode</h2>
 <p className="text-xs text-[#52627A] ">Distribution across active portfolio</p>
 </div>
 </div>

 <div className="space-y-4">
 <div className="grid grid-cols-2 gap-3">
 <div className="p-3 bg-[#F8FBFE] rounded-lg">
 <span className="text-xs text-[#52627A] font-medium">Work Modes</span>
 <div className="mt-2 space-y-1">
 {analytics.opportunityBreakdown.byWorkMode.map((w) => (
 <div key={w.workMode} className="flex justify-between text-xs">
 <span className="text-[#52627A] capitalize">{w.workMode.toLowerCase()}</span>
 <strong className="text-[#15243D] ">{w.count}</strong>
 </div>
 ))}
 </div>
 </div>

 <div className="p-3 bg-[#F8FBFE] rounded-lg">
 <span className="text-xs text-[#52627A] font-medium">Opportunity Types</span>
 <div className="mt-2 space-y-1">
 {analytics.opportunityBreakdown.byType.map((t) => (
 <div key={t.type} className="flex justify-between text-xs">
 <span className="text-[#52627A] capitalize">{t.type.toLowerCase()}</span>
 <strong className="text-[#15243D] ">{t.count}</strong>
 </div>
 ))}
 </div>
 </div>
 </div>

 <div className="p-3 bg-[#F8FBFE] rounded-lg">
 <span className="text-xs text-[#52627A] font-medium">Top Locations</span>
 <div className="mt-2 flex flex-wrap gap-1.5">
 {analytics.opportunityBreakdown.byLocation.length === 0 ? (
 <span className="text-xs text-[#52627A]">None specified</span>
 ) : (
 analytics.opportunityBreakdown.byLocation.map((loc) => (
 <span
 key={loc.location}
 className="px-2 py-0.5 bg-white rounded text-xs border border-[#DBE8F7] text-[#15243D] flex items-center gap-1"
 >
 <MapPin className="w-3 h-3 text-[#52627A]" />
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
 <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
 <div className="bg-white rounded-lg max-w-2xl w-full border border-[#DBE8F7] shadow-md overflow-hidden flex flex-col max-h-[85vh]">
 <div className="p-5 border-b border-[#DBE8F7] flex items-center justify-between">
 <div>
 <h3 className="font-bold text-[#15243D] text-lg">{previewReport.title}</h3>
 <p className="text-xs text-[#52627A] ">{previewReport.scope} • Generated {new Date(previewReport.generatedAt).toLocaleString()}</p>
 </div>
 <button
 onClick={() => setShowReportModal(false)}
 className="text-[#52627A] hover:text-[#52627A] :text-slate-200 text-lg font-bold cursor-pointer"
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
 ? 'bg-[#1457D9] text-white'
 : 'bg-slate-100 text-[#15243D] hover:bg-slate-200'
 }`}
 >
 {type.replace(/_/g, ' ')}
 </button>
 ))}
 </div>

 {previewReport.summaryNotes && (
 <div className="p-3 bg-[#EAF4FF] rounded-lg text-xs text-[#1457D9] border border-[#DBE8F7] ">
 {previewReport.summaryNotes}
 </div>
 )}

 <div className="border border-[#DBE8F7] rounded-lg overflow-x-auto">
 <table className="w-full text-left text-xs">
 <thead className="bg-[#F8FBFE] text-[#52627A] ">
 <tr>
 {previewReport.dataHeaders.map((h, i) => (
 <th key={i} className="py-2.5 px-3 font-semibold">
 {h}
 </th>
 ))}
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100 ">
 {previewReport.dataRows.length === 0 ? (
 <tr>
 <td colSpan={previewReport.dataHeaders.length} className="py-4 text-center text-[#52627A]">
 No records match this report scope.
 </td>
 </tr>
 ) : (
 previewReport.dataRows.map((row, rIdx) => (
 <tr key={rIdx}>
 {row.map((val, cIdx) => (
 <td key={cIdx} className="py-2 px-3 text-[#15243D] ">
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

 <div className="p-4 border-t border-[#DBE8F7] flex justify-end gap-3 bg-[#F8FBFE] ">
 <button
 onClick={() => setShowReportModal(false)}
 className="px-4 py-2 text-xs font-semibold text-[#15243D] hover:bg-slate-200 :bg-slate-700 rounded-lg cursor-pointer"
 >
 Close
 </button>
 <button
 id="btn-download-industry-csv"
 onClick={handleDownloadCSV}
 className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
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

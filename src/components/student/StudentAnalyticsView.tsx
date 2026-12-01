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
 purple: '#1457D9',
 indigo: '#1457D9',
 slate: '#64748b',
};

const PIE_COLORS = ['#059669', '#1457D9', '#52627A', '#D97706', '#20BDF3', '#4B5F7B'];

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
 const [loadError, setLoadError] = useState<string | null>(null);
 const [selectedReportType, setSelectedReportType] = useState<'SKILL_DEVELOPMENT' | 'CAREER_PREPARATION' | 'APPLICATION_SUMMARY'>('SKILL_DEVELOPMENT');
 const [previewReport, setPreviewReport] = useState<ReportMetadata | null>(null);
 const [showReportModal, setShowReportModal] = useState(false);
 const [activeTooltip, setActiveTooltip] = useState<string | null>(null);

 useEffect(() => {
 if (!targetStudentId) return;
 setLoadError(null);
 try {
 const data = StudentAnalyticsService.getStudentAnalytics(targetStudentId, undefined, userRole);
 setAnalytics(data);
 } catch (err: any) {
 console.error('Failed to load student analytics:', err);
 setLoadError(err?.message || 'Unable to load personal analytics. Please retry later.');
 }
 }, [targetStudentId, student?.updatedAt, userRole]);

 if (loadError) {
 return (
 <div role="alert" className="p-6 text-center bg-white rounded-lg border border-rose-200 space-y-2">
 <p className="text-sm font-semibold text-[#15243D]">Unable to load analytics</p>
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

 const handleGenerateReport = (type: 'SKILL_DEVELOPMENT' | 'CAREER_PREPARATION' | 'APPLICATION_SUMMARY') => {
 setSelectedReportType(type);
 const report = StudentAnalyticsService.generateReport(type, targetStudentId, undefined, userRole);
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
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
 <div>
 <div className="flex items-center gap-2">
 <h1 className="text-2xl font-bold text-[#15243D] tracking-tight">
 Personal Progress & Skill Analytics
 </h1>
 <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 ">
 Verified Real Data
 </span>
 </div>
 <p className="text-[#52627A] text-sm mt-1">
 Real-time analytics on skill masteries, learning progress, application pipeline, and placement milestones.
 </p>
 </div>

 <div className="flex items-center gap-3">
 <button
 id="btn-export-student-reports"
 onClick={() => handleGenerateReport(selectedReportType)}
 className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
 >
 <FileSpreadsheet className="w-4 h-4" />
 Generate & Export Report
 </button>
 </div>
 </div>

 {/* Top Metric Cards */}
 <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs relative group">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Total Skills Profiled</span>
 <Award className="w-4 h-4 text-blue-600 " />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">{analytics.metrics.totalSkills}</span>
 <span className="text-xs text-[#52627A] font-medium">({analytics.metrics.verifiedSkills} verified)</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Avg Score: <strong className="text-[#15243D] ">{analytics.metrics.averageSkillScore}%</strong>
 </p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Assessments</span>
 <CheckCircle2 className="w-4 h-4 text-emerald-600 " />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">{analytics.metrics.assessmentsCompleted}</span>
 <span className="text-xs text-[#52627A] font-medium">completed</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Avg Score: <strong className="text-[#15243D] ">{analytics.metrics.averageAssessmentScore}%</strong>
 </p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Active Applications</span>
 <Briefcase className="w-4 h-4 text-amber-600 " />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">{analytics.metrics.activeApplications}</span>
 <span className="text-xs text-[#52627A] font-medium">of {analytics.applications.totalSubmitted} total</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Selection Rate: <strong className="text-[#15243D] ">{analytics.applications.selectionRate}%</strong>
 </p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between">
 <span className="text-xs font-medium text-[#52627A] ">Placement Offers</span>
 <Award className="w-4 h-4 text-[#1457D9]" />
 </div>
 <div className="mt-2 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D] ">{analytics.placements.totalOffers}</span>
 <span className="text-xs text-[#52627A] font-medium">offers</span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Accepted: <strong className="text-[#15243D] ">{analytics.placements.accepted}</strong> | Joined: <strong className="text-[#15243D] ">{analytics.placements.joined}</strong>
 </p>
 </div>
 </div>

 {/* Skills Profile & Skill Gap Requirement Section */}
 <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
 {/* Left: Skill Score Distribution */}
 <div className="lg:col-span-7 bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between mb-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D] ">Profiled Skills Distribution</h2>
 <p className="text-xs text-[#52627A] ">Individual skill proficiency scores (%)</p>
 </div>
 </div>

 {analytics.skills.distribution.length === 0 ? (
 <div className="p-8 text-center text-[#52627A] text-sm">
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
 <div className="lg:col-span-5 bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col justify-between">
 <div>
 <div className="flex items-center justify-between mb-3">
 <h2 className="text-lg font-bold text-[#15243D] ">Skill Gap Breakdown</h2>
 {analytics.skills.hasActiveRequirementSource && (
 <span className="text-xs px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
 {analytics.skills.requirementSourceLabel}
 </span>
 )}
 </div>

 {!analytics.skills.hasActiveRequirementSource ? (
 <div className="p-6 bg-[#F8FBFE] rounded-lg border border-dashed border-slate-300 text-center my-auto">
 <Info className="w-8 h-8 text-[#52627A] mx-auto mb-2" />
 <h3 className="text-sm font-semibold text-[#15243D] ">
 Requirement Baseline Needed
 </h3>
 <p className="text-xs text-[#52627A] mt-1 max-w-xs mx-auto">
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
 <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 mb-1">
 <span>Strong Skills ({analytics.skills.categoryBreakdown.strong.length})</span>
 <span>Ready</span>
 </div>
 <div className="flex flex-wrap gap-1.5">
 {analytics.skills.categoryBreakdown.strong.length === 0 ? (
 <span className="text-xs text-[#52627A]">None</span>
 ) : (
 analytics.skills.categoryBreakdown.strong.map((s) => (
 <span
 key={s.name}
 className="px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded text-xs border border-emerald-200 font-medium"
 >
 {s.name} ({s.score}%)
 </span>
 ))
 )}
 </div>
 </div>

 <div>
 <div className="flex items-center justify-between text-xs font-semibold text-amber-700 mb-1">
 <span>Needs Improvement ({analytics.skills.categoryBreakdown.needsImprovement.length})</span>
 <span>Actionable</span>
 </div>
 <div className="flex flex-wrap gap-1.5">
 {analytics.skills.categoryBreakdown.needsImprovement.length === 0 ? (
 <span className="text-xs text-[#52627A]">None</span>
 ) : (
 analytics.skills.categoryBreakdown.needsImprovement.map((s) => (
 <span
 key={s.name}
 className="px-2 py-0.5 bg-amber-50 text-amber-800 rounded text-xs border border-amber-200 font-medium"
 >
 {s.name} ({s.score}%)
 </span>
 ))
 )}
 </div>
 </div>

 <div>
 <div className="flex items-center justify-between text-xs font-semibold text-rose-700 mb-1">
 <span>Major Gaps ({analytics.skills.categoryBreakdown.majorGap.length})</span>
 <span>Priority Learning</span>
 </div>
 <div className="flex flex-wrap gap-1.5">
 {analytics.skills.categoryBreakdown.majorGap.length === 0 ? (
 <span className="text-xs text-[#52627A]">None</span>
 ) : (
 analytics.skills.categoryBreakdown.majorGap.map((s) => (
 <span
 key={s.name}
 className="px-2 py-0.5 bg-rose-50 text-rose-800 rounded text-xs border border-rose-200 font-medium"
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

 <div className="mt-4 pt-3 border-t border-[#DBE8F7] flex items-center justify-between text-xs text-[#52627A]">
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
 <div className="lg:col-span-6 bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between mb-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D] ">Learning Activity & Modules</h2>
 <p className="text-xs text-[#52627A] ">
 Self-paced development ({analytics.learning.totalTimeSpentMinutes} total study minutes)
 </p>
 </div>
 <BookOpen className="w-5 h-5 text-[#1457D9] " />
 </div>

 {learningData.length === 0 ? (
 <div className="p-8 text-center text-[#52627A] text-sm">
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
 <div className="flex justify-between p-2 rounded bg-[#F8FBFE] ">
 <span className="text-[#52627A] ">Completed Modules</span>
 <strong className="text-emerald-600 ">{analytics.learning.completed}</strong>
 </div>
 <div className="flex justify-between p-2 rounded bg-[#F8FBFE] ">
 <span className="text-[#52627A] ">In Progress</span>
 <strong className="text-blue-600 ">{analytics.learning.inProgress}</strong>
 </div>
 <div className="flex justify-between p-2 rounded bg-[#F8FBFE] ">
 <span className="text-[#52627A] ">Not Started</span>
 <strong className="text-[#52627A] ">{analytics.learning.notStarted}</strong>
 </div>
 <p className="text-[11px] text-[#52627A] mt-2">
 * Note: Learning module completion reflects skill development effort and is not a hiring guarantee.
 </p>
 </div>
 </div>
 )}
 </div>

 {/* Application Pipeline & Outcomes */}
 <div className="lg:col-span-6 bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between mb-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D] ">Application Pipeline</h2>
 <p className="text-xs text-[#52627A] ">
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
 <div className="p-8 text-center text-[#52627A] text-sm">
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

 <div className="mt-4 pt-3 border-t border-[#DBE8F7] flex items-center justify-between text-xs text-[#52627A]">
 <span>
 Selection Rate:{' '}
 <strong className="text-[#15243D] ">
 {analytics.applications.selectionRate}%
 </strong>{' '}
 ({analytics.metrics.selectedApplications} / {analytics.applications.totalSubmitted})
 </span>
 <span>
 Interviews:{' '}
 <strong className="text-[#15243D] ">
 {analytics.interviews.scheduled} scheduled
 </strong>
 </span>
 </div>
 </div>
 </div>

 {/* Placement Records List if any */}
 {analytics.placements.totalOffers > 0 && (
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] shadow-2xs">
 <div className="flex items-center justify-between mb-4">
 <h2 className="text-lg font-bold text-[#15243D] ">Placement & Internship Offers</h2>
 <span className="text-xs font-semibold px-2.5 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-200 ">
 {analytics.placements.totalOffers} Total Offers
 </span>
 </div>

 <div className="overflow-x-auto">
 <table className="w-full text-left text-sm">
 <thead className="text-xs uppercase bg-[#F8FBFE] text-[#52627A] border-y border-[#DBE8F7] ">
 <tr>
 <th className="py-3 px-4">Company</th>
 <th className="py-3 px-4">Role Title</th>
 <th className="py-3 px-4">Type</th>
 <th className="py-3 px-4">Status</th>
 <th className="py-3 px-4">Offer Date</th>
 <th className="py-3 px-4">Package / Stipend</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100 text-[#15243D] ">
 {analytics.placements.offers.map((offer) => (
 <tr key={offer.id}>
 <td className="py-3 px-4 font-semibold text-[#15243D] ">{offer.companyName}</td>
 <td className="py-3 px-4">{offer.roleTitle}</td>
 <td className="py-3 px-4">
 <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-[#15243D] ">
 {offer.placementType}
 </span>
 </td>
 <td className="py-3 px-4">
 <span
 className={`px-2 py-0.5 rounded text-xs font-semibold ${
 offer.status === 'ACCEPTED' || offer.status === 'JOINED' || offer.status === 'COMPLETED'
 ? 'bg-emerald-50 text-emerald-700 '
 : offer.status === 'OFFERED'
 ? 'bg-blue-50 text-blue-700 '
 : 'bg-rose-50 text-rose-700 '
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
 {(['SKILL_DEVELOPMENT', 'CAREER_PREPARATION', 'APPLICATION_SUMMARY'] as const).map((type) => (
 <button
 key={type}
 onClick={() => handleGenerateReport(type)}
 className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
 selectedReportType === type
 ? 'bg-blue-600 text-white'
 : 'bg-slate-100 text-[#15243D] hover:bg-slate-200'
 }`}
 >
 {type.replace(/_/g, ' ')}
 </button>
 ))}
 </div>

 {previewReport.summaryNotes && (
 <div className="p-3 bg-blue-50 rounded-lg text-xs text-blue-800 border border-blue-200 ">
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
 id="btn-download-student-csv"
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

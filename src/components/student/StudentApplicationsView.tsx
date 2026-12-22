import React, { useState } from 'react';
import {
 AlertCircle,
 ArrowRight,
  Award,
 Briefcase,
 Calendar,
 CheckCircle2,
 Clock,
 ExternalLink,
 Eye,
 FileText,
 HelpCircle,
 MapPin,
 RefreshCw,
 ShieldAlert,
 ShieldCheck,
 Trash2,
 X,
 XCircle,
} from 'lucide-react';
import { Application, ApplicationStatus } from '../../types/application';
import { ApplicationService } from '../../services/applicationService';
import { StudentInterviewPlacementDetails } from './StudentInterviewPlacementDetails';
import { StatCard } from '../common/ui/StatCard';
import { Badge } from '../common/ui/Badge';
import { openProtectedStorageFile } from '../../lib/storageFileHelper';

interface StudentApplicationsViewProps {
 applications: Application[];
 onNavigateToOpportunities: () => void;
 onApplicationWithdrawn?: () => void;
}

export const StudentApplicationsView: React.FC<StudentApplicationsViewProps> = ({
 applications,
 onNavigateToOpportunities,
 onApplicationWithdrawn,
}) => {
 const [selectedApp, setSelectedApp] = useState<Application | null>(null);
 const [withdrawTargetApp, setWithdrawTargetApp] = useState<Application | null>(null);
 const [isWithdrawing, setIsWithdrawing] = useState(false);
 const [withdrawError, setWithdrawError] = useState<string | null>(null);
 const [withdrawSuccess, setWithdrawSuccess] = useState<string | null>(null);
 const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'DECIDED' | 'WITHDRAWN'>('ALL');

 const handleWithdrawConfirm = async () => {
 if (!withdrawTargetApp) return;

 setIsWithdrawing(true);
 setWithdrawError(null);
 try {
 await ApplicationService.withdrawApplication(withdrawTargetApp.id, undefined, withdrawTargetApp);
 setWithdrawSuccess(`Application for "${withdrawTargetApp.opportunityTitle}" has been withdrawn.`);
 setWithdrawTargetApp(null);
 if (selectedApp?.id === withdrawTargetApp.id) {
 setSelectedApp(null);
 }
 if (onApplicationWithdrawn) {
 onApplicationWithdrawn();
 }
 } catch (err: any) {
 console.error('[StudentApplicationsView] Withdrawal failed:', err);
 setWithdrawError(err.message || 'Unable to withdraw application. Please try again.');
 } finally {
 setIsWithdrawing(false);
 }
 };

 const filteredApplications = applications.filter((app) => {
 if (filterStatus === 'ACTIVE') {
 return ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW'].includes(app.status);
 }
 if (filterStatus === 'DECIDED') {
 return ['SELECTED', 'REJECTED'].includes(app.status);
 }
 if (filterStatus === 'WITHDRAWN') {
 return app.status === 'WITHDRAWN';
 }
 return true;
 });

 const getStatusBadge = (status: ApplicationStatus | string) => {
 switch (status) {
 case 'APPLIED':
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-[#EAF4FF] text-[#1457D9] border border-[#BFDBFE]">
 <Clock className="w-3 h-3 text-[#1457D9]" />
 <span>Applied</span>
 </span>
 );
 case 'UNDER_REVIEW':
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
 <RefreshCw className="w-3 h-3 text-blue-500 animate-spin" />
 <span>Under Review</span>
 </span>
 );
 case 'SHORTLISTED':
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
 <CheckCircle2 className="w-3 h-3 text-amber-500" />
 <span>Shortlisted</span>
 </span>
 );
 case 'INTERVIEW':
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-[#EFF6FF] text-[#1457D9] border border-[#BFDBFE]">
 <Calendar className="w-3 h-3 text-[#1457D9]" />
 <span>Interview Scheduled</span>
 </span>
 );
 case 'SELECTED':
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
 <CheckCircle2 className="w-3 h-3 text-emerald-600" />
 <span>Accepted</span>
 </span>
 );
 case 'REJECTED':
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
 <XCircle className="w-3 h-3 text-rose-500" />
 <span>Not Selected</span>
 </span>
 );
 case 'WITHDRAWN':
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-slate-100 text-slate-600 border border-[#DBE8F7]">
 <AlertCircle className="w-3 h-3 text-[#52627A]" />
 <span>Withdrawn</span>
 </span>
 );
 default:
 return (
 <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold bg-slate-100 text-[#15243D] border border-[#DBE8F7]">
 <span>{String(status).replace('_', ' ')}</span>
 </span>
 );
 }
 };

 return (
 <div className="space-y-4">
 {/* Header */}
 <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-[#DBE8F7] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
 <div>
 <div className="flex items-center space-x-2">
 <h1 className="text-xl font-bold text-[#15243D]">
 My Applications
 </h1>
 <span className="px-2.5 py-0.5 rounded bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7] text-xs font-semibold">
 {applications.length} Total
 </span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Track real-time status changes, deterministic match score snapshots, and application lifecycles.
 </p>
 </div>

 <button
 id="btn-find-more-matches"
 onClick={onNavigateToOpportunities}
 className="px-4 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white font-semibold text-xs transition flex items-center space-x-1.5 shadow-sm shrink-0"
 >
 <span>Find Opportunities</span>
 <ArrowRight className="w-3.5 h-3.5" />
 </button>
 </div>

 {/* Global Alerts */}
 {withdrawSuccess && (
 <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-start justify-between">
 <div className="flex items-center space-x-2">
 <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
 <span>{withdrawSuccess}</span>
 </div>
 <button
 onClick={() => setWithdrawSuccess(null)}
 className="text-emerald-600 hover:text-emerald-800"
 >
 <X className="w-4 h-4" />
 </button>
 </div>
 )}

 {withdrawError && (
 <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start justify-between">
 <div className="flex items-center space-x-2">
 <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
 <span>{withdrawError}</span>
 </div>
 <button
 onClick={() => setWithdrawError(null)}
 className="text-rose-600 hover:text-rose-800"
 >
 <X className="w-4 h-4" />
 </button>
 </div>
 )}

       {/* 4 Pipeline Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Total Applications"
          value={applications.length}
          icon={<Briefcase className="w-4 h-4 text-[#1457D9]" />}
          subtext="Total career submissions"
        />
        <StatCard
          label="Under Review"
          value={applications.filter((a) => a.status === 'UNDER_REVIEW' || a.status === 'APPLIED').length}
          icon={<Clock className="w-4 h-4 text-blue-600" />}
          badge={<Badge variant="blue" size="sm">Active</Badge>}
          subtext="Pending recruiter decision"
        />
        <StatCard
          label="Interviews & Shortlists"
          value={applications.filter((a) => a.status === 'SHORTLISTED' || a.status === 'INTERVIEW').length}
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
          badge={<Badge variant="emerald" size="sm">Pipeline</Badge>}
          subtext="Passed initial screening"
        />
        <StatCard
          label="Offers & Selected"
          value={applications.filter((a) => a.status === 'SELECTED').length}
          icon={<Award className="w-4 h-4 text-[#1457D9]" />}
          badge={<Badge variant="indigo" size="sm">Success</Badge>}
          subtext="Confirmed placements"
        />
      </div>

      {/* Filter Tabs */}
 {applications.length > 0 && (
 <div className="flex items-center space-x-2 border-b border-[#DBE8F7] pb-1.5 text-xs font-medium">
 <button
 onClick={() => setFilterStatus('ALL')}
 className={`px-3 py-1.5 rounded-lg transition ${
 filterStatus === 'ALL'
 ? 'bg-[#1457D9] text-white font-semibold'
 : 'text-[#4B5F7B] hover:bg-[#F1F6FC]'
 }`}
 >
 All ({applications.length})
 </button>
 <button
 onClick={() => setFilterStatus('ACTIVE')}
 className={`px-3 py-1.5 rounded-lg transition ${
 filterStatus === 'ACTIVE'
 ? 'bg-[#1457D9] text-white font-semibold'
 : 'text-[#4B5F7B] hover:bg-[#F1F6FC]'
 }`}
 >
 Active (
 {
 applications.filter((a) =>
 ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW'].includes(a.status)
 ).length
 }
 )
 </button>
 <button
 onClick={() => setFilterStatus('DECIDED')}
 className={`px-3 py-1.5 rounded-lg transition ${
 filterStatus === 'DECIDED'
 ? 'bg-[#1457D9] text-white font-semibold'
 : 'text-[#4B5F7B] hover:bg-[#F1F6FC]'
 }`}
 >
 Decided (
 {
 applications.filter((a) => ['SELECTED', 'REJECTED'].includes(a.status)).length
 }
 )
 </button>
 <button
 onClick={() => setFilterStatus('WITHDRAWN')}
 className={`px-3 py-1.5 rounded-lg transition ${
 filterStatus === 'WITHDRAWN'
 ? 'bg-[#1457D9] text-white font-semibold'
 : 'text-[#4B5F7B] hover:bg-[#F1F6FC]'
 }`}
 >
 Withdrawn (
 {applications.filter((a) => a.status === 'WITHDRAWN').length})
 </button>
 </div>
 )}

 {/* Empty State */}
 {applications.length === 0 ? (
 <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 sm:p-8 text-center space-y-3">
 <div className="w-12 h-12 rounded-lg bg-[#EAF4FF] border border-[#DBE8F7] text-[#1457D9] flex items-center justify-center mx-auto">
 <Briefcase className="w-6 h-6" />
 </div>
 <div className="space-y-1">
 <h3 className="font-bold text-[#15243D] text-sm">
 No Applications Submitted Yet
 </h3>
 <p className="text-xs text-[#52627A] max-w-sm mx-auto">
 Explore internships and jobs tailored to your skills. Applications you submit will appear here with live tracking.
 </p>
 </div>
 <button
 id="empty-explore-opps-btn"
 onClick={onNavigateToOpportunities}
 className="px-5 py-2.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white font-semibold text-xs shadow-sm transition inline-flex items-center space-x-1.5"
 >
 <span>Explore Matched Opportunities</span>
 <ArrowRight className="w-3.5 h-3.5" />
 </button>
 </div>
 ) : filteredApplications.length === 0 ? (
 <div className="bg-white rounded-lg border border-[#DBE8F7] p-8 text-center text-[#52627A] text-xs">
 No applications found under the selected filter.
 </div>
 ) : (
 /* Applications List */
 <div className="space-y-3.5">
 {filteredApplications.map((app) => (
 <div
 key={app.id}
 id={`application-card-${app.id}`}
 className="bg-white rounded-lg border border-[#DBE8F7] p-3.5 sm:p-4 shadow-sm hover:border-slate-300 transition flex flex-col lg:flex-row lg:items-center justify-between gap-3"
 >
 {/* Left Details */}
 <div className="space-y-2 flex-1">
 <div className="flex flex-wrap items-center gap-2">
 <h3 className="font-bold text-sm text-[#15243D]">
 {app.opportunityTitle}
 </h3>
 <span
 className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-md ${
 app.opportunityType === 'INTERNSHIP'
 ? 'bg-blue-50 text-blue-700 border border-blue-100'
 : 'bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7]'
 }`}
 >
 {app.opportunityType}
 </span>
 {getStatusBadge(app.status)}
 </div>

 <div className="text-xs text-slate-600 font-medium flex flex-wrap items-center gap-3">
 <span className="text-[#15243D] font-semibold">{app.companyName}</span>
 <span className="text-slate-300">·</span>
 <span className="text-[#52627A] flex items-center space-x-1">
 <Calendar className="w-3 h-3 text-[#52627A]" />
 <span>Applied on {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : 'Recently'}</span>
 </span>
 {app.updatedAt && app.updatedAt !== app.appliedAt && (
 <>
 <span className="text-slate-300">·</span>
 <span className="text-[#52627A] text-[11px]">
 Updated {new Date(app.updatedAt).toLocaleDateString()}
 </span>
 </>
 )}
 </div>

 {/* Match Score Snapshot */}
 <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
 <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-[#EAF4FF] text-[#1457D9] font-medium">
 <span className="text-[11px] text-[#1457D9] font-semibold">Deterministic Match:</span>
 <span className="font-bold text-[#1457D9]">
 {typeof app.matchScore === 'number' ? `${app.matchScore}%` : 'Authoritative'}
 </span>
 </div>
 {app.matchBreakdown && (
 <div className="text-[11px] text-[#52627A] hidden sm:flex items-center space-x-2">
 <span>Skills: {app.matchBreakdown.skillScore}/50</span>
 <span>·</span>
 <span>Qual: {app.matchBreakdown.qualificationScore}/15</span>
 <span>·</span>
 <span>Int: {app.matchBreakdown.interestScore}/15</span>
 </div>
 )}
 </div>
 </div>

 {/* Right Action Buttons */}
 <div className="flex items-center space-x-2.5 shrink-0 self-end lg:self-center">
 <button
 id={`btn-view-details-${app.id}`}
 onClick={() => setSelectedApp(app)}
 className="px-3.5 py-2 rounded-lg border border-[#DBE8F7] hover:bg-[#F8FBFE] text-[#15243D] text-xs font-semibold transition inline-flex items-center space-x-1.5 shadow-sm"
 >
 <Eye className="w-3.5 h-3.5 text-[#52627A]" />
 <span>View Details</span>
 </button>

 {app.status === 'APPLIED' && (
 <button
 id={`btn-withdraw-application-${app.id}`}
 onClick={() => {
 setWithdrawError(null);
 setWithdrawTargetApp(app);
 }}
 className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-rose-700 text-xs font-semibold transition inline-flex items-center space-x-1.5"
 >
 <Trash2 className="w-3.5 h-3.5 text-rose-500" />
 <span>Withdraw</span>
 </button>
 )}
 </div>
 </div>
 ))}
 </div>
 )}

 {/* ==================================================== */}
 {/* VIEW DETAILS MODAL */}
 {/* ==================================================== */}
 {selectedApp && (
 <div
 id="application-details-modal-backdrop"
 className="fixed inset-0 z-50 bg-[#0F2347]/45 flex items-center justify-center p-4 overflow-y-auto"
 >
 <div
 id="application-details-modal"
 className="bg-white rounded-lg max-w-lg w-full border border-[#DBE8F7] shadow-md overflow-hidden my-8"
 >
 {/* Modal Header */}
 <div className="p-5 bg-white border-b border-[#DBE8F7] text-[#15243D] flex items-start justify-between">
 <div>
 <span className="text-[11px] uppercase font-semibold tracking-wider text-[#1457D9]">
 Application Dossier
 </span>
 <h2 className="text-base font-bold text-[#15243D] mt-0.5">
 {selectedApp.opportunityTitle}
 </h2>
 <p className="text-xs text-[#52627A]">
 {selectedApp.companyName} · {selectedApp.opportunityType}
 </p>
 </div>
 <button
 onClick={() => setSelectedApp(null)}
 className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-[#F1F6FC] transition-colors cursor-pointer"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-4 sm:p-5 space-y-3.5 text-xs">
 {/* Status Banner */}
 <div className="p-3.5 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] flex items-center justify-between">
 <div>
 <span className="text-[#52627A] text-[11px] block">Current Status</span>
 <div className="mt-0.5">{getStatusBadge(selectedApp.status)}</div>
 </div>
 <div className="text-right">
 <span className="text-[#52627A] text-[11px] block">Applied Date</span>
 <span className="font-semibold text-[#15243D]">
 {selectedApp.appliedAt ? new Date(selectedApp.appliedAt).toLocaleDateString() : 'N/A'}
 </span>
 </div>
 </div>

 {/* Match Snapshot */}
 <div className="p-4 rounded-lg bg-[#EAF4FF]/60 border border-[#DBE8F7] space-y-3">
 <div className="flex items-center justify-between">
 <span className="font-bold text-[#15243D]">Deterministic Match Score</span>
 <span className="text-base font-extrabold text-[#1457D9]">
 {selectedApp.matchScore}%
 </span>
 </div>

 {selectedApp.matchBreakdown && (
 <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-2 border-t border-[#DBE8F7]">
 <div>
 Skills: <strong className="text-[#15243D]">{selectedApp.matchBreakdown.skillScore}/50</strong>
 </div>
 <div>
 Qualification: <strong className="text-[#15243D]">{selectedApp.matchBreakdown.qualificationScore}/15</strong>
 </div>
 <div>
 Interest: <strong className="text-[#15243D]">{selectedApp.matchBreakdown.interestScore}/15</strong>
 </div>
 <div>
 Experience: <strong className="text-[#15243D]">{selectedApp.matchBreakdown.experienceScore}/10</strong>
 </div>
 <div>
 Location: <strong className="text-[#15243D]">{selectedApp.matchBreakdown.locationScore}/5</strong>
 </div>
 <div>
 Certification: <strong className="text-[#15243D]">{selectedApp.matchBreakdown.certificationScore}/5</strong>
 </div>
 </div>
 )}
 </div>

 {/* Cover Letter */}
 {selectedApp.coverLetter && (
 <div className="space-y-1.5">
 <span className="font-bold text-[#15243D] block">Statement of Interest / Cover Letter</span>
 <p className="p-3.5 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] leading-relaxed whitespace-pre-wrap">
 {selectedApp.coverLetter}
 </p>
 </div>
 )}

 {/* Resume Attachment */}
 <div className="space-y-1.5">
 <span className="font-bold text-[#15243D] block">Resume Attachment</span>
 <div className="p-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg flex items-center justify-between">
 <div className="flex items-center space-x-2">
 <FileText className="w-4 h-4 text-[#1457D9] shrink-0" />
 <span className="font-medium text-[#15243D] truncate max-w-[240px]">
 {selectedApp.resumeStoragePath
 ? selectedApp.resumeStoragePath.split('/').pop() || 'Resume_Document.pdf'
 : selectedApp.resumeUrl
 ? selectedApp.resumeUrl.split('/').pop() || 'Resume_Document.pdf'
 : 'Verified Student Dossier Profile'}
 </span>
 </div>
 {selectedApp.resumeStoragePath ? (
 <button
 type="button"
 onClick={() => {
 void openProtectedStorageFile({
 storagePath: selectedApp.resumeStoragePath,
 fallbackUrl: selectedApp.resumeUrl,
 });
 }}
 className="text-[#1457D9] hover:text-[#1457D9] font-semibold inline-flex items-center space-x-1"
 >
 <span>View</span>
 <ExternalLink className="w-3 h-3" />
 </button>
 ) : selectedApp.resumeUrl && /^https?:\/\//i.test(selectedApp.resumeUrl) && (
 <a
 href={selectedApp.resumeUrl}
 target="_blank"
 rel="noopener noreferrer"
 className="text-[#1457D9] hover:text-[#1457D9] font-semibold inline-flex items-center space-x-1"
 >
 <span>View</span>
 <ExternalLink className="w-3 h-3" />
 </a>
 )}
 </div>
 </div>

 {/* Recruiter Notes (if available) */}
 {selectedApp.notes && (
 <div className="space-y-1.5">
 <span className="font-bold text-[#15243D] block">Employer Feedback</span>
 <p className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-900">
 {selectedApp.notes}
 </p>
 </div>
 )}

 {/* Interviews & Formal Placement Outcome */}
 <StudentInterviewPlacementDetails
 applicationId={selectedApp.id}
 studentId={selectedApp.studentId}
 onRefresh={() => {
 // Trigger state refresh
 }}
 />

 {/* Modal Footer */}
 <div className="flex items-center justify-between pt-3 border-t border-[#DBE8F7]">
 <span className="text-[11px] font-mono text-[#52627A]">
 ID: {selectedApp.id}
 </span>

 <div className="flex items-center space-x-2">
 {selectedApp.status === 'APPLIED' && (
 <button
 onClick={() => {
 const target = selectedApp;
 setSelectedApp(null);
 setWithdrawTargetApp(target);
 }}
 className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-semibold text-xs transition"
 >
 Withdraw Application
 </button>
 )}
 <button
 onClick={() => setSelectedApp(null)}
 className="px-4 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold text-xs transition-colors cursor-pointer"
 >
 Close
 </button>
 </div>
 </div>
 </div>
 </div>
 </div>
 )}

 {/* ==================================================== */}
 {/* WITHDRAW CONFIRMATION MODAL */}
 {/* ==================================================== */}
 {withdrawTargetApp && (
 <div
 id="withdraw-confirmation-modal-backdrop"
 className="fixed inset-0 z-50 bg-[#0F2347]/45 flex items-center justify-center p-4"
 >
 <div
 id="withdraw-confirmation-modal"
 className="bg-white rounded-lg max-w-md w-full border border-[#DBE8F7] shadow-md p-6 space-y-4"
 >
 <div className="w-12 h-12 rounded-lg bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
 <AlertCircle className="w-6 h-6" />
 </div>

 <div className="space-y-1">
 <h3 className="font-bold text-base text-[#15243D]">
 Withdraw Application?
 </h3>
 <p className="text-xs text-slate-600 leading-relaxed">
 Are you sure you want to withdraw your application for{' '}
 <strong className="text-[#15243D]">{withdrawTargetApp.opportunityTitle}</strong> at{' '}
 <strong className="text-[#15243D]">{withdrawTargetApp.companyName}</strong>?
 </p>
 </div>

 <div className="p-3 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7] text-[11px] text-[#52627A]">
 This action will update your status to <strong>WITHDRAWN</strong>. The recruiter will be notified that you are no longer participating.
 </div>

 {withdrawError && (
 <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
 {withdrawError}
 </div>
 )}

 <div className="flex items-center justify-end space-x-3 pt-2">
 <button
 type="button"
 onClick={() => {
 setWithdrawTargetApp(null);
 setWithdrawError(null);
 }}
 disabled={isWithdrawing}
 className="px-4 py-2 rounded-lg border border-[#DBE8F7] text-xs font-semibold text-[#15243D] hover:bg-[#F8FBFE] transition"
 >
 Keep Application
 </button>
 <button
 id="btn-confirm-withdraw"
 type="button"
 disabled={isWithdrawing}
 onClick={handleWithdrawConfirm}
 className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition inline-flex items-center space-x-1.5"
 >
 {isWithdrawing ? (
 <>
 <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
 <span>Withdrawing...</span>
 </>
 ) : (
 <>
 <Trash2 className="w-3.5 h-3.5" />
 <span>Confirm Withdrawal</span>
 </>
 )}
 </button>
 </div>
 </div>
 </div>
 )}
 </div>
 );
};

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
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
      await ApplicationService.withdrawApplication(withdrawTargetApp.id);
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
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Clock className="w-3 h-3 text-indigo-500" />
            <span>Applied</span>
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <RefreshCw className="w-3 h-3 text-blue-500 animate-spin" />
            <span>Under Review</span>
          </span>
        );
      case 'SHORTLISTED':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <CheckCircle2 className="w-3 h-3 text-amber-500" />
            <span>Shortlisted</span>
          </span>
        );
      case 'INTERVIEW':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            <Calendar className="w-3 h-3 text-purple-500" />
            <span>Interview Scheduled</span>
          </span>
        );
      case 'SELECTED':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Accepted</span>
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3 h-3 text-rose-500" />
            <span>Not Selected</span>
          </span>
        );
      case 'WITHDRAWN':
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <AlertCircle className="w-3 h-3 text-slate-400" />
            <span>Withdrawn</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <span>{String(status).replace('_', ' ')}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900">
              My Applications
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold">
              {applications.length} Total
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Track real-time status changes, deterministic match score snapshots, and application lifecycles.
          </p>
        </div>

        <button
          id="btn-find-more-matches"
          onClick={onNavigateToOpportunities}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition flex items-center space-x-1.5 shadow-sm shrink-0"
        >
          <span>Find Opportunities</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Global Alerts */}
      {withdrawSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start justify-between">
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
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start justify-between">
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

      {/* Filter Tabs */}
      {applications.length > 0 && (
        <div className="flex items-center space-x-2 border-b border-slate-200 pb-2 text-xs font-medium">
          <button
            onClick={() => setFilterStatus('ALL')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filterStatus === 'ALL'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All ({applications.length})
          </button>
          <button
            onClick={() => setFilterStatus('ACTIVE')}
            className={`px-3 py-1.5 rounded-lg transition ${
              filterStatus === 'ACTIVE'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:bg-slate-100'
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
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:bg-slate-100'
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
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Withdrawn (
            {applications.filter((a) => a.status === 'WITHDRAWN').length})
          </button>
        </div>
      )}

      {/* Empty State */}
      {applications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
            <Briefcase className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-slate-800 text-sm">
              No Applications Submitted Yet
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Explore internships and jobs tailored to your skills. Applications you submit will appear here with live tracking.
            </p>
          </div>
          <button
            id="empty-explore-opps-btn"
            onClick={onNavigateToOpportunities}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition inline-flex items-center space-x-1.5"
          >
            <span>Explore Matched Opportunities</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-xs">
          No applications found under the selected filter.
        </div>
      ) : (
        /* Applications List */
        <div className="space-y-3.5">
          {filteredApplications.map((app) => (
            <div
              key={app.id}
              id={`application-card-${app.id}`}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-slate-300 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              {/* Left Details */}
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-slate-900">
                    {app.opportunityTitle}
                  </h3>
                  <span
                    className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-md ${
                      app.opportunityType === 'INTERNSHIP'
                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                        : 'bg-purple-50 text-purple-700 border border-purple-100'
                    }`}
                  >
                    {app.opportunityType}
                  </span>
                  {getStatusBadge(app.status)}
                </div>

                <div className="text-xs text-slate-600 font-medium flex flex-wrap items-center gap-3">
                  <span className="text-slate-800 font-semibold">{app.companyName}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500 flex items-center space-x-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>Applied on {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : 'Recently'}</span>
                  </span>
                  {app.updatedAt && app.updatedAt !== app.appliedAt && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-400 text-[11px]">
                        Updated {new Date(app.updatedAt).toLocaleDateString()}
                      </span>
                    </>
                  )}
                </div>

                {/* Match Score Snapshot */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-medium">
                    <span className="text-[11px] text-indigo-500 font-semibold">Deterministic Match:</span>
                    <span className="font-bold text-indigo-700">
                      {typeof app.matchScore === 'number' ? `${app.matchScore}%` : 'Authoritative'}
                    </span>
                  </div>
                  {app.matchBreakdown && (
                    <div className="text-[11px] text-slate-500 hidden sm:flex items-center space-x-2">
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
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition inline-flex items-center space-x-1.5 shadow-sm"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>View Details</span>
                </button>

                {app.status === 'APPLIED' && (
                  <button
                    id={`btn-withdraw-application-${app.id}`}
                    onClick={() => {
                      setWithdrawError(null);
                      setWithdrawTargetApp(app);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-rose-700 text-xs font-semibold transition inline-flex items-center space-x-1.5"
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
      {/* VIEW DETAILS MODAL                                   */}
      {/* ==================================================== */}
      {selectedApp && (
        <div
          id="application-details-modal-backdrop"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            id="application-details-modal"
            className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden my-8"
          >
            {/* Modal Header */}
            <div className="p-5 bg-slate-900 text-white flex items-start justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-400">
                  Application Dossier
                </span>
                <h2 className="text-base font-bold text-white mt-0.5">
                  {selectedApp.opportunityTitle}
                </h2>
                <p className="text-xs text-slate-300">
                  {selectedApp.companyName} · {selectedApp.opportunityType}
                </p>
              </div>
              <button
                onClick={() => setSelectedApp(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              {/* Status Banner */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-slate-500 text-[11px] block">Current Status</span>
                  <div className="mt-0.5">{getStatusBadge(selectedApp.status)}</div>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 text-[11px] block">Applied Date</span>
                  <span className="font-semibold text-slate-800">
                    {selectedApp.appliedAt ? new Date(selectedApp.appliedAt).toLocaleDateString() : 'N/A'}
                  </span>
                </div>
              </div>

              {/* Match Snapshot */}
              <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-950">Deterministic Match Score</span>
                  <span className="text-base font-extrabold text-indigo-600">
                    {selectedApp.matchScore}%
                  </span>
                </div>

                {selectedApp.matchBreakdown && (
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 pt-2 border-t border-indigo-100">
                    <div>
                      Skills: <strong className="text-slate-900">{selectedApp.matchBreakdown.skillScore}/50</strong>
                    </div>
                    <div>
                      Qualification: <strong className="text-slate-900">{selectedApp.matchBreakdown.qualificationScore}/15</strong>
                    </div>
                    <div>
                      Interest: <strong className="text-slate-900">{selectedApp.matchBreakdown.interestScore}/15</strong>
                    </div>
                    <div>
                      Experience: <strong className="text-slate-900">{selectedApp.matchBreakdown.experienceScore}/10</strong>
                    </div>
                    <div>
                      Location: <strong className="text-slate-900">{selectedApp.matchBreakdown.locationScore}/5</strong>
                    </div>
                    <div>
                      Certification: <strong className="text-slate-900">{selectedApp.matchBreakdown.certificationScore}/5</strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Cover Letter */}
              {selectedApp.coverLetter && (
                <div className="space-y-1.5">
                  <span className="font-bold text-slate-800 block">Statement of Interest / Cover Letter</span>
                  <p className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {selectedApp.coverLetter}
                  </p>
                </div>
              )}

              {/* Resume Attachment */}
              <div className="space-y-1.5">
                <span className="font-bold text-slate-800 block">Resume Attachment</span>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="font-medium text-slate-800 truncate max-w-[240px]">
                      {selectedApp.resumeUrl
                        ? selectedApp.resumeUrl.split('/').pop() || 'Resume_Document.pdf'
                        : 'Verified Student Dossier Profile'}
                    </span>
                  </div>
                  {selectedApp.resumeUrl && (
                    <a
                      href={selectedApp.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:text-indigo-800 font-semibold inline-flex items-center space-x-1"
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
                  <span className="font-bold text-slate-800 block">Employer Feedback</span>
                  <p className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900">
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
              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <span className="text-[11px] font-mono text-slate-400">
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
                      className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold text-xs transition"
                    >
                      Withdraw Application
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedApp(null)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition"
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
      {/* WITHDRAW CONFIRMATION MODAL                          */}
      {/* ==================================================== */}
      {withdrawTargetApp && (
        <div
          id="withdraw-confirmation-modal-backdrop"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            id="withdraw-confirmation-modal"
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="font-bold text-base text-slate-900">
                Withdraw Application?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to withdraw your application for{' '}
                <strong className="text-slate-900">{withdrawTargetApp.opportunityTitle}</strong> at{' '}
                <strong className="text-slate-900">{withdrawTargetApp.companyName}</strong>?
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-500">
              This action will update your status to <strong>WITHDRAWN</strong>. The recruiter will be notified that you are no longer participating.
            </div>

            {withdrawError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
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
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Keep Application
              </button>
              <button
                id="btn-confirm-withdraw"
                type="button"
                disabled={isWithdrawing}
                onClick={handleWithdrawConfirm}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition inline-flex items-center space-x-1.5"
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

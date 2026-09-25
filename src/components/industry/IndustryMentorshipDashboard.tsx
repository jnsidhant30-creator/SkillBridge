import React, { useState } from 'react';
import { MentorshipRequest } from '../../types/mentorship';
import { MentorshipService } from '../../services/mentorshipService';
import { SkillBridgeStorage } from '../../services/storageService';
import {
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  GraduationCap,
  Calendar,
  MessageSquare,
  AlertCircle,
  Check,
  X,
  Award,
} from 'lucide-react';

interface IndustryMentorshipDashboardProps {
  currentIndustryId?: string;
}

export const IndustryMentorshipDashboard: React.FC<IndustryMentorshipDashboardProps> = ({
  currentIndustryId = 'ind-cloudscale',
}) => {
  const [filterTab, setFilterTab] = useState<'ALL' | 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'DECLINED'>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Industry can only see requests addressed to their own industry account
  const requests = MentorshipService.getRequestsForIndustry(currentIndustryId);

  const handleAction = async (requestId: string, nextStatus: 'ACCEPTED' | 'DECLINED' | 'COMPLETED') => {
    setActionError(null);
    setActionSuccess(null);
    setProcessingId(requestId);

    try {
      await MentorshipService.updateMentorshipRequestAuthoritative(
        requestId,
        nextStatus,
        {
          authUid: currentIndustryId,
          role: 'INDUSTRY',
        }
      );

      const actionText =
        nextStatus === 'ACCEPTED'
          ? 'Mentorship request accepted!'
          : nextStatus === 'DECLINED'
          ? 'Mentorship request declined.'
          : 'Mentorship marked as completed!';
      setActionSuccess(actionText);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update mentorship status.');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (filterTab === 'ALL') return true;
    if (filterTab === 'PENDING') return r.status === 'PENDING';
    if (filterTab === 'ACCEPTED') return r.status === 'ACCEPTED';
    if (filterTab === 'COMPLETED') return r.status === 'COMPLETED';
    if (filterTab === 'DECLINED') return r.status === 'DECLINED';
    return true;
  });

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const acceptedCount = requests.filter((r) => r.status === 'ACCEPTED').length;
  const completedCount = requests.filter((r) => r.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900">Industry Mentorship Hub</h1>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Review incoming student mentorship proposals, guide prospective talent, and oversee active mentorship engagements.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Eligible Mentor Profile</span>
          </span>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Incoming Proposals</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{pendingCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Active Mentees</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{acceptedCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Completed Mentorships</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{completedCount}</p>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold text-slate-500">
        <button
          onClick={() => setFilterTab('ALL')}
          className={`pb-2.5 transition border-b-2 ${
            filterTab === 'ALL'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent hover:text-slate-700'
          }`}
        >
          All Requests ({requests.length})
        </button>
        <button
          onClick={() => setFilterTab('PENDING')}
          className={`pb-2.5 transition border-b-2 ${
            filterTab === 'PENDING'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent hover:text-slate-700'
          }`}
        >
          Pending Review ({pendingCount})
        </button>
        <button
          onClick={() => setFilterTab('ACCEPTED')}
          className={`pb-2.5 transition border-b-2 ${
            filterTab === 'ACCEPTED'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent hover:text-slate-700'
          }`}
        >
          Active ({acceptedCount})
        </button>
        <button
          onClick={() => setFilterTab('COMPLETED')}
          className={`pb-2.5 transition border-b-2 ${
            filterTab === 'COMPLETED'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent hover:text-slate-700'
          }`}
        >
          Completed ({completedCount})
        </button>
        <button
          onClick={() => setFilterTab('DECLINED')}
          className={`pb-2.5 transition border-b-2 ${
            filterTab === 'DECLINED'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent hover:text-slate-700'
          }`}
        >
          Declined
        </button>
      </div>

      {/* Requests List */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No mentorship proposals found</h3>
          <p className="text-xs text-slate-500 mt-1">
            Incoming mentorship proposals from eligible students will appear here for review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const studentSummary = MentorshipService.getMentorVisibleStudent(req.studentId);

            return (
              <div
                key={req.id}
                id={`industry-mentorship-req-${req.id}`}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
                      {studentSummary?.fullName ? studentSummary.fullName.charAt(0) : 'S'}
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-slate-900">
                        {studentSummary?.fullName || 'Student Applicant'}
                      </h4>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {studentSummary?.degree} {studentSummary?.branch && `· ${studentSummary.branch}`}
                          {studentSummary?.institutionName && ` · ${studentSummary.institutionName}`}
                        </span>
                      </p>
                    </div>
                  </div>

                  {req.message && (
                    <div className="p-3 bg-slate-50 rounded-lg text-xs text-slate-700 flex items-start gap-2 border border-slate-100 max-w-2xl">
                      <MessageSquare className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <p className="italic">"{req.message}"</p>
                    </div>
                  )}

                  {/* Explicitly Shared Skills */}
                  {req.sharedSkills && req.sharedSkills.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold text-slate-500">Shared Skills:</span>
                      {req.sharedSkills.map((sk) => (
                        <span
                          key={sk}
                          className="px-2 py-0.5 rounded text-[11px] bg-indigo-50 text-indigo-700 font-medium"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Sanitized Student Skills Overview */}
                  {studentSummary?.skills && studentSummary.skills.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold text-slate-500">Profile Skills:</span>
                      {studentSummary.skills.slice(0, 5).map((sk) => (
                        <span
                          key={sk.name}
                          className="px-2 py-0.5 rounded text-[11px] bg-slate-100 text-slate-700"
                        >
                          {sk.name} ({sk.score}%)
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-4 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Received: {new Date(req.createdAt).toLocaleDateString()}
                    </span>
                    {req.acceptedAt && (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Accepted: {new Date(req.acceptedAt).toLocaleDateString()}
                      </span>
                    )}
                    {req.completedAt && (
                      <span className="text-indigo-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed: {new Date(req.completedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>

                {/* Status & Mentor Action Buttons */}
                <div className="flex flex-row md:flex-col items-end justify-between md:justify-center gap-3 shrink-0">
                  <div>
                    {req.status === 'PENDING' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Pending Decision</span>
                      </span>
                    )}
                    {req.status === 'ACCEPTED' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Active Mentee</span>
                      </span>
                    )}
                    {req.status === 'COMPLETED' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Completed</span>
                      </span>
                    )}
                    {req.status === 'DECLINED' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        <XCircle className="w-3.5 h-3.5 text-slate-400" />
                        <span>Declined</span>
                      </span>
                    )}
                    {req.status === 'CANCELLED' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        <span>Cancelled by Student</span>
                      </span>
                    )}
                  </div>

                  {/* Actions for PENDING request */}
                  {req.status === 'PENDING' && (
                    <div className="flex items-center gap-2">
                      <button
                        id={`btn-decline-mentorship-${req.id}`}
                        disabled={processingId === req.id}
                        onClick={() => handleAction(req.id, 'DECLINED')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition"
                      >
                        <X className="w-3.5 h-3.5 text-slate-400" />
                        <span>Decline</span>
                      </button>

                      <button
                        id={`btn-accept-mentorship-${req.id}`}
                        disabled={processingId === req.id}
                        onClick={() => handleAction(req.id, 'ACCEPTED')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept Mentee</span>
                      </button>
                    </div>
                  )}

                  {/* Actions for ACCEPTED request */}
                  {req.status === 'ACCEPTED' && (
                    <button
                      id={`btn-complete-mentorship-${req.id}`}
                      disabled={processingId === req.id}
                      onClick={() => handleAction(req.id, 'COMPLETED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Completed</span>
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

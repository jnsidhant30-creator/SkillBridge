import React, { useState } from 'react';
import { MentorshipRequest } from '../../types/mentorship';
import { Student } from '../../types/user';
import { MentorshipService } from '../../services/mentorshipService';
import { SkillBridgeStorage } from '../../services/storageService';
import {
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  Building,
  Calendar,
  MessageSquare,
  AlertCircle,
  Compass,
} from 'lucide-react';

interface StudentMentorshipDashboardProps {
  student: Student;
  onNavigateToDiscoverMentors: () => void;
}

export const StudentMentorshipDashboard: React.FC<StudentMentorshipDashboardProps> = ({
  student,
  onNavigateToDiscoverMentors,
}) => {
  const [filterTab, setFilterTab] = useState<'ALL' | 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'DECLINED_CANCELLED'>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const requests = MentorshipService.getRequestsForStudent(student.uid);
  const industryProfiles = SkillBridgeStorage.getIndustryProfiles();

  const getMentorProfile = (industryId: string) => {
    return industryProfiles.find((ind) => ind.userId === industryId);
  };

  const handleCancelRequest = async (requestId: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await MentorshipService.updateMentorshipRequestAuthoritative(requestId, 'CANCELLED');
      setActionSuccess('Mentorship request successfully cancelled.');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to cancel mentorship request.');
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (filterTab === 'ALL') return true;
    if (filterTab === 'PENDING') return r.status === 'PENDING';
    if (filterTab === 'ACCEPTED') return r.status === 'ACCEPTED';
    if (filterTab === 'COMPLETED') return r.status === 'COMPLETED';
    if (filterTab === 'DECLINED_CANCELLED') return r.status === 'DECLINED' || r.status === 'CANCELLED';
    return true;
  });

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const acceptedCount = requests.filter((r) => r.status === 'ACCEPTED').length;
  const completedCount = requests.filter((r) => r.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900">Student Mentorship Dashboard</h1>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Track your mentorship engagements, active sessions, and communication requests with verified enterprise industry mentors.
          </p>
        </div>

        <button
          id="btn-discover-mentors"
          onClick={onNavigateToDiscoverMentors}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition whitespace-nowrap self-start md:self-auto"
        >
          <Compass className="w-4 h-4" />
          <span>Discover Mentors</span>
        </button>
      </div>

      {/* Metric Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Pending Requests</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{pendingCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Active Mentorships</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{acceptedCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5 shadow-xs">
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
            <Users className="w-5 h-5" />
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

      {/* Filter Tabs */}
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
          Pending ({pendingCount})
        </button>
        <button
          onClick={() => setFilterTab('ACCEPTED')}
          className={`pb-2.5 transition border-b-2 ${
            filterTab === 'ACCEPTED'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent hover:text-slate-700'
          }`}
        >
          Active Mentorships ({acceptedCount})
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
          onClick={() => setFilterTab('DECLINED_CANCELLED')}
          className={`pb-2.5 transition border-b-2 ${
            filterTab === 'DECLINED_CANCELLED'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent hover:text-slate-700'
          }`}
        >
          Declined & Cancelled
        </button>
      </div>

      {/* Requests List */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No mentorship records found</h3>
          <p className="text-xs text-slate-500 mt-1">
            Browse our verified industry mentors directory to request guided career mentorship.
          </p>
          <button
            onClick={onNavigateToDiscoverMentors}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Discover Mentors</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const mentor = getMentorProfile(req.industryId);

            return (
              <div
                key={req.id}
                id={`student-mentorship-req-${req.id}`}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
                      {mentor?.companyName ? mentor.companyName.charAt(0) : 'M'}
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-slate-900">
                        {mentor?.companyName || req.industryId}
                      </h4>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Building className="w-3 h-3 text-slate-400" />
                        <span>{mentor?.industry || 'Enterprise Technology'}</span>
                      </p>
                    </div>
                  </div>

                  {req.message && (
                    <div className="p-3 bg-slate-50 rounded-lg text-xs text-slate-700 flex items-start gap-2 border border-slate-100">
                      <MessageSquare className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <p className="italic">"{req.message}"</p>
                    </div>
                  )}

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

                  <div className="flex items-center gap-4 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Requested: {new Date(req.createdAt).toLocaleDateString()}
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

                {/* Status Badge & Actions */}
                <div className="flex flex-row md:flex-col items-end justify-between md:justify-center gap-3">
                  <div>
                    {req.status === 'PENDING' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Pending Review</span>
                      </span>
                    )}
                    {req.status === 'ACCEPTED' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Active Mentorship</span>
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
                        <span>Cancelled by You</span>
                      </span>
                    )}
                  </div>

                  {req.status === 'PENDING' && (
                    <button
                      id={`btn-cancel-request-${req.id}`}
                      onClick={() => handleCancelRequest(req.id)}
                      className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition"
                    >
                      Cancel Request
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

import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Sparkles,
  Video,
  XCircle,
} from 'lucide-react';
import { Placement, Interview } from '../../types/placement';
import { PlacementService } from '../../services/placementService';
import { InterviewService } from '../../services/interviewService';
import { Student } from '../../types/user';

interface StudentPlacementsViewProps {
  student: Student;
  onNavigateToOpportunities?: () => void;
}

export const StudentPlacementsView: React.FC<StudentPlacementsViewProps> = ({
  student,
  onNavigateToOpportunities,
}) => {
  const [activeTab, setActiveTab] = useState<'PLACEMENTS' | 'INTERVIEWS'>('PLACEMENTS');
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(
    null
  );

  // Real-time data from local & persistent storage
  const placements = PlacementService.getStudentPlacements(student.uid);
  const interviews = InterviewService.getStudentInterviews(student.uid);

  const handleRespondOffer = (placementId: string, response: 'ACCEPTED' | 'DECLINED') => {
    try {
      PlacementService.respondToOffer(placementId, response, student.uid, 'STUDENT');
      setFeedbackMsg({
        text: `Offer successfully marked as ${response}.`,
        type: 'success',
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err: any) {
      setFeedbackMsg({
        text: err.message || 'Failed to update offer response.',
        type: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
              <Award className="w-4 h-4" />
              <span>Career Fulfillment & Placement Records</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              My Interviews & Placement Offers
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Review official placement offers, confirm your acceptance, and track scheduled recruiter interviews.
            </p>
          </div>

          <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="text-right">
              <span className="text-[10px] text-slate-400 uppercase block font-medium">Offers Received</span>
              <span className="text-lg font-bold text-indigo-600">{placements.length}</span>
            </div>
            <div className="h-7 w-px bg-slate-200" />
            <div className="text-right">
              <span className="text-[10px] text-slate-400 uppercase block font-medium">Interviews</span>
              <span className="text-lg font-bold text-purple-600">{interviews.length}</span>
            </div>
          </div>
        </div>

        {feedbackMsg && (
          <div
            className={`mt-4 p-3 rounded-xl text-xs flex items-center space-x-2 ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        {/* View switcher tabs */}
        <div className="flex space-x-4 border-t border-slate-100 mt-5 pt-3 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('PLACEMENTS')}
            className={`pb-2 border-b-2 transition flex items-center space-x-1.5 ${
              activeTab === 'PLACEMENTS'
                ? 'border-indigo-600 text-indigo-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Placement Offers ({placements.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('INTERVIEWS')}
            className={`pb-2 border-b-2 transition flex items-center space-x-1.5 ${
              activeTab === 'INTERVIEWS'
                ? 'border-purple-600 text-purple-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Scheduled Interviews ({interviews.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: PLACEMENT OFFERS */}
      {activeTab === 'PLACEMENTS' && (
        <div className="space-y-4">
          {placements.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">No Placement Offers Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Once hiring managers complete evaluations and mark your application as SELECTED, official placement contracts will appear here for your formal response.
              </p>
              {onNavigateToOpportunities && (
                <button
                  onClick={onNavigateToOpportunities}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition shadow-sm"
                >
                  Explore High-Match Opportunities
                </button>
              )}
            </div>
          ) : (
            placements.map((plc) => (
              <div
                key={plc.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-xs uppercase font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                        {plc.placementType}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="font-bold text-slate-900 text-sm">{plc.opportunityTitle}</span>
                    </div>
                    <p className="text-xs text-slate-600 font-semibold mt-0.5">{plc.companyName}</p>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase self-start sm:self-auto border ${
                      plc.status === 'ACCEPTED'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : plc.status === 'JOINED'
                        ? 'bg-blue-50 text-blue-800 border-blue-300'
                        : plc.status === 'COMPLETED'
                        ? 'bg-purple-50 text-purple-800 border-purple-300'
                        : plc.status === 'DECLINED' || plc.status === 'CANCELLED'
                        ? 'bg-rose-50 text-rose-800 border-rose-300'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}
                  >
                    {plc.status}
                  </span>
                </div>

                {/* Offer Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-medium">Package / Stipend</span>
                    <strong className="text-slate-900 text-sm">{plc.packageOrStipend || 'Competitive'}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-medium">Offer Date</span>
                    <span className="font-semibold text-slate-800">
                      {plc.offerDate ? new Date(plc.offerDate).toLocaleDateString() : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-medium">Expected Joining</span>
                    <span className="font-semibold text-slate-800">
                      {plc.joiningDate ? new Date(plc.joiningDate).toLocaleDateString() : 'To be confirmed'}
                    </span>
                  </div>
                </div>

                {plc.terms && (
                  <div className="p-3 bg-slate-50/70 rounded-xl border border-slate-200 text-slate-600">
                    <span className="text-[10px] text-slate-400 uppercase block font-semibold mb-0.5">
                      Terms & Conditions
                    </span>
                    <p className="text-[11px] leading-relaxed">{plc.terms}</p>
                  </div>
                )}

                {/* Student Decision Controls */}
                {plc.status === 'OFFERED' && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-500">
                      Action Required: Please review the offer terms and accept or decline.
                    </span>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleRespondOffer(plc.id, 'DECLINED')}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition"
                      >
                        Decline Offer
                      </button>
                      <button
                        onClick={() => handleRespondOffer(plc.id, 'ACCEPTED')}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition shadow-sm flex items-center space-x-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Accept Offer</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: SCHEDULED INTERVIEWS */}
      {activeTab === 'INTERVIEWS' && (
        <div className="space-y-4">
          {interviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
                <Calendar className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">No Scheduled Interviews</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                When employer recruiters review your submitted credentials and schedule an assessment or video screen, details will appear here.
              </p>
            </div>
          ) : (
            interviews.map((intv) => (
              <div
                key={intv.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 text-xs"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div>
                    <span className="font-bold text-slate-900 text-sm">{intv.opportunityTitle}</span>
                    <p className="text-xs text-slate-600 font-semibold">{intv.companyName}</p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                      intv.status === 'COMPLETED'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : intv.status === 'CANCELLED'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-purple-50 text-purple-700 border-purple-200'
                    }`}
                  >
                    {intv.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700">
                  <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-purple-600 shrink-0" />
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Scheduled Time</span>
                      <strong className="text-slate-900">
                        {intv.scheduledAt ? new Date(intv.scheduledAt).toLocaleString() : 'TBD'}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {intv.mode === 'ONLINE' ? (
                      <Video className="w-4 h-4 text-purple-600 shrink-0" />
                    ) : (
                      <MapPin className="w-4 h-4 text-purple-600 shrink-0" />
                    )}
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Format / Location</span>
                      <span className="font-semibold text-slate-900">
                        {intv.mode === 'ONLINE' ? 'Virtual Video Call' : intv.location || 'In-Person'}
                      </span>
                    </div>
                  </div>
                </div>

                {intv.meetingUrl && (
                  <div className="pt-2 flex justify-end">
                    <a
                      href={intv.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs transition shadow-sm flex items-center space-x-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Join Video Interview</span>
                    </a>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

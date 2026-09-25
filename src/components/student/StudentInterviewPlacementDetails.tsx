/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Interview, Placement } from '../../types/placement';
import { InterviewService } from '../../services/interviewService';
import { PlacementService } from '../../services/placementService';

interface StudentInterviewPlacementDetailsProps {
  applicationId: string;
  studentId: string;
  onRefresh?: () => void;
}

export const StudentInterviewPlacementDetails: React.FC<StudentInterviewPlacementDetailsProps> = ({
  applicationId,
  studentId,
  onRefresh,
}) => {
  const [interviews, setInterviews] = useState<Interview[]>(
    InterviewService.getStudentInterviews(studentId).filter((i) => i.applicationId === applicationId)
  );
  const [placement, setPlacement] = useState<Placement | undefined>(
    PlacementService.getStudentPlacements(studentId).find((p) => p.applicationId === applicationId)
  );
  const [isResponding, setIsResponding] = useState(false);
  const [responseMsg, setResponseMsg] = useState<string | null>(null);

  const refreshData = () => {
    setInterviews(
      InterviewService.getStudentInterviews(studentId).filter((i) => i.applicationId === applicationId)
    );
    setPlacement(
      PlacementService.getStudentPlacements(studentId).find((p) => p.applicationId === applicationId)
    );
    if (onRefresh) {
      onRefresh();
    }
  };

  const handleOfferResponse = async (accept: boolean) => {
    if (!placement) return;
    setIsResponding(true);
    setResponseMsg(null);
    try {
      PlacementService.respondToOffer(
        placement.id,
        accept ? 'ACCEPTED' : 'DECLINED',
        studentId,
        'STUDENT'
      );
      setResponseMsg(
        accept
          ? '🎉 Congratulations! You have accepted this offer. The employer and institution have been notified.'
          : 'Offer declined. Your decision has been communicated.'
      );
      refreshData();
    } catch (err: any) {
      setResponseMsg(`Error: ${err.message || 'Failed to update offer response'}`);
    } finally {
      setIsResponding(false);
    }
  };

  if (interviews.length === 0 && !placement) {
    return null;
  }

  return (
    <div className="space-y-4 pt-2 border-t border-slate-200">
      {/* Interviews section */}
      {interviews.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Scheduled Interview Rounds</span>
          </div>

          <div className="space-y-2">
            {interviews.map((inv) => (
              <div
                key={inv.id}
                className="p-3 bg-purple-50/60 border border-purple-200 rounded-xl space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-950 uppercase text-[11px]">
                    {inv.mode} Interview
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      inv.status === 'COMPLETED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : inv.status === 'SCHEDULED'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {inv.status}
                  </span>
                </div>

                <div className="text-slate-600 space-y-1">
                  <div className="flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {inv.scheduledAt ? new Date(inv.scheduledAt).toLocaleString() : 'TBD'}
                    </span>
                  </div>

                  {inv.mode === 'ONLINE' && inv.meetingUrl && (
                    <div className="flex items-center space-x-1.5">
                      <ExternalLink className="w-3.5 h-3.5 text-indigo-500" />
                      <a
                        href={inv.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 font-semibold hover:underline"
                      >
                        Join Virtual Meeting Room
                      </a>
                    </div>
                  )}

                  {inv.mode === 'OFFLINE' && inv.location && (
                    <div className="flex items-center space-x-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>Location: {inv.location}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Formal Placement Record */}
      {placement && (
        <div className="space-y-2">
          <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-900 uppercase tracking-wider">
            <Award className="w-3.5 h-3.5 text-emerald-600" />
            <span>Formal Offer & Placement Outcome</span>
          </div>

          <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-bold text-sm text-emerald-950">
                  {placement.opportunityTitle || 'Position Offer'}
                </h4>
                <p className="text-[11px] text-emerald-700">
                  {placement.companyName} · {placement.placementType}
                </p>
              </div>

              <span
                className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                  placement.status === 'JOINED'
                    ? 'bg-emerald-600 text-white'
                    : placement.status === 'ACCEPTED'
                    ? 'bg-indigo-600 text-white'
                    : placement.status === 'OFFERED'
                    ? 'bg-amber-500 text-white animate-pulse'
                    : 'bg-slate-200 text-slate-800'
                }`}
              >
                {placement.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-slate-700 pt-1">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Compensation</span>
                <span className="font-bold text-slate-900 text-xs">
                  {placement.packageOrStipend || 'Competitive'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Offer Date</span>
                <span className="font-medium text-slate-800 text-xs">
                  {placement.offerDate ? new Date(placement.offerDate).toLocaleDateString() : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Expected Joining</span>
                <span className="font-medium text-slate-800 text-xs">
                  {placement.joiningDate
                    ? new Date(placement.joiningDate).toLocaleDateString()
                    : 'To be confirmed'}
                </span>
              </div>
            </div>

            {placement.terms && (
              <div className="p-2.5 bg-white border border-emerald-200 rounded-lg text-slate-700 text-[11px]">
                <span className="font-semibold block text-slate-900 mb-0.5">Offer Terms:</span>
                <p>{placement.terms}</p>
              </div>
            )}

            {responseMsg && (
              <div className="p-2.5 bg-white border border-emerald-300 rounded-lg text-emerald-800 font-semibold text-xs">
                {responseMsg}
              </div>
            )}

            {/* Student Action Buttons when OFFERED */}
            {placement.status === 'OFFERED' && (
              <div className="pt-2 border-t border-emerald-200 flex items-center justify-between">
                <span className="text-[11px] text-emerald-800 font-medium">Action Required:</span>
                <div className="flex space-x-2">
                  <button
                    type="button"
                    disabled={isResponding}
                    onClick={() => handleOfferResponse(false)}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold text-xs transition"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={isResponding}
                    onClick={() => handleOfferResponse(true)}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition"
                  >
                    Accept Offer
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


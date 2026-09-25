import React, { useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  History,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AiService } from '../../services/aiService';
import { Application, ApplicationStatus } from '../../types/application';
import { Student } from '../../types/user';
import {
  getAllowedTransitions,
  isTerminalApplicationStatus,
} from '../../lib/applicationStatus';
import { ScheduleInterviewModal } from './ScheduleInterviewModal';
import { ExtendPlacementOfferModal } from './ExtendPlacementOfferModal';
import { InterviewService } from '../../services/interviewService';
import { PlacementService } from '../../services/placementService';
import { SkillBridgeStorage } from '../../services/storageService';

interface CandidateDossierModalProps {
  application: Application;
  candidate?: Student;
  onClose: () => void;
  onStatusChange: (appId: string, status: ApplicationStatus, notes?: string) => void;
}

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  APPLIED: 'Applied',
  UNDER_REVIEW: 'Under Review',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW: 'Interview',
  SELECTED: 'Selected / Offer',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn by Student',
};

const STAGE_ACTION_STYLES: Record<
  ApplicationStatus,
  { label: string; bg: string; hover: string; text: string }
> = {
  UNDER_REVIEW: {
    label: 'Advance to Under Review',
    bg: 'bg-blue-600',
    hover: 'hover:bg-blue-700',
    text: 'text-white',
  },
  SHORTLISTED: {
    label: 'Shortlist Candidate',
    bg: 'bg-emerald-600',
    hover: 'hover:bg-emerald-700',
    text: 'text-white',
  },
  INTERVIEW: {
    label: 'Move to Interview Stage',
    bg: 'bg-purple-600',
    hover: 'hover:bg-purple-700',
    text: 'text-white',
  },
  SELECTED: {
    label: 'Select / Extend Offer',
    bg: 'bg-indigo-600',
    hover: 'hover:bg-indigo-700',
    text: 'text-white',
  },
  REJECTED: {
    label: 'Reject Candidate',
    bg: 'bg-rose-50',
    hover: 'hover:bg-rose-100',
    text: 'text-rose-700 border border-rose-200',
  },
  APPLIED: {
    label: 'Mark as Applied',
    bg: 'bg-slate-100',
    hover: 'hover:bg-slate-200',
    text: 'text-slate-700',
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    bg: 'bg-amber-100',
    hover: 'hover:bg-amber-200',
    text: 'text-amber-700',
  },
};

export const CandidateDossierModal: React.FC<CandidateDossierModalProps> = ({
  application,
  candidate,
  onClose,
  onStatusChange,
}) => {
  const [notes, setNotes] = useState(application.notes || '');
  const [aiSynthesis, setAiSynthesis] = useState<string | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SKILLS' | 'HISTORY' | 'RECRUITMENT'>('OVERVIEW');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showOfferModal, setShowOfferModal] = useState(false);

  // Load active interview & placement records
  const interviews = InterviewService.getApplicationInterviews(application.id, 'INDUSTRY', application.industryId);
  const placement = SkillBridgeStorage.getPlacementByApplication(application.id);

  const allowedTransitions = getAllowedTransitions(application.status, 'INDUSTRY');
  const isTerminal = isTerminalApplicationStatus(application.status);

  const handleGenerateAiSynthesis = async () => {
    setIsSynthesizing(true);
    try {
      const summary = await AiService.getCandidateRecruiterSummary(
        application.studentName,
        application.opportunityTitle,
        application.matchScore,
        application.strengths || [],
        application.gaps || []
      );
      setAiSynthesis(summary);
    } catch {
      setAiSynthesis(
        `${application.studentName} has a ${application.matchScore}% deterministic match. Strong in core areas (${(application.strengths || []).slice(0, 2).join(', ')}); consider targeted technical questions around: ${(application.gaps || []).slice(0, 2).join(', ')}.`
      );
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleUpdateStatus = (newStatus: ApplicationStatus) => {
    onStatusChange(application.id, newStatus, notes);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5 text-xs">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-base shadow-sm">
              {application.studentName
                .split(' ')
                .map((n) => n[0])
                .join('')}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-slate-900">
                  {application.studentName}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {application.matchScore}% Deterministic Match
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                  {STATUS_LABELS[application.status]}
                </span>
              </div>
              <p className="text-slate-500 text-xs mt-0.5">
                Applying for: <strong className="text-slate-800">{application.opportunityTitle}</strong> ({application.opportunityType})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex space-x-3 border-b border-slate-200 pb-1 font-semibold text-xs overflow-x-auto">
          <button
            onClick={() => setActiveTab('OVERVIEW')}
            className={`pb-2 border-b-2 transition whitespace-nowrap ${
              activeTab === 'OVERVIEW'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Overview & Match Breakdown
          </button>
          <button
            onClick={() => setActiveTab('SKILLS')}
            className={`pb-2 border-b-2 transition whitespace-nowrap ${
              activeTab === 'SKILLS'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Skills & Benchmarks
          </button>
          <button
            onClick={() => setActiveTab('RECRUITMENT')}
            className={`pb-2 border-b-2 transition whitespace-nowrap flex items-center space-x-1 ${
              activeTab === 'RECRUITMENT'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>Interviews & Placement</span>
            {(interviews.length > 0 || placement) && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('HISTORY')}
            className={`pb-2 border-b-2 transition whitespace-nowrap ${
              activeTab === 'HISTORY'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Audit Trail ({application.statusHistory?.length || 1})
          </button>
        </div>

        {/* TAB 1: OVERVIEW & MATCH BREAKDOWN */}
        {activeTab === 'OVERVIEW' && (
          <div className="space-y-4">
            {/* Candidate Metadata Strip */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Degree & Branch</span>
                <span className="font-semibold text-slate-800">
                  {application.studentDegree || candidate?.degree || 'B.Tech'} · {application.studentBranch || candidate?.branch || 'Engineering'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Graduation Year</span>
                <span className="font-semibold text-slate-800">
                  {candidate?.graduationYear || 2026}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Location</span>
                <span className="font-semibold text-slate-800">
                  {application.studentLocation || candidate?.location || 'India'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Readiness Score</span>
                <span className="font-bold text-emerald-700">
                  {application.studentReadinessScore || candidate?.readinessScore || 75}%
                </span>
              </div>
            </div>

            {/* Deterministic Match Breakdown (50/15/15/10/5/5) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  Deterministic Match Breakdown (50 / 15 / 15 / 10 / 5 / 5)
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  Explainable mathematical criteria formula
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <span className="text-slate-600">Skills (50% max)</span>
                  <strong className="text-slate-900 font-bold">
                    {application.matchBreakdown?.skillScore ?? 0} / 50
                  </strong>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <span className="text-slate-600">Qualification (15%)</span>
                  <strong className="text-slate-900 font-bold">
                    {application.matchBreakdown?.qualificationScore ?? 15} / 15
                  </strong>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <span className="text-slate-600">Interests (15%)</span>
                  <strong className="text-slate-900 font-bold">
                    {application.matchBreakdown?.interestScore ?? 15} / 15
                  </strong>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <span className="text-slate-600">Experience (10%)</span>
                  <strong className="text-slate-900 font-bold">
                    {application.matchBreakdown?.experienceScore ?? 10} / 10
                  </strong>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <span className="text-slate-600">Location (5%)</span>
                  <strong className="text-slate-900 font-bold">
                    {application.matchBreakdown?.locationScore ?? 5} / 5
                  </strong>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <span className="text-slate-600">Certifications (5%)</span>
                  <strong className="text-slate-900 font-bold">
                    {application.matchBreakdown?.certificationScore ?? 5} / 5
                  </strong>
                </div>
              </div>
            </div>

            {/* Strengths & Gaps */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-1.5">
                <span className="font-bold text-emerald-800 text-[11px] uppercase tracking-wider block">
                  Candidate Strengths ({application.strengths?.length || 0})
                </span>
                {application.strengths && application.strengths.length > 0 ? (
                  <ul className="space-y-1 text-slate-700">
                    {application.strengths.map((str, i) => (
                      <li key={i} className="flex items-start space-x-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{str}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-slate-400 text-[11px]">No specific standout strengths recorded</span>
                )}
              </div>

              <div className="p-3 bg-rose-50/40 border border-rose-200 rounded-xl space-y-1.5">
                <span className="font-bold text-rose-800 text-[11px] uppercase tracking-wider block">
                  Identified Gaps ({application.gaps?.length || 0})
                </span>
                {application.gaps && application.gaps.length > 0 ? (
                  <ul className="space-y-1 text-slate-700">
                    {application.gaps.map((gap, i) => (
                      <li key={i} className="flex items-start space-x-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                        <span>{gap}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-emerald-700 font-medium text-[11px]">No significant gaps identified for this role</span>
                )}
              </div>
            </div>

            {/* Recruiter Technical Briefing (AI Guardrail: AI only provides interview probes, no decisions) */}
            <div className="p-4 bg-slate-900 text-white rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span className="font-bold text-xs text-white">
                    Recruiter Decision-Support Briefing & Technical Probes
                  </span>
                </div>
                <button
                  onClick={handleGenerateAiSynthesis}
                  disabled={isSynthesizing}
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white font-semibold text-[11px] disabled:opacity-50 transition"
                >
                  {isSynthesizing ? 'Synthesizing...' : 'Generate Probes'}
                </button>
              </div>

              <p className="text-[10px] text-slate-400">
                Guardrail: AI generates technical interview probes based on declared gaps; it does not rank, select, or reject candidates.
              </p>

              {aiSynthesis ? (
                <div className="p-3 bg-slate-800 rounded-lg text-slate-200 text-xs leading-relaxed border border-slate-700">
                  {aiSynthesis}
                </div>
              ) : (
                <p className="text-slate-400 text-[11px]">
                  Click &apos;Generate Probes&apos; to produce customized technical interview question recommendations for {application.studentName}.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SKILLS & BENCHMARKS */}
        {activeTab === 'SKILLS' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                Required Benchmark Skills Fulfillment
              </span>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Skill</th>
                      <th className="py-2.5 px-3 text-center">Candidate Level</th>
                      <th className="py-2.5 px-3 text-center">Required Level</th>
                      <th className="py-2.5 px-3 text-center">Gap</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(application.skillMatchItems || []).map((item) => (
                      <tr key={item.name}>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{item.name}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-900">{item.studentScore}</td>
                        <td className="py-2.5 px-3 text-center text-slate-600">{item.requiredScore}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`font-bold ${item.gap === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {item.gap > 0 ? `-${item.gap}` : '0'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              item.status === 'Strong Match'
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.status === 'Needs Improvement'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Certifications preview */}
            {candidate?.certifications && candidate.certifications.length > 0 && (
              <div className="space-y-2 pt-2">
                <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  Verified Candidate Certifications
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {candidate.certifications.map((c, i) => (
                    <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                      <div className="flex items-center space-x-1.5">
                        <Award className="w-3.5 h-3.5 text-indigo-600" />
                        <span className="font-bold text-slate-900">{c.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {c.issuingOrganization} · Issued {c.issueDate}
                      </p>
                      <span className="inline-block px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded-full">
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RECRUITMENT & PLACEMENT */}
        {activeTab === 'RECRUITMENT' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                Interviews & Structured Recruitment Status
              </span>
              <button
                onClick={() => setShowScheduleModal(true)}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs shadow-xs transition flex items-center space-x-1"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Schedule Interview</span>
              </button>
            </div>

            {interviews.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-slate-500 text-xs">
                No interviews scheduled yet. You can schedule a technical interview, video screen, or on-site evaluation.
              </div>
            ) : (
              <div className="space-y-2">
                {interviews.map((intv) => (
                  <div
                    key={intv.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-start justify-between"
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 uppercase text-xs">
                          {intv.mode} Interview
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            intv.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-700'
                              : intv.status === 'CANCELLED'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-purple-100 text-purple-700'
                          }`}
                        >
                          {intv.status}
                        </span>
                      </div>
                      <p className="text-slate-600 text-xs mt-1">
                        Scheduled:{' '}
                        <strong>{intv.scheduledAt ? new Date(intv.scheduledAt).toLocaleString() : 'TBD'}</strong>
                      </p>
                      {intv.meetingUrl && (
                        <a
                          href={intv.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-purple-600 hover:text-purple-700 underline text-xs block mt-0.5"
                        >
                          Virtual Meeting Room
                        </a>
                      )}
                      {intv.location && (
                        <p className="text-slate-500 text-[11px] mt-0.5">
                          Location: {intv.location}
                        </p>
                      )}
                      {intv.notes && (
                        <p className="text-slate-500 text-[11px] mt-1 bg-white p-2 rounded border border-slate-200">
                          Recruiter Note: {intv.notes}
                        </p>
                      )}
                    </div>
                    {intv.status === 'SCHEDULED' && (
                      <div className="flex space-x-1.5">
                        <button
                          onClick={() => {
                            InterviewService.updateInterview(
                              { interviewId: intv.id, status: 'COMPLETED' },
                              'INDUSTRY'
                            );
                            onStatusChange(application.id, application.status);
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded text-[11px]"
                        >
                          Mark Done
                        </button>
                        <button
                          onClick={() => {
                            InterviewService.updateInterview(
                              { interviewId: intv.id, status: 'CANCELLED' },
                              'INDUSTRY'
                            );
                            onStatusChange(application.id, application.status);
                          }}
                          className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded text-[11px]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Placement Offer Section */}
            <div className="pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px] block">
                    Placement & Offer Record
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Application Selected ≠ Placement Accepted ≠ Placement Joined
                  </span>
                </div>
                {application.status === 'SELECTED' && !placement && (
                  <button
                    onClick={() => setShowOfferModal(true)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs transition flex items-center space-x-1"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>Extend Placement Offer</span>
                  </button>
                )}
              </div>

              {placement ? (
                <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-950 uppercase text-xs">
                      {placement.placementType} Offer
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        placement.status === 'ACCEPTED'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : placement.status === 'JOINED'
                          ? 'bg-blue-100 text-blue-800 border border-blue-300'
                          : placement.status === 'COMPLETED'
                          ? 'bg-purple-100 text-purple-800 border border-purple-300'
                          : placement.status === 'DECLINED' || placement.status === 'CANCELLED'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                      }`}
                    >
                      {placement.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-700 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Package / Stipend</span>
                      <strong>{placement.packageOrStipend || 'Standard CTC'}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Offer Date</span>
                      <span>{placement.offerDate ? new Date(placement.offerDate).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    {placement.joiningDate && (
                      <div>
                        <span className="text-[10px] text-slate-400 block uppercase">Joining Date</span>
                        <span>{new Date(placement.joiningDate).toLocaleDateString()}</span>
                      </div>
                    )}
                    {placement.terms && (
                      <div className="col-span-2">
                        <span className="text-[10px] text-slate-400 block uppercase">Offer Terms</span>
                        <p className="text-slate-600 text-[11px]">{placement.terms}</p>
                      </div>
                    )}
                  </div>

                  {/* Industry Lifecycle Actions */}
                  {placement.status === 'ACCEPTED' && (
                    <div className="pt-2 border-t border-indigo-200 flex justify-end space-x-2">
                      <button
                        onClick={() => {
                          PlacementService.updatePlacementStatus(placement.id, 'JOINED', 'INDUSTRY');
                          onStatusChange(application.id, application.status);
                        }}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded text-xs"
                      >
                        Confirm Candidate Joined
                      </button>
                    </div>
                  )}

                  {placement.status === 'JOINED' && (
                    <div className="pt-2 border-t border-indigo-200 flex justify-end space-x-2">
                      <button
                        onClick={() => {
                          PlacementService.updatePlacementStatus(placement.id, 'COMPLETED', 'INDUSTRY');
                          onStatusChange(application.id, application.status);
                        }}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded text-xs"
                      >
                        Mark Placement Completed
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 text-xs">
                  {application.status === 'SELECTED'
                    ? 'Candidate selected. Click "Extend Placement Offer" above to generate a formal contract offer.'
                    : 'Candidate has not reached the "SELECTED" stage yet. Placement offers can be extended once selected.'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: STATUS HISTORY & AUDIT */}
        {activeTab === 'HISTORY' && (
          <div className="space-y-3">
            <span className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
              Authoritative Recruitment Audit Trail
            </span>
            <div className="space-y-2">
              {(application.statusHistory && application.statusHistory.length > 0
                ? application.statusHistory
                : [
                    {
                      status: application.status,
                      changedAt: application.appliedAt,
                      changedBy: application.studentId,
                      notes: 'Initial application submitted by student',
                    },
                  ]
              ).map((hist, i) => (
                <div key={i} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-900 uppercase text-xs">
                        {STATUS_LABELS[hist.status] || hist.status}
                      </span>
                      <span className="text-[10px] text-slate-400">by {hist.changedBy}</span>
                    </div>
                    {hist.notes && (
                      <p className="text-slate-600 text-xs mt-1">{hist.notes}</p>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
                    {new Date(hist.changedAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recruiter Private Notes */}
        <div>
          <label className="font-semibold text-slate-700 block mb-1">
            Recruiter Internal Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add interview feedback, notes for hiring manager, or assessment observations..."
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Stage Advancement Action Bar - Strictly State Machine Controlled */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="font-semibold text-slate-600 block">
              Current Stage: <strong className="text-slate-900 uppercase">{STATUS_LABELS[application.status]}</strong>
            </span>
            {isTerminal ? (
              <span className="text-[11px] text-amber-700 font-medium">
                Terminal Stage reached ({application.status}). No further transitions allowed.
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">
                Authoritative transitions allowed: {allowedTransitions.map((s) => STATUS_LABELS[s]).join(', ') || 'None'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isTerminal &&
              allowedTransitions.map((nextStatus) => {
                const conf = STAGE_ACTION_STYLES[nextStatus] || {
                  label: `Advance to ${nextStatus}`,
                  bg: 'bg-indigo-600',
                  hover: 'hover:bg-indigo-700',
                  text: 'text-white',
                };
                return (
                  <button
                    key={nextStatus}
                    onClick={() => handleUpdateStatus(nextStatus)}
                    className={`px-3 py-1.5 rounded-lg font-semibold text-xs shadow-xs transition ${conf.bg} ${conf.hover} ${conf.text}`}
                  >
                    {conf.label}
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      {showScheduleModal && (
        <ScheduleInterviewModal
          application={application}
          onClose={() => setShowScheduleModal(false)}
          onScheduled={() => {
            onStatusChange(application.id, 'INTERVIEW');
          }}
        />
      )}

      {showOfferModal && (
        <ExtendPlacementOfferModal
          application={application}
          onClose={() => setShowOfferModal(false)}
          onOfferExtended={() => {
            onStatusChange(application.id, application.status);
          }}
        />
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  Plus,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { Application, ApplicationStatus } from '../../types/application';
import { Opportunity, OpportunityStatus } from '../../types/opportunity';
import { Student } from '../../types/user';
import { OpportunityArchitectModal } from './OpportunityArchitectModal';
import { RecruitmentService } from '../../services/recruitmentService';

interface IndustryDashboardProps {
  opportunities: Opportunity[];
  applications: Application[];
  students: Student[];
  industryId?: string;
  onNavigate: (tab: string, oppId?: string) => void;
  onSaveOpportunity: (opp: Omit<Opportunity, 'id' | 'createdAt' | 'updatedAt' | 'appliedCount'>) => void;
  onToggleStatus: (id: string, status: OpportunityStatus) => void;
}

const STATUS_CHIPS: {
  status: ApplicationStatus;
  label: string;
  bg: string;
  text: string;
  border: string;
}[] = [
  { status: 'APPLIED', label: 'Applied', bg: 'bg-slate-100', text: 'text-slate-800', border: 'border-slate-300' },
  { status: 'UNDER_REVIEW', label: 'Under Review', bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200' },
  { status: 'SHORTLISTED', label: 'Shortlisted', bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200' },
  { status: 'INTERVIEW', label: 'Interview', bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200' },
  { status: 'SELECTED', label: 'Selected', bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-200' },
  { status: 'REJECTED', label: 'Rejected', bg: 'bg-rose-50', text: 'text-rose-800', border: 'border-rose-200' },
  { status: 'WITHDRAWN', label: 'Withdrawn', bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
];

export const IndustryDashboard: React.FC<IndustryDashboardProps> = ({
  opportunities,
  applications,
  students,
  industryId,
  onNavigate,
  onSaveOpportunity,
  onToggleStatus,
}) => {
  const [isArchitectOpen, setIsArchitectOpen] = useState(false);

  // Scoped strictly to industry's own opportunities and applications
  const resolvedIndustryId = RecruitmentService.resolveCurrentIndustryId(industryId);
  const myOpps = opportunities.filter((o) => o.industryId === resolvedIndustryId);
  const myOppIds = new Set(myOpps.map((o) => o.id));

  const myApplications = applications.filter(
    (a) => a.industryId === resolvedIndustryId || myOppIds.has(a.opportunityId)
  );

  const activeOpportunities = myOpps.filter((o) => o.status === 'PUBLISHED' || o.status === 'OPEN');

  // Breakdown by status
  const statusCounts: Record<ApplicationStatus, number> = {
    APPLIED: 0,
    UNDER_REVIEW: 0,
    SHORTLISTED: 0,
    INTERVIEW: 0,
    SELECTED: 0,
    REJECTED: 0,
    WITHDRAWN: 0,
  };

  myApplications.forEach((a) => {
    if (statusCounts[a.status] !== undefined) {
      statusCounts[a.status] += 1;
    }
  });

  // Recent applications (last 5)
  const recentApplications = [...myApplications]
    .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime())
    .slice(0, 5);

  const companyName = myOpps[0]?.companyName || 'CloudScale Systems';

  return (
    <div className="space-y-6">
      {/* Industry Recruiter Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 border border-slate-800 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5" />
              <span>Enterprise Hiring Partner · {companyName}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Recruitment & Candidate Matching
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Deterministic 50/15/15/10/5/5 matching engine scores verified student benchmarks. Review applicants, advance recruitment stages, and manage postings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              id="industry-launch-architect-btn"
              onClick={() => setIsArchitectOpen(true)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-lg shadow-indigo-600/20 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Post New Opportunity</span>
            </button>
            <button
              onClick={() => onNavigate('industry-pipeline')}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-semibold text-xs shadow-lg transition"
            >
              <span>Candidate Pipeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Recruitment Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>My Opportunities</span>
              <Briefcase className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {myOpps.length}
              </span>
              <span className="text-xs text-slate-400 font-medium">({activeOpportunities.length} Active)</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              {myOpps.reduce((sum, o) => sum + (o.openingsCount || 0), 0)} Total vacancies
            </p>
          </div>

          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>Total Applicants</span>
              <Users className="w-4 h-4 text-blue-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {myApplications.length}
              </span>
              <span className="text-xs text-blue-300 font-medium">Submissions</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              All scoped to {companyName}
            </p>
          </div>

          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>Shortlisted / Interview</span>
              <UserCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {statusCounts.SHORTLISTED + statusCounts.INTERVIEW}
              </span>
              <span className="text-xs text-emerald-400 font-medium">In Pipeline</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              {statusCounts.INTERVIEW} in technical interviews
            </p>
          </div>

          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>Selected / Offers</span>
              <TrendingUp className="w-4 h-4 text-purple-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {statusCounts.SELECTED}
              </span>
              <span className="text-xs text-purple-300 font-medium">Final Hires</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              {statusCounts.WITHDRAWN} candidate withdrawals
            </p>
          </div>
        </div>
      </div>

      {/* Pipeline Status Breakdown Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Applicant Status Pipeline Breakdown
          </h2>
          <span className="text-xs text-slate-500 font-medium">
            {myApplications.length} candidate applications across all stages
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {STATUS_CHIPS.map((chip) => (
            <div
              key={chip.status}
              className={`p-3 rounded-xl border ${chip.bg} ${chip.border} flex flex-col justify-between`}
            >
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                {chip.label}
              </span>
              <div className="flex items-baseline justify-between mt-2">
                <span className={`text-xl font-bold ${chip.text}`}>
                  {statusCounts[chip.status]}
                </span>
                <span className="text-[10px] text-slate-400 font-semibold">
                  {myApplications.length > 0
                    ? `${Math.round((statusCounts[chip.status] / myApplications.length) * 100)}%`
                    : '0%'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Opportunities List Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              My Posted Opportunities
            </h2>
            <p className="text-xs text-slate-500">
              Select an opportunity to inspect its applied candidates and review deterministic match breakdowns.
            </p>
          </div>
          <button
            onClick={() => onNavigate('industry-matrix')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1 self-start sm:self-auto"
          >
            <span>Open Side-by-Side Competency Matrix</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {myOpps.map((opp) => {
            const oppApps = myApplications.filter((a) => a.opportunityId === opp.id);
            const topMatch = oppApps.length > 0 ? Math.max(...oppApps.map((a) => a.matchScore)) : 0;

            return (
              <div
                key={opp.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {opp.type}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {opp.workplaceType || 'HYBRID'} · {opp.location}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1">
                        {opp.title}
                      </h3>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        opp.status === 'PUBLISHED' || opp.status === 'OPEN'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {opp.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {opp.description}
                  </p>

                  {/* Benchmark Skills */}
                  <div className="space-y-1 pt-1">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Required Benchmarks:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {opp.requiredSkills.map((req) => (
                        <span
                          key={req.name}
                          className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium"
                        >
                          {req.name}: <strong>{req.score}</strong>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <span className="font-bold text-slate-900">{opp.stipend}</span>
                    <span>
                      {opp.openingsCount} Openings ·{' '}
                      <strong className="text-indigo-600">
                        {oppApps.length} Applicants
                      </strong>{' '}
                      {oppApps.length > 0 && `(Top Fit: ${topMatch}%)`}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <button
                    onClick={() =>
                      onToggleStatus(
                        opp.id,
                        opp.status === 'OPEN' || opp.status === 'PUBLISHED' ? 'CLOSED' : 'OPEN'
                      )
                    }
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    {opp.status === 'OPEN' || opp.status === 'PUBLISHED' ? 'Close Posting' : 'Reopen Posting'}
                  </button>

                  <button
                    id={`view-opportunity-candidates-${opp.id}`}
                    onClick={() => onNavigate('opportunity-candidates', opp.id)}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition flex items-center space-x-1.5"
                  >
                    <span>Inspect Candidates</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Applications Feed */}
      {recentApplications.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Recent Candidate Submissions
              </h2>
              <p className="text-xs text-slate-500">
                Latest student applications submitted to {companyName}
              </p>
            </div>
            <button
              onClick={() => onNavigate('industry-pipeline')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 self-start sm:self-auto"
            >
              View Full Pipeline →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Candidate</th>
                  <th className="py-2.5 px-3">Target Opportunity</th>
                  <th className="py-2.5 px-3">Deterministic Fit</th>
                  <th className="py-2.5 px-3">Applied At</th>
                  <th className="py-2.5 px-3">Current Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentApplications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {app.studentName}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {app.opportunityTitle}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-indigo-700">
                        {app.matchScore}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                      {new Date(app.appliedAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                        {app.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => onNavigate('opportunity-candidates', app.opportunityId)}
                        className="text-indigo-600 hover:text-indigo-800 font-semibold"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Opportunity Architect Creation Modal */}
      <OpportunityArchitectModal
        isOpen={isArchitectOpen}
        onClose={() => setIsArchitectOpen(false)}
        onSave={onSaveOpportunity}
      />
    </div>
  );
};

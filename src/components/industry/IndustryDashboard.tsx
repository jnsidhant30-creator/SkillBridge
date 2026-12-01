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
  Search,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { Application, ApplicationStatus } from '../../types/application';
import { Opportunity, OpportunityStatus } from '../../types/opportunity';
import { Student } from '../../types/user';
import { OpportunityArchitectModal } from './OpportunityArchitectModal';
import { RecruitmentService } from '../../services/recruitmentService';
import { PageHeader } from '../common/ui/PageHeader';
import { StatCard } from '../common/ui/StatCard';
import { Badge } from '../common/ui/Badge';
import { Button } from '../common/ui/Button';
import { Card } from '../common/ui/Card';
import { EmptyState } from '../common/ui/EmptyState';
import { ActionCard } from '../common/ui/ActionCard';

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
  variant: 'slate' | 'blue' | 'emerald' | 'indigo' | 'rose' | 'amber';
}[] = [
  { status: 'APPLIED', label: 'Applied', variant: 'slate' },
  { status: 'UNDER_REVIEW', label: 'Under Review', variant: 'blue' },
  { status: 'SHORTLISTED', label: 'Shortlisted', variant: 'emerald' },
  { status: 'INTERVIEW', label: 'Interview', variant: 'blue' },
  { status: 'SELECTED', label: 'Selected', variant: 'indigo' },
  { status: 'REJECTED', label: 'Rejected', variant: 'rose' },
  { status: 'WITHDRAWN', label: 'Withdrawn', variant: 'amber' },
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
  const [opportunitySearch, setOpportunitySearch] = useState('');
  const [opportunityStatusFilter, setOpportunityStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');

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

  const companyName = myOpps[0]?.companyName || 'Enterprise Partner';

  // Filtered opportunities
  const filteredOpps = myOpps.filter((opp) => {
    const matchesSearch =
      (opp.title || '').toLowerCase().includes(opportunitySearch.toLowerCase()) ||
      (opp.type || '').toLowerCase().includes(opportunitySearch.toLowerCase()) ||
      (opp.location && opp.location.toLowerCase().includes(opportunitySearch.toLowerCase()));
    
    const matchesStatus =
      opportunityStatusFilter === 'ALL' ||
      (opportunityStatusFilter === 'OPEN' && (opp.status === 'OPEN' || opp.status === 'PUBLISHED')) ||
      (opportunityStatusFilter === 'CLOSED' && opp.status === 'CLOSED');

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-4">
      {/* SaaS Page Header */}
      <PageHeader
        title="Recruitment Hub"
        badge={
          <Badge variant="indigo" dot>
            {companyName}
          </Badge>
        }
        description="Deterministic 50/15/15/10/5/5 matching engine scoring verified student benchmarks. Review applicants, advance recruitment stages, and manage postings."
        breadcrumbs={[
          { label: 'SkillBridge' },
          { label: 'Recruitment' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              id="industry-launch-architect-btn"
              variant="primary"
              onClick={() => setIsArchitectOpen(true)}
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Post Opportunity
            </Button>
            <Button
              variant="secondary"
              onClick={() => onNavigate('industry-pipeline')}
            >
              Candidate Pipeline
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </div>
        }
      />

      {/* 4 Recruitment Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <StatCard
          label="My Opportunities"
          value={myOpps.length}
          badge={<Badge variant="indigo">{activeOpportunities.length} Active</Badge>}
          subtext={`${myOpps.reduce((sum, o) => sum + (o.openingsCount || 0), 0)} Total vacancies`}
          icon={<Briefcase className="w-4 h-4 text-[#1457D9]" />}
        />
        <StatCard
          label="Total Applicants"
          value={myApplications.length}
          badge={<Badge variant="blue">Submissions</Badge>}
          subtext={`Scoped to ${companyName}`}
          icon={<Users className="w-4 h-4 text-blue-600" />}
        />
        <StatCard
          label="Shortlisted / Interview"
          value={statusCounts.SHORTLISTED + statusCounts.INTERVIEW}
          badge={<Badge variant="emerald">In Pipeline</Badge>}
          subtext={`${statusCounts.INTERVIEW} in technical interviews`}
          icon={<UserCheck className="w-4 h-4 text-emerald-600" />}
        />
        <StatCard
          label="Selected / Offers"
          value={statusCounts.SELECTED}
          badge={<Badge variant="indigo">Hires</Badge>}
          subtext={`${statusCounts.WITHDRAWN} candidate withdrawals`}
          icon={<TrendingUp className="w-4 h-4 text-[#1457D9]" />}
        />
      </div>

      {/* Industry Quick Action Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <ActionCard
          id="industry-action-post-opp"
          icon={<Plus className="w-4 h-4 text-[#1457D9]" />}
          title="Post Opportunity"
          description="Create and publish new verified internships or full-time roles."
          metric={`${myOpps.length} Total`}
          onClick={() => setIsArchitectOpen(true)}
        />
        <ActionCard
          id="industry-action-pipeline"
          icon={<Users className="w-4 h-4 text-[#1457D9]" />}
          title="Candidate Pipeline"
          description="Review active applicants, stages, and role match scores."
          metric={`${myApplications.length} Applicants`}
          onClick={() => onNavigate('industry-pipeline')}
        />
        <ActionCard
          id="industry-action-matrix"
          icon={<Layers className="w-4 h-4 text-[#1457D9]" />}
          title="Side-by-Side Matrix"
          description="Compare shortlisted candidate skills across core role requirements."
          metric={`${statusCounts.SHORTLISTED + statusCounts.INTERVIEW} Qualified`}
          onClick={() => onNavigate('industry-matrix')}
        />
        <ActionCard
          id="industry-action-telemetry"
          icon={<TrendingUp className="w-4 h-4 text-emerald-600" />}
          title="Hiring Analytics"
          description="Track recruitment velocity, offer conversion, and placement yields."
          metric={`${statusCounts.SELECTED} Selected`}
          onClick={() => onNavigate('industry-analytics')}
        />
      </div>

      {/* Pipeline Status Breakdown Card */}
      <Card>
        <div className="p-3 sm:p-3.5 border-b border-[#DBE8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#15243D]">
              Applicant Pipeline Funnel
            </h2>
            <p className="text-xs text-[#52627A] mt-0.5">
              {myApplications.length} candidate applications across all recruitment stages
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate('industry-matrix')}
          >
            Open Side-by-Side Matrix
            <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        </div>

        <div className="p-3 sm:p-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {STATUS_CHIPS.map((chip) => {
              const count = statusCounts[chip.status];
              const pct = myApplications.length > 0 ? Math.round((count / myApplications.length) * 100) : 0;
              return (
                <div
                  key={chip.status}
                  className="p-2.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE] hover:bg-[#F8FBFE] transition flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#52627A]">
                      {chip.label}
                    </span>
                    <Badge variant={chip.variant} size="sm">
                      {pct}%
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-baseline">
                    <span className="text-lg font-bold text-[#15243D]">{count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Main Opportunities List Card */}
      <Card>
        <div className="p-3 sm:p-3.5 border-b border-[#DBE8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#15243D]">
              Posted Opportunities ({filteredOpps.length})
            </h2>
            <p className="text-xs text-[#52627A] mt-0.5">
              Inspect candidate fit scores and manage posting status
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#52627A] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search opportunities"
                placeholder="Search opportunities..."
                value={opportunitySearch}
                onChange={(e) => setOpportunitySearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#20BDF3] w-44 sm:w-56"
              />
            </div>
            <select
              aria-label="Filter opportunities by status"
              value={opportunityStatusFilter}
              onChange={(e) => setOpportunityStatusFilter(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:outline-none focus:ring-1 focus:ring-[#20BDF3]"
            >
              <option value="ALL">All Status</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
        </div>

        {filteredOpps.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={<Briefcase className="w-8 h-8 text-[#52627A]" />}
              title="No opportunities found"
              description={
                opportunitySearch || opportunityStatusFilter !== 'ALL'
                  ? 'No postings match your current filter parameters.'
                  : 'You have not created any job or internship postings yet.'
              }
              actionLabel="Post First Opportunity"
              onAction={() => setIsArchitectOpen(true)}
            />
          </div>
        ) : (
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredOpps.map((opp) => {
              const oppApps = myApplications.filter((a) => a.opportunityId === opp.id);
              const topMatch = oppApps.length > 0 ? Math.max(...oppApps.map((a) => a.matchScore)) : 0;
              const isOpen = opp.status === 'PUBLISHED';

              return (
                <div
                  key={opp.id}
                  className="rounded-lg border border-[#DBE8F7]/90 bg-white p-4 hover:border-slate-300 hover:shadow-xs transition flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="indigo" size="sm">
                            {opp.type}
                          </Badge>
                          <span className="text-[11px] text-[#52627A] font-medium">
                            {opp.workplaceType || 'HYBRID'} · {opp.location}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-[#15243D] mt-1">
                          {opp.title}
                        </h3>
                      </div>

                      <Badge variant={isOpen ? 'emerald' : 'slate'} size="sm">
                        {opp.status}
                      </Badge>
                    </div>

                    <p className="text-xs text-[#52627A] line-clamp-2 leading-relaxed">
                      {opp.description}
                    </p>

                    {/* Benchmark Skills */}
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase font-semibold tracking-wider text-[#52627A]">
                        Required Benchmarks:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(opp.requiredSkills || []).length > 0 ? (
                          (opp.requiredSkills || []).map((req) => (
                            <span
                              key={req.name}
                              className="text-[10px] bg-slate-100 text-[#15243D] px-2 py-0.5 rounded font-medium"
                            >
                              {req.name}: <strong>{req.score}</strong>
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-[#52627A]">No specific benchmarks listed</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#52627A] pt-2 border-t border-[#DBE8F7]">
                      <span className="font-semibold text-[#15243D]">{opp.stipend}</span>
                      <span className="text-[11px]">
                        {opp.openingsCount} Openings ·{' '}
                        <strong className="text-[#1457D9]">
                          {oppApps.length} Applicants
                        </strong>{' '}
                        {oppApps.length > 0 && `(Top Fit: ${topMatch}%)`}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 mt-3 border-t border-[#DBE8F7] flex items-center justify-between gap-3">
                    <button
                      onClick={() =>
                        onToggleStatus(
                          opp.id,
                          isOpen ? 'CLOSED' : 'PUBLISHED'
                        )
                      }
                      className="text-xs font-medium text-[#52627A] hover:text-[#15243D] cursor-pointer"
                    >
                      {isOpen ? 'Close Posting' : opp.status === 'OPEN' ? 'Publish Posting' : 'Reopen Posting'}
                    </button>

                    <Button
                      id={`view-opportunity-candidates-${opp.id}`}
                      variant="primary"
                      size="sm"
                      onClick={() => onNavigate('opportunity-candidates', opp.id)}
                    >
                      Inspect Candidates
                      <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Recent Applications Feed Table */}
      {recentApplications.length > 0 && (
        <Card>
          <div className="p-3 sm:p-3.5 border-b border-[#DBE8F7] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#15243D]">
                Recent Candidate Submissions
              </h2>
              <p className="text-xs text-[#52627A] mt-0.5">
                Latest student applications submitted to {companyName}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate('industry-pipeline')}
            >
              View Full Pipeline
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FBFE]/80 text-[#52627A] font-semibold border-b border-[#DBE8F7] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Candidate</th>
                  <th className="py-2.5 px-4">Target Opportunity</th>
                  <th className="py-2.5 px-4">Deterministic Fit</th>
                  <th className="py-2.5 px-4">Applied At</th>
                  <th className="py-2.5 px-4">Current Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentApplications.map((app) => (
                  <tr key={app.id} className="hover:bg-[#F8FBFE] transition">
                    <td className="py-2.5 px-4 font-semibold text-[#15243D]">
                      {app.studentName}
                    </td>
                    <td className="py-2.5 px-4 text-[#52627A]">
                      {app.opportunityTitle}
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge variant="indigo" size="sm">
                        {app.matchScore}% Fit
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4 text-[#52627A] text-[11px]">
                      {new Date(app.appliedAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge
                        variant={
                          app.status === 'SELECTED'
                            ? 'indigo'
                            : app.status === 'SHORTLISTED'
                            ? 'emerald'
                            : app.status === 'INTERVIEW'
                            ? 'blue'
                            : app.status === 'REJECTED'
                            ? 'rose'
                            : 'slate'
                        }
                        size="sm"
                      >
                        {app.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onNavigate('opportunity-candidates', app.opportunityId)}
                      >
                        Review
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Opportunity Architect Creation Modal */}
      <OpportunityArchitectModal
        isOpen={isArchitectOpen}
        onClose={() => setIsArchitectOpen(false)}
        onSave={onSaveOpportunity}
        industryId={resolvedIndustryId}
      />
    </div>
  );
};

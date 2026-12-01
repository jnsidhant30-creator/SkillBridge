import React, { useState, useMemo } from 'react';
import {
 AlertCircle,
 ArrowLeft,
 Award,
 Calendar,
 CheckCircle2,
 ChevronDown,
 Clock,
 Filter,
 GraduationCap,
 Layers,
 MapPin,
 Search,
 SlidersHorizontal,
 UserCheck,
 Users,
} from 'lucide-react';
import { Application, ApplicationStatus } from '../../types/application';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';
import { CandidateDossierModal } from './CandidateDossierModal';
import { RecruitmentService, CandidateFilterOptions, CandidateSortOption } from '../../services/recruitmentService';
import { ApplicationService } from '../../services/applicationService';

interface OpportunityApplicationsViewProps {
 opportunityId: string;
 industryId?: string;
 opportunities: Opportunity[];
 applications: Application[];
 students: Student[];
 onBack: () => void;
 onStatusChange: (appId: string, status: ApplicationStatus, notes?: string) => void;
}

const STATUS_CONFIG: Record<
 ApplicationStatus,
 { label: string; bg: string; text: string; border: string }
> = {
 APPLIED: { label: 'Applied', bg: 'bg-slate-100', text: 'text-[#15243D]', border: 'border-slate-300' },
 UNDER_REVIEW: { label: 'Under Review', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
 SHORTLISTED: { label: 'Shortlisted', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
 INTERVIEW: { label: 'Interview', bg: 'bg-[#EFF6FF]', text: 'text-[#1457D9]', border: 'border-[#BFDBFE]' },
 SELECTED: { label: 'Selected / Offer', bg: 'bg-[#EAF4FF]', text: 'text-[#1457D9]', border: 'border-[#DBE8F7]' },
 REJECTED: { label: 'Rejected', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
 WITHDRAWN: { label: 'Withdrawn', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
};

export const OpportunityApplicationsView: React.FC<OpportunityApplicationsViewProps> = ({
 opportunityId,
 industryId,
 opportunities,
 applications,
 students,
 onBack,
 onStatusChange,
}) => {
 const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
 const [searchQuery, setSearchQuery] = useState('');
 const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'ALL'>('ALL');
 const [minScoreFilter, setMinScoreFilter] = useState<number>(0);
 const [branchFilter, setBranchFilter] = useState<string>('ALL');
 const [sortBy, setSortBy] = useState<CandidateSortOption>('MATCH_SCORE_DESC');

 // Verify ownership and load data via RecruitmentService
 const resolvedIndustryId = RecruitmentService.resolveCurrentIndustryId(industryId);
 const opportunity = opportunities.find((o) => o.id === opportunityId);

 // Check if opportunity exists and belongs to current industry
 const isOwner = opportunity && opportunity.industryId === resolvedIndustryId;

 // Filter applications for this opportunity
 const oppApplications = useMemo(() => {
 if (!isOwner || !opportunity) return [];

 let list = applications.filter((a) => a.opportunityId === opportunityId);

 // Search query
 if (searchQuery.trim()) {
 const q = searchQuery.toLowerCase();
 list = list.filter(
 (a) =>
 a.studentName.toLowerCase().includes(q) ||
 (a.studentBranch || '').toLowerCase().includes(q) ||
 (a.studentDegree || '').toLowerCase().includes(q)
 );
 }

 // Status filter
 if (statusFilter !== 'ALL') {
 list = list.filter((a) => a.status === statusFilter);
 }

 // Min score filter
 if (minScoreFilter > 0) {
 list = list.filter((a) => a.matchScore >= minScoreFilter);
 }

 // Branch filter
 if (branchFilter !== 'ALL') {
 list = list.filter((a) => (a.studentBranch || '') === branchFilter);
 }

 // Sorting
 list = [...list].sort((a, b) => {
 if (sortBy === 'MATCH_SCORE_DESC') return b.matchScore - a.matchScore;
 if (sortBy === 'APPLIED_AT_DESC') return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
 if (sortBy === 'NAME_ASC') return a.studentName.localeCompare(b.studentName);
 return 0;
 });

 return list;
 }, [applications, opportunityId, isOwner, opportunity, searchQuery, statusFilter, minScoreFilter, branchFilter, sortBy]);

 // Unique branches for filter dropdown
 const uniqueBranches = useMemo(() => {
 const branches = new Set<string>();
 applications
 .filter((a) => a.opportunityId === opportunityId && a.studentBranch)
 .forEach((a) => branches.add(a.studentBranch!));
 return Array.from(branches);
 }, [applications, opportunityId]);

 if (!opportunity) {
 return (
 <div className="bg-white rounded-lg border border-[#DBE8F7] p-8 text-center space-y-4 shadow-sm">
 <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
 <h2 className="text-xl font-bold text-[#15243D]">Opportunity Not Found</h2>
 <p className="text-sm text-[#52627A] max-w-md mx-auto">
 The requested opportunity ({opportunityId}) does not exist in the recruitment directory.
 </p>
 <button
 onClick={onBack}
 className="inline-flex items-center space-x-2 px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white text-xs font-semibold rounded-lg shadow-sm transition"
 >
 <ArrowLeft className="w-4 h-4" />
 <span>Return to Recruitment Dashboard</span>
 </button>
 </div>
 );
 }

 if (!isOwner) {
 return (
 <div className="bg-white rounded-lg border border-rose-200 p-8 text-center space-y-4 shadow-sm">
 <div className="w-12 h-12 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
 <AlertCircle className="w-6 h-6" />
 </div>
 <h2 className="text-xl font-bold text-[#15243D]">Access Denied: Enterprise Boundary Enforcement</h2>
 <p className="text-sm text-[#52627A] max-w-lg mx-auto">
 Industry partner <strong className="text-[#15243D]">{resolvedIndustryId}</strong> does not own this opportunity. SkillBridge strictly blocks enterprise recruiters from accessing another company&apos;s applicants and candidate pipeline.
 </p>
 <button
 onClick={onBack}
 className="inline-flex items-center space-x-2 px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
 >
 <ArrowLeft className="w-4 h-4" />
 <span>Back to My Recruitment Dashboard</span>
 </button>
 </div>
 );
 }

 return (
 <div className="space-y-4">
 {/* Top Breadcrumb & Opportunity Header */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 shadow-sm space-y-4">
 <div className="flex items-center justify-between">
 <button
 onClick={onBack}
 className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#52627A] hover:text-[#1457D9] transition"
 >
 <ArrowLeft className="w-4 h-4" />
 <span>Back to Opportunities</span>
 </button>
 <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-slate-100 text-[#15243D] border border-[#DBE8F7]">
 Ownership Verified: {opportunity.companyName}
 </span>
 </div>

 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-[#DBE8F7]">
 <div>
 <div className="flex items-center space-x-2">
 <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
 {opportunity.type}
 </span>
 <span className="text-xs text-[#52627A] font-medium">
 {opportunity.workplaceType || 'HYBRID'} · {opportunity.location}
 </span>
 <span
 className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
 opportunity.status === 'PUBLISHED' || opportunity.status === 'OPEN'
 ? 'bg-emerald-100 text-emerald-800'
 : 'bg-slate-100 text-[#52627A]'
 }`}
 >
 {opportunity.status}
 </span>
 </div>
 <h1 className="text-xl font-bold text-[#15243D] mt-1">
 {opportunity.title} · Candidate Applications
 </h1>
 <p className="text-xs text-[#52627A] mt-0.5">
 Deterministic matching engine evaluated {oppApplications.length} applied candidates. Industry recruiter retains final hiring responsibility.
 </p>
 </div>

 <div className="flex items-center space-x-3 bg-[#F8FBFE] p-3 rounded-lg border border-[#DBE8F7]">
 <div className="text-right">
 <span className="text-[11px] text-[#52627A] block uppercase font-medium">Total Applicants</span>
 <span className="text-xl font-bold text-[#15243D]">{oppApplications.length}</span>
 </div>
 <div className="h-8 w-px bg-slate-200" />
 <div className="text-right">
 <span className="text-[11px] text-[#52627A] block uppercase font-medium">Openings</span>
 <span className="text-xl font-bold text-[#1457D9]">{opportunity.openingsCount}</span>
 </div>
 </div>
 </div>

 {/* Required benchmark skills pills */}
 <div className="flex flex-wrap items-center gap-2 pt-2">
 <span className="text-xs font-semibold text-[#52627A]">Benchmark Criteria:</span>
 {(opportunity.requiredSkills || []).map((req) => (
 <span
 key={req.name}
 className="text-xs bg-slate-100 text-[#15243D] px-2.5 py-1 rounded-lg border border-[#DBE8F7] font-medium"
 >
 {req.name}: <strong className="text-[#1457D9]">{req.score}+</strong>
 </span>
 ))}
 </div>
 </div>

 {/* Filter and Sorting Toolbar */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] p-3 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
 <div className="flex flex-wrap items-center gap-2 w-full md:w-auto flex-1">
 <div className="relative w-full md:max-w-xs flex-1 min-w-[140px]">
 <Search className="w-4 h-4 text-[#52627A] absolute left-3 top-2.5" />
 <input
 type="text"
 aria-label="Search candidate name or branch"
 placeholder="Search candidate name or branch..."
 value={searchQuery}
 onChange={(e) => setSearchQuery(e.target.value)}
 className="w-full pl-9 pr-3 py-2 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] focus:outline-none focus:ring-2 focus:ring-[#20BDF3]"
 />
 </div>

 {/* Status Filter */}
 <select
 aria-label="Filter by application status"
 value={statusFilter}
 onChange={(e) => setStatusFilter(e.target.value as ApplicationStatus | 'ALL')}
 className="py-2 px-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:outline-none focus:ring-2 focus:ring-[#20BDF3]"
 >
 <option value="ALL">All Statuses</option>
 <option value="APPLIED">Applied</option>
 <option value="UNDER_REVIEW">Under Review</option>
 <option value="SHORTLISTED">Shortlisted</option>
 <option value="INTERVIEW">Interview</option>
 <option value="SELECTED">Selected / Offer</option>
 <option value="REJECTED">Rejected</option>
 <option value="WITHDRAWN">Withdrawn</option>
 </select>

 {/* Min Score Filter */}
 <select
 aria-label="Filter by minimum match score"
 value={minScoreFilter}
 onChange={(e) => setMinScoreFilter(Number(e.target.value))}
 className="py-2 px-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:outline-none focus:ring-2 focus:ring-[#20BDF3]"
 >
 <option value={0}>Any Match Score</option>
 <option value={80}>≥ 80% (High Fit)</option>
 <option value={70}>≥ 70% (Solid Fit)</option>
 <option value={50}>≥ 50% (Moderate)</option>
 </select>

 {/* Branch Filter */}
 {uniqueBranches.length > 0 && (
 <select
 aria-label="Filter by academic branch"
 value={branchFilter}
 onChange={(e) => setBranchFilter(e.target.value)}
 className="py-2 px-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:outline-none focus:ring-2 focus:ring-[#20BDF3]"
 >
 <option value="ALL">All Branches</option>
 {uniqueBranches.map((b) => (
 <option key={b} value={b}>
 {b}
 </option>
 ))}
 </select>
 )}
 </div>

 {/* Sort By */}
 <div className="flex items-center space-x-2 w-full md:w-auto justify-end">
 <span className="text-[#52627A] font-medium whitespace-nowrap">Sort:</span>
 <select
 aria-label="Sort candidates"
 value={sortBy}
 onChange={(e) => setSortBy(e.target.value as CandidateSortOption)}
 className="py-2 px-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-semibold focus:outline-none focus:ring-2 focus:ring-[#20BDF3]"
 >
 <option value="MATCH_SCORE_DESC">Match Score (High to Low)</option>
 <option value="APPLIED_AT_DESC">Application Date (Recent)</option>
 <option value="NAME_ASC">Candidate Name (A-Z)</option>
 </select>
 </div>
 </div>

 {/* Candidate Applications List Table */}
 {oppApplications.length === 0 ? (
 <div className="bg-white rounded-lg border border-[#DBE8F7] p-12 text-center space-y-3 shadow-sm">
 <Users className="w-10 h-10 text-[#52627A] mx-auto" />
 <h3 className="text-base font-bold text-[#15243D]">No Candidate Applications Found</h3>
 <p className="text-xs text-[#52627A] max-w-md mx-auto">
 {searchQuery || statusFilter !== 'ALL' || minScoreFilter > 0
 ? 'No candidates match your active filters. Try resetting search queries or status criteria.'
 : 'There are currently no candidate applications submitted for this opportunity.'}
 </p>
 </div>
 ) : (
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs overflow-hidden min-w-0">
 <div className="w-full overflow-x-auto min-w-0">
 <table className="w-full text-left text-xs">
 <thead className="bg-[#F8FBFE] text-[#52627A] font-bold border-b border-[#DBE8F7] text-[11px]">
 <tr>
 <th className="py-2 px-3 text-xs">Candidate</th>
 <th className="py-2 px-3 text-xs">Academic Background</th>
 <th className="py-2 px-3 text-xs">Deterministic Fit</th>
 <th className="py-2 px-3 text-xs">Key Verified Skills</th>
 <th className="py-2 px-3 text-xs">Applied Date</th>
 <th className="py-2 px-3 text-xs">Stage / Status</th>
 <th className="py-2 px-3 text-xs text-right">Action</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {oppApplications.map((app) => {
 const student = students.find((s) => s.uid === app.studentId);
 const candidateName = (app.studentName || student?.fullName || (student as { name?: string })?.name || 'Candidate').trim();
 const candidateInitials = candidateName.split(' ').filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase() || 'C';
 const statusConf = STATUS_CONFIG[app.status] || STATUS_CONFIG.APPLIED;
 const appliedDate = app.appliedAt
 ? new Date(app.appliedAt).toLocaleDateString('en-US', {
 month: 'short',
 day: 'numeric',
 year: 'numeric',
 })
 : 'Pending';

 return (
 <tr
 key={app.id}
 className="hover:bg-[#F8FBFE]/70 transition cursor-pointer"
 onClick={() => setSelectedApplication(app)}
 >
 <td className="py-2 px-3 text-xs">
 <div className="flex items-center space-x-3">
 <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] text-[#1457D9] flex items-center justify-center font-bold text-xs">
 {candidateInitials}
 </div>
 <div>
 <span className="font-bold text-[#15243D] block">{candidateName}</span>
 <span className="text-[11px] text-[#52627A]">{app.studentEmail || student?.email || 'No email listed'}</span>
 </div>
 </div>
 </td>

 <td className="py-2 px-3 text-xs">
 <span className="font-medium text-[#15243D] block">
 {app.studentDegree || 'B.Tech'} · {app.studentBranch || 'Engineering'}
 </span>
 <span className="text-[11px] text-[#52627A]">
 {app.studentLocation || student?.location || 'India'}
 </span>
 </td>

 <td className="py-2 px-3 text-xs">
 <div className="flex items-center space-x-2">
 <div
 className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs border ${
 app.matchScore >= 80
 ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
 : app.matchScore >= 60
 ? 'bg-[#EAF4FF] text-[#1457D9] border-[#DBE8F7]'
 : 'bg-slate-100 text-[#15243D] border-[#DBE8F7]'
 }`}
 >
 {app.matchScore}%
 </div>
 <div className="text-[10px] text-[#52627A]">
 <div>Skill: {app.matchBreakdown?.skillScore || 0}/50</div>
 <div>Qual: {app.matchBreakdown?.qualificationScore || 0}/15</div>
 </div>
 </div>
 </td>

 <td className="py-2 px-3 text-xs">
 <div className="flex flex-wrap gap-1 max-w-xs">
 {(app.skillMatchItems || []).slice(0, 3).map((item) => (
 <span
 key={item.name}
 className={`text-[10px] px-2 py-0.5 rounded font-medium border ${
 item.gap === 0
 ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
 : 'bg-slate-100 text-[#15243D] border-[#DBE8F7]'
 }`}
 >
 {item.name}: {item.studentScore}
 </span>
 ))}
 {(app.skillMatchItems || []).length > 3 && (
 <span className="text-[10px] text-[#52627A] font-semibold self-center">
 +{(app.skillMatchItems || []).length - 3} more
 </span>
 )}
 </div>
 </td>

 <td className="py-2 px-3 text-xs text-[#52627A] whitespace-nowrap">
 <div className="flex items-center space-x-1.5 text-[11px]">
 <Calendar className="w-3.5 h-3.5 text-[#52627A]" />
 <span>{appliedDate}</span>
 </div>
 </td>

 <td className="py-2 px-3 text-xs">
 <span
 className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase border ${statusConf.bg} ${statusConf.text} ${statusConf.border}`}
 >
 {statusConf.label}
 </span>
 </td>

 <td className="py-2 px-3 text-xs text-right">
 <button
 onClick={(e) => {
 e.stopPropagation();
 setSelectedApplication(app);
 }}
 className="px-3 py-1.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold text-xs transition-colors cursor-pointer"
 >
 View Dossier
 </button>
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 </div>
 )}

 {/* Candidate Dossier Detail Modal */}
 {selectedApplication && (
 <CandidateDossierModal
 application={selectedApplication}
 candidate={students.find((s) => s.uid === selectedApplication.studentId)}
 onClose={() => setSelectedApplication(null)}
 onStatusChange={(appId, status, notes) => {
 onStatusChange(appId, status, notes);
 // Refresh local selected app state
 const updated = ApplicationService.getApplications().find((a) => a.id === appId);
 if (updated) setSelectedApplication(updated);
 }}
 />
 )}
 </div>
 );
};

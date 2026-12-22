import React, { useEffect, useState } from 'react';
import {
 AlertCircle,
 AlertTriangle,
 ArrowLeft,
 ArrowRight,
 Award,
 BarChart3,
 BookOpen,
 Briefcase,
 Building2,
 CheckCircle2,
 Clock,
 Compass,
 Download,
 FileSpreadsheet,
 FileText,
 Filter,
 GraduationCap,
 Layers,
 LayoutDashboard,
 MessageSquare,
 RefreshCw,
 Search,
 ShieldCheck,
 TrendingDown,
 TrendingUp,
 Users,
} from 'lucide-react';
import { InstitutionAnalyticsService } from '../../services/institutionAnalyticsService';
import { AnalyticsService } from '../../services/analyticsService';
import { AffiliationRequestRecord, AffiliationService } from '../../services/affiliationService';
import { CertificationService } from '../../services/certificationService';
import { Certification } from '../../types/certification';
import { useFirebaseAuth } from '../../context/AuthContext';
import { isUnitTestFixtureMode } from '../../lib/runtimeMode';
import { UserRole } from '../../types/user';
import { InstitutionAnalyticsPayload } from '../../types/institutionAnalytics';
import { ReportMetadata, TimeRangeFilter, InstitutionFilterOptions } from '../../types/analytics';
import { Student } from '../../types/user';
import { StatCard } from '../common/ui/StatCard';
import { Badge } from '../common/ui/Badge';
import { Button } from '../common/ui/Button';
import { Card } from '../common/ui/Card';
import {
 INSTITUTION_MODULE_GROUPS,
 INSTITUTION_MODULES,
 InstitutionIconKey,
 InstitutionModuleConfig,
 InstitutionSectionKey,
} from './institutionModules';

interface InstitutionDashboardProps {
 onInspectStudent?: (student: Student) => void;
 initialSection?: string;
 onNavigateTab?: (tabId: string) => void;
}

type SectionKey = InstitutionSectionKey;

function renderModuleIcon(iconKey: InstitutionIconKey): React.ReactNode {
 const iconProps = { className: 'w-5 h-5' };
 switch (iconKey) {
 case 'briefcase':
 return <Briefcase {...iconProps} />;
 case 'file-text':
 return <FileText {...iconProps} />;
 case 'award':
 return <Award {...iconProps} />;
 case 'shield-check':
 return <ShieldCheck {...iconProps} />;
 case 'layout-dashboard':
 return <LayoutDashboard {...iconProps} />;
 case 'bar-chart':
 return <BarChart3 {...iconProps} />;
 case 'alert-triangle':
 return <AlertTriangle {...iconProps} />;
 case 'trending-up':
 return <TrendingUp {...iconProps} />;
 case 'layers':
 return <Layers {...iconProps} />;
 case 'check-circle':
 return <CheckCircle2 {...iconProps} />;
 case 'book-open':
 return <BookOpen {...iconProps} />;
 case 'compass':
 return <Compass {...iconProps} />;
 case 'building':
 return <Building2 {...iconProps} />;
 case 'search':
 return <Search {...iconProps} />;
 case 'message-square':
 return <MessageSquare {...iconProps} />;
 case 'users':
 return <Users {...iconProps} />;
 default:
 return <Layers {...iconProps} />;
 }
}

export const InstitutionDashboard: React.FC<InstitutionDashboardProps> = ({
 initialSection = 'overview',
 onNavigateTab,
}) => {
 const { customRole, currentUser } = useFirebaseAuth();
  const effectiveRole: UserRole =
    customRole && ['INSTITUTION', 'ADMIN', 'STUDENT', 'INDUSTRY'].includes(customRole)
      ? (customRole as UserRole)
      : 'INSTITUTION';
 const [activeSection, setActiveSection] = useState<SectionKey>(
 (initialSection as SectionKey) || 'overview'
 );
 const [analytics, setAnalytics] = useState<InstitutionAnalyticsPayload | null>(null);
 const [isLoading, setIsLoading] = useState<boolean>(true);
 const [error, setError] = useState<string | null>(null);
 const [skillSearchQuery, setSkillSearchQuery] = useState<string>('');
 const [gapFilter, setGapFilter] = useState<'ALL' | 'MAJOR' | 'IMPROVEMENT' | 'STRONG'>('ALL');

 // Cohort & Time Filters
 const [gradYearFilter, setGradYearFilter] = useState<string>('ALL');
 const [deptFilter, setDeptFilter] = useState<string>('ALL');
 const [timeRangeFilter, setTimeRangeFilter] = useState<TimeRangeFilter>('ALL');

 // Reports
 const [showReportModal, setShowReportModal] = useState<boolean>(false);
 const [selectedReportType, setSelectedReportType] = useState<'SKILL_GAP' | 'INDUSTRY_DEMAND' | 'INTERNSHIP' | 'PLACEMENT'>('SKILL_GAP');
 const [previewReport, setPreviewReport] = useState<ReportMetadata | null>(null);

 // Authoritative Affiliation & Credential Verification Queues (Stage 9)
 const [affiliationRequests, setAffiliationRequests] = useState<AffiliationRequestRecord[]>([]);
 const [cohortCertifications, setCohortCertifications] = useState<(Certification & { studentName?: string })[]>([]);
 const [verificationLoading, setVerificationLoading] = useState<boolean>(false);
 const [verificationError, setVerificationError] = useState<string | null>(null);
 const [verificationBusyId, setVerificationBusyId] = useState<string | null>(null);

 const resolvedInstitutionId = analytics?.institutionId || currentUser?.uid || '';

 const loadVerificationQueues = async () => {
  if (!resolvedInstitutionId || isUnitTestFixtureMode()) return;
  setVerificationLoading(true);
  setVerificationError(null);
  try {
   const [affReqs, certs] = await Promise.all([
    AffiliationService.fetchInstitutionRequests(resolvedInstitutionId),
    CertificationService.fetchInstitutionCohortCertifications(resolvedInstitutionId),
   ]);
   setAffiliationRequests(affReqs);
   setCohortCertifications(certs);
  } catch (err: any) {
   setVerificationError(err?.message || 'Unable to load verification queues.');
  } finally {
   setVerificationLoading(false);
  }
 };

 useEffect(() => {
  if (activeSection === 'certifications') {
   loadVerificationQueues();
  }
 }, [activeSection, resolvedInstitutionId]);

 const handleReviewAffiliation = async (
  req: AffiliationRequestRecord,
  decision: 'VERIFIED' | 'REJECTED' | 'REVOKED'
 ) => {
  setVerificationBusyId(req.id);
  setVerificationError(null);
  try {
   await AffiliationService.reviewAffiliationRequest({
    studentUid: req.studentId,
    institutionId: req.institutionId,
    decision,
   });
   await Promise.all([loadVerificationQueues(), fetchAnalytics()]);
  } catch (err: any) {
   setVerificationError(err?.message || 'Affiliation review failed.');
  } finally {
   setVerificationBusyId(null);
  }
 };

 const handleReviewCertification = async (
  cert: Certification & { studentName?: string },
  decision: 'VERIFIED' | 'REJECTED' | 'REVOKED'
 ) => {
  setVerificationBusyId(cert.id);
  setVerificationError(null);
  try {
   await CertificationService.reviewCertificationAuthoritative(
    cert.studentId,
    cert.id,
    decision
   );
   await Promise.all([loadVerificationQueues(), fetchAnalytics()]);
  } catch (err: any) {
   setVerificationError(err?.message || 'Certification review failed.');
  } finally {
   setVerificationBusyId(null);
  }
 };

 const fetchAnalytics = async () => {
 setIsLoading(true);
 setError(null);
 try {
 const filters: InstitutionFilterOptions = {
 graduationYear: gradYearFilter === 'ALL' ? 'ALL' : Number(gradYearFilter),
 department: deptFilter,
 timeRange: timeRangeFilter,
 };
 const data = await InstitutionAnalyticsService.getInstitutionAnalytics(effectiveRole, undefined, filters);
 setAnalytics(data);
 } catch (err: any) {
 console.error('Failed to load institution analytics:', err);
 setError(err?.message || 'Failed to load institutional analytics.');
 } finally {
 setIsLoading(false);
 }
 };

 useEffect(() => {
 fetchAnalytics();
 }, [gradYearFilter, deptFilter, timeRangeFilter]);

 useEffect(() => {
 setActiveSection((initialSection as SectionKey) || 'overview');
 }, [initialSection]);

 const handleOpenReportModal = async (type: 'SKILL_GAP' | 'INDUSTRY_DEMAND' | 'INTERNSHIP' | 'PLACEMENT') => {
 setSelectedReportType(type);
 const filters: InstitutionFilterOptions = {
 graduationYear: gradYearFilter === 'ALL' ? 'ALL' : Number(gradYearFilter),
 department: deptFilter,
 timeRange: timeRangeFilter,
 };
 const report = await InstitutionAnalyticsService.generateReport(type, filters, undefined, effectiveRole);
 setPreviewReport(report);
 setShowReportModal(true);
 };

 const handleDownloadCSV = () => {
 if (!previewReport) return;
 const csv = InstitutionAnalyticsService.exportReportToCSV(previewReport);
 AnalyticsService.triggerCSVDownload(csv, `${previewReport.reportId}.csv`);
 };

 // Filtered skills in Skill Intelligence
 const filteredSkills = (analytics?.skills || []).filter((s) =>
 s.skill.toLowerCase().includes(skillSearchQuery.trim().toLowerCase())
 );

 // Filtered gaps in Skill Gaps
 const filteredGaps = (analytics?.skillGaps || []).filter((g) => {
 if (gapFilter === 'MAJOR') return g.gapDistribution.majorGap > 0;
 if (gapFilter === 'IMPROVEMENT') return g.gapDistribution.needsImprovement > 0;
 if (gapFilter === 'STRONG') return g.gapDistribution.strong > 0;
 return true;
 });

 if (isLoading) {
 return (
 <div className="flex flex-col items-center justify-center min-h-[420px] p-8 space-y-4">
 <RefreshCw className="w-8 h-8 text-[#1457D9] animate-spin" />
 <p className="text-[#52627A] text-sm font-medium">
 Aggregating institutional skill intelligence from real student and opportunity records...
 </p>
 </div>
 );
 }

 if (error || !analytics) {
 return (
 <div className="p-8 max-w-2xl mx-auto text-center space-y-4 bg-rose-50 border border-rose-200 rounded-lg">
 <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
 <h2 className="text-lg font-bold text-rose-900">Institutional Intelligence Unavailable</h2>
 <p className="text-sm text-rose-700">{error || 'Unable to retrieve cohort analytics.'}</p>
 <button
 onClick={fetchAnalytics}
 className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition"
 >
 Retry Analytics Engine
 </button>
 </div>
 );
 }

 const { overview, skills, skillGaps, industryDemand, supplyVsDemand, internships, applications, recruitment, certifications } = analytics;
	const demandSkills: any[] = industryDemand?.skills || (industryDemand as any)?.topDemandedSkills || [];
  const totalPlacementOffers =
    (analytics as any)?.placements?.totalOffers ??
    (overview as any)?.totalPlacementOffers ??
    overview.selectedCandidates ??
    0;
  const acceptedPlacementsCount =
    (analytics as any)?.placements?.acceptedOffers ??
    (overview as any)?.totalAcceptedPlacements ??
    0;
  const joinedPlacementsCount =
    (analytics as any)?.placements?.joinedPlacements ??
    (analytics as any)?.placements?.joined ??
    (overview as any)?.totalJoinedPlacements ??
    0;

  const activeModuleMeta = INSTITUTION_MODULES.find((m) => m.section === activeSection);

  const handleOpenModule = (mod: InstitutionModuleConfig) => {
    if (onNavigateTab) {
      onNavigateTab(mod.tabId);
      return;
    }
    if (mod.section) {
      setActiveSection(mod.section);
    }
  };

  const handleBackToDashboard = () => {
    if (onNavigateTab) {
      onNavigateTab('inst-overview');
      return;
    }
    setActiveSection('overview');
  };

  const renderReportModal = () => {
    if (!showReportModal || !previewReport) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
        <div className="bg-white rounded-lg max-w-2xl w-full border border-[#DBE8F7] shadow-md overflow-hidden flex flex-col max-h-[85vh]">
          <div className="p-5 border-b border-[#DBE8F7] flex items-center justify-between">
            <div>
              <h3 className="font-bold text-[#15243D] text-lg">{previewReport.title}</h3>
              <p className="text-xs text-[#52627A]">
                {previewReport.scope} · Generated {new Date(previewReport.generatedAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReportModal(false)}
              className="text-[#52627A] hover:text-[#15243D] text-lg font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(['SKILL_GAP', 'INDUSTRY_DEMAND', 'INTERNSHIP', 'PLACEMENT'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleOpenReportModal(type)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    selectedReportType === type
                      ? 'bg-[#1457D9] text-white'
                      : 'bg-slate-100 text-[#15243D] hover:bg-slate-200'
                  }`}
                >
                  {type.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            {previewReport.summaryNotes && (
              <div className="p-3 bg-[#EAF4FF] rounded-lg text-xs text-[#1457D9] border border-[#DBE8F7]">
                {previewReport.summaryNotes}
              </div>
            )}

            <div className="border border-[#DBE8F7] rounded-lg overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FBFE] text-[#52627A]">
                  <tr>
                    {previewReport.dataHeaders.map((h, i) => (
                      <th key={i} className="py-2.5 px-3 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewReport.dataRows.length === 0 ? (
                    <tr>
                      <td colSpan={previewReport.dataHeaders.length} className="py-4 text-center text-[#52627A]">
                        No records match this report scope.
                      </td>
                    </tr>
                  ) : (
                    previewReport.dataRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((val, cIdx) => (
                          <td key={cIdx} className="py-2 px-3 text-[#15243D]">
                            {String(val)}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4 border-t border-[#DBE8F7] flex justify-end gap-3 bg-[#F8FBFE]">
            <button
              type="button"
              onClick={() => setShowReportModal(false)}
              className="px-4 py-2 text-xs font-semibold text-[#15243D] hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Close
            </button>
            <button
              id="btn-download-institution-csv"
              type="button"
              onClick={handleDownloadCSV}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (activeSection === 'overview') {
    return (
      <div className="space-y-6 w-full pb-6">
        {/* Top Heading + Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#15243D]">
                Institution Dashboard
              </h1>
              {analytics.institutionName && (
                <Badge variant="emerald" dot>
                  {analytics.institutionName}
                </Badge>
              )}
            </div>
            <p className="text-sm text-[#52627A] mt-1">
              Manage cohort activity, student placements, and institutional skill insights.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              id="btn-institution-generate-report"
              variant="primary"
              onClick={() => handleOpenReportModal(selectedReportType)}
              className="h-9 px-3.5 text-xs font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4 mr-1.5" />
              Export Report
            </Button>
            <Button
              variant="secondary"
              onClick={fetchAnalytics}
              className="h-9 px-3 text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Compact Summary Strip: Students, Applications, Placements */}
        <section aria-label="Institution summary" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-lg border border-[#E2ECFA] px-4 py-2.5 shadow-2xs flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#1457D9] flex items-center justify-center shrink-0">
              <Users className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-[#52627A]">Students</p>
                <p className="text-lg font-bold tracking-tight text-[#15243D] tabular-nums">
                  {overview.totalStudents}
                </p>
              </div>
              <p className="text-[11px] text-[#64748B] truncate">
                {overview.studentsWithCompletedProfiles} completed profiles
              </p>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#E2ECFA] px-4 py-2.5 shadow-2xs flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F0F9FF] border border-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-[#52627A]">Applications</p>
                <p className="text-lg font-bold tracking-tight text-[#15243D] tabular-nums">
                  {overview.totalApplications}
                </p>
              </div>
              <p className="text-[11px] text-[#64748B] truncate">
                {internships?.publishedInternships || 0} active internships
              </p>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#E2ECFA] px-4 py-2.5 shadow-2xs flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#ECFDF5] border border-[#D1FAE5] text-[#059669] flex items-center justify-center shrink-0">
              <Award className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-[#52627A]">Placements</p>
                <p className="text-lg font-bold tracking-tight text-[#15243D] tabular-nums">
                  {totalPlacementOffers}
                </p>
              </div>
              <p className="text-[11px] text-[#64748B] truncate">
                {acceptedPlacementsCount} accepted · {joinedPlacementsCount} joined
              </p>
            </div>
          </div>
        </section>

        {/* 3-Column Grouped Module Cards Grid */}
        <section aria-label="Institution modules" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {INSTITUTION_MODULE_GROUPS.map((group) => (
            <article
              key={group.id}
              id={group.id}
              className="flex flex-col w-full h-full p-5 bg-white rounded-lg border border-[#E2ECFA] shadow-2xs"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${group.tileClass}`}
                >
                  {renderModuleIcon(group.iconKey)}
                </div>
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold text-[#15243D]">
                    {group.title}
                  </h2>
                  <p className="text-xs text-[#52627A] mt-0.5 leading-relaxed">
                    {group.description}
                  </p>
                </div>
              </div>

              <ul className="mt-4 pt-3 border-t border-[#EDF4FC] space-y-1.5 flex-1">
                {group.modules.map((mod) => (
                  <li key={mod.tabId}>
                    <a
                      id={`tab-inst-${mod.section || mod.tabId}`}
                      data-module={mod.section || mod.tabId}
                      href={mod.route}
                      onClick={(e) => {
                        e.preventDefault();
                        handleOpenModule(mod);
                      }}
                      className="group/link flex items-center justify-between gap-2.5 w-full px-2.5 py-2 rounded-md text-sm font-medium text-[#15243D] hover:bg-[#F8FBFE] hover:text-[#1457D9] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9]"
                    >
                      <span className="truncate">{mod.linkLabel || mod.title}</span>
                      <span
                        aria-hidden="true"
                        className="w-7 h-7 rounded-full bg-[#F8FBFE] border border-[#E2ECFA] text-[#64748B] group-hover/link:bg-[#EFF6FF] group-hover/link:border-[#BFDBFE] group-hover/link:text-[#1457D9] flex items-center justify-center shrink-0 transition-colors"
                      >
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-0.5" />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        {renderReportModal()}
      </div>
    );
  }

 return (
 <div className="space-y-4 w-full mx-auto pb-6">
      {/* Back Navigation & Active Module Header */}
      <div className="space-y-3">
        <div>
          <a
            href="/institution/dashboard"
            onClick={(e) => {
              e.preventDefault();
              handleBackToDashboard();
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1457D9] hover:text-[#1048B8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] rounded"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </a>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#15243D]">
                {activeModuleMeta?.title || 'Institution Module'}
              </h1>
              {analytics.institutionName && (
                <Badge variant="emerald" dot>
                  {analytics.institutionName}
                </Badge>
              )}
            </div>
            {activeModuleMeta?.description && (
              <p className="text-xs sm:text-sm text-[#52627A] mt-1">
                {activeModuleMeta.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              id="btn-institution-generate-report"
              variant="primary"
              onClick={() => handleOpenReportModal(selectedReportType)}
              className="h-8.5 px-3.5 text-xs font-bold"
            >
              <FileSpreadsheet className="w-4 h-4 mr-1.5" />
              Generate & Export Report
            </Button>
            <Button
              variant="secondary"
              onClick={fetchAnalytics}
              className="h-8.5 px-3 text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Cohort & Time Range Filter Controls Bar */}
      <div className="bg-white p-3 sm:px-4 sm:py-3 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#15243D]">
            <Filter className="w-3.5 h-3.5 text-[#1457D9]" />
            <span>Cohort Filters</span>
          </div>
          <div className="h-4 w-px bg-[#DBE8F7] hidden sm:block" />

          {/* Graduation Year */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="select-grad-year" className="text-xs font-medium text-[#52627A] whitespace-nowrap">
              Grad Year:
            </label>
            <select
              id="select-grad-year"
              value={gradYearFilter}
              onChange={(e) => setGradYearFilter(e.target.value)}
              className="h-8 text-xs font-semibold bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg px-2.5 py-1 text-[#15243D] focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9] transition-all cursor-pointer"
            >
              <option value="ALL">All Cohorts</option>
              <option value="2024">2024</option>
              <option value="2025">2025</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
          </div>

          {/* Department / Branch */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="select-dept" className="text-xs font-medium text-[#52627A] whitespace-nowrap">
              Branch:
            </label>
            <select
              id="select-dept"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-8 text-xs font-semibold bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg px-2.5 py-1 text-[#15243D] focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9] transition-all cursor-pointer"
            >
              <option value="ALL">All Branches</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Information Technology">Information Technology</option>
              <option value="Electronics">Electronics</option>
            </select>
          </div>

          {/* Time Range */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="select-timerange" className="text-xs font-medium text-[#52627A] whitespace-nowrap">
              Time Range:
            </label>
            <select
              id="select-timerange"
              value={timeRangeFilter}
              onChange={(e) => setTimeRangeFilter(e.target.value as TimeRangeFilter)}
              className="h-8 text-xs font-semibold bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg px-2.5 py-1 text-[#15243D] focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9] transition-all cursor-pointer"
            >
              <option value="ALL">All Time</option>
              <option value="7D">Past 7 Days</option>
              <option value="30D">Past 30 Days</option>
              <option value="90D">Past 90 Days</option>
              <option value="YEAR">Current Calendar Year</option>
            </select>
          </div>
        </div>

        {(gradYearFilter !== 'ALL' || deptFilter !== 'ALL' || timeRangeFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setGradYearFilter('ALL');
              setDeptFilter('ALL');
              setTimeRangeFilter('ALL');
            }}
            className="h-8 px-2.5 text-xs text-[#1457D9] hover:bg-[#EAF4FF] border border-[#B9D6F7] rounded-lg font-bold cursor-pointer transition flex items-center gap-1"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Active Module Content Section */}
      <div id="active-module-content" className="pt-1 space-y-4">

        {/* SECTION 1: COHORT READINESS */}
        {activeSection === 'readiness' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <StatCard
                label="Total Enrolled Scholars"
                value={overview.totalStudents}
                badge={<Badge variant="indigo">Cohort</Badge>}
                subtext="Enrolled institutional scholars"
                icon={<Users className="w-4 h-4 text-[#1457D9]" />}
              />
              <StatCard
                label="Completed Profiles"
                value={overview.studentsWithCompletedProfiles}
                badge={
                  <Badge variant="emerald">
                    {overview.totalStudents > 0
                      ? `${Math.round((overview.studentsWithCompletedProfiles / overview.totalStudents) * 100)}%`
                      : '0%'}
                  </Badge>
                }
                subtext={`${overview.studentsWithCompletedProfiles} verified profiles ready`}
                icon={<CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              />
              <StatCard
                label="Assessed Scholars"
                value={overview.studentsWithAssessedSkills}
                badge={<Badge variant="blue">Benchmark</Badge>}
                subtext="Possessing verified skill benchmarks"
                icon={<BarChart3 className="w-4 h-4 text-blue-600" />}
              />
              <StatCard
                label="Selected / Placed"
                value={overview.selectedCandidates}
                badge={<Badge variant="indigo">{overview.totalApplications} Applied</Badge>}
                subtext={`${overview.totalPublishedOpportunities} Published postings`}
                icon={<Award className="w-4 h-4 text-[#1457D9]" />}
              />
            </div>
            {/* Highlights & Quick Summary: Analytics Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Top Cohort Skills Panel */}
            <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#EDF4FC]">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center shrink-0">
                      <BarChart3 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[#15243D]">
                        Top Cohort Skills
                      </h3>
                      <p className="text-[11px] text-[#52627A]">Highest verified proficiency across cohort</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('skills')}
                    className="text-xs text-[#1457D9] hover:text-[#0f3ea1] font-bold cursor-pointer transition"
                  >
                    View All ({skills.length}) →
                  </button>
                </div>

                <div className="pt-3">
                  {skills.length === 0 ? (
                    <div className="py-6 px-4 text-center bg-[#F8FBFE] border border-dashed border-[#DBE8F7] rounded-lg my-1">
                      <BarChart3 className="w-6 h-6 text-[#9AA8BC] mx-auto mb-1.5" />
                      <p className="text-xs font-semibold text-[#15243D]">No Assessed Skills Recorded</p>
                      <p className="text-[11px] text-[#52627A] mt-0.5">
                        No verified skill assessment data matches the selected cohort filters.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setGradYearFilter('ALL');
                          setDeptFilter('ALL');
                          setTimeRangeFilter('ALL');
                        }}
                        className="mt-2.5 inline-flex items-center px-2.5 py-1 text-xs font-semibold text-[#1457D9] bg-[#EAF4FF] hover:bg-[#D9EAFE] rounded-lg transition cursor-pointer"
                      >
                        Reset Cohort Filters
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {skills.slice(0, 5).map((s) => (
                        <div key={s.skill} className="space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-[#15243D] font-bold">{s.skill}</span>
                            <span className="text-[#52627A] text-[11px] font-medium">
                              {s.studentCount} students · avg {s.averageScore}/100
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#EDF4FC] rounded-xs overflow-hidden">
                            <div
                              className="h-full bg-[#1457D9] rounded-xs transition-all"
                              style={{
                                width: `${Math.min(
                                  (s.studentCount / (overview.totalStudents || 1)) * 100,
                                  100
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Key Industry Skill Gaps Panel */}
            <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#EDF4FC]">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-[#15243D]">
                        Key Industry Skill Gaps
                      </h3>
                      <p className="text-[11px] text-[#52627A]">Priority gaps vs current industry postings</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('gaps')}
                    className="text-xs text-[#1457D9] hover:text-[#0f3ea1] font-bold cursor-pointer transition"
                  >
                    View Diagnostics ({skillGaps.length}) →
                  </button>
                </div>

                <div className="pt-3">
                  {skillGaps.length === 0 ? (
                    <div className="py-6 px-4 text-center bg-[#F8FBFE] border border-dashed border-[#DBE8F7] rounded-lg my-1">
                      <ShieldCheck className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
                      <p className="text-xs font-semibold text-[#15243D]">No Critical Skill Gaps</p>
                      <p className="text-[11px] text-[#52627A] mt-0.5">
                        Either current cohort benchmarks meet requirements or no open requirements are published.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveSection('demand')}
                        className="mt-2.5 inline-flex items-center px-2.5 py-1 text-xs font-semibold text-[#1457D9] bg-[#EAF4FF] hover:bg-[#D9EAFE] rounded-lg transition cursor-pointer"
                      >
                        View Industry Demand
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {skillGaps.slice(0, 5).map((g) => (
                        <div
                          key={g.skillName}
                          className="p-2.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE] flex items-center justify-between text-xs"
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-[#15243D]">{g.skillName}</p>
                            <p className="text-[#52627A] text-[11px]">
                              Req: {g.requiredLevel} · Student Avg: {g.averageStudentLevel}
                            </p>
                          </div>
                          <div className="text-right">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                                g.averageGap > 15
                                  ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                  : g.averageGap > 0
                                  ? 'bg-amber-100 text-amber-700 border border-amber-200'
                                  : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {g.averageGap > 15
                                ? `Major Deficit (${g.averageGap} pts)`
                                : g.averageGap > 0
                                ? `Gap: ${g.averageGap} pts`
                                : 'Aligned'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: SKILL INTELLIGENCE */}
 {activeSection === 'skills' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Student Skill Distribution</h2>
 <p className="text-xs text-[#52627A]">
 Normalized aggregate counts of skills possessed by the student body.
 </p>
 </div>
 <div className="relative w-full sm:w-64">
 <Search className="w-4 h-4 text-[#52627A] absolute left-3 top-2.5" />
 <input
 type="text"
 placeholder="Search skills..."
 value={skillSearchQuery}
 onChange={(e) => setSkillSearchQuery(e.target.value)}
 className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-[#20BDF3] outline-none"
 />
 </div>
 </div>

 {filteredSkills.length === 0 ? (
 <div className="py-6 text-center text-[#52627A] text-xs">
 No matching student skills found.
 </div>
 ) : (
 <div className="space-y-4 pt-2">
 {/* Horizontal distribution bars */}
 <div className="space-y-3">
 {filteredSkills.slice(0, 10).map((s) => {
 const percent = Math.min(
 Math.round((s.studentCount / (overview.totalStudents || 1)) * 100),
 100
 );
 return (
 <div key={s.skill} className="space-y-1">
 <div className="flex justify-between items-center text-xs">
 <span className="font-semibold text-[#15243D]">{s.skill}</span>
 <span className="text-[#52627A] font-mono text-[11px]">
 {s.studentCount} students ({percent}%) · Avg Score: {s.averageScore}/100
 </span>
 </div>
 <div className="w-full h-3 bg-slate-100 rounded overflow-hidden flex">
 <div
 className="bg-[#1457D9] h-full rounded transition-all duration-300"
 style={{ width: `${percent}%` }}
 />
 </div>
 </div>
 );
 })}
 </div>

 {/* Table representation */}
 <div className="overflow-x-auto pt-4 border-t border-[#DBE8F7]">
 <table className="w-full text-left text-xs">
 <thead>
 <tr className="border-b border-[#DBE8F7] text-[#52627A] text-[10px]">
 <th className="py-2.5 font-bold">Skill</th>
 <th className="py-2.5 font-bold">Students</th>
 <th className="py-2.5 font-bold">Cohort Share</th>
 <th className="py-2.5 font-bold">Average Score</th>
 <th className="py-2.5 font-bold">Verified Count</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {filteredSkills.map((s) => (
 <tr key={s.skill} className="hover:bg-[#F8FBFE]/80">
 <td className="py-2.5 font-semibold text-[#15243D]">{s.skill}</td>
 <td className="py-2.5 text-[#15243D]">{s.studentCount}</td>
 <td className="py-2.5 text-[#52627A]">
 {overview.totalStudents > 0
 ? `${Math.round((s.studentCount / overview.totalStudents) * 100)}%`
 : '0%'}
 </td>
 <td className="py-2.5 font-mono text-[#15243D]">{s.averageScore}/100</td>
 <td className="py-2.5 text-emerald-600 font-medium">
 {s.verifiedCount > 0 ? `${s.verifiedCount} verified` : 'Self-declared'}
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 </div>
 )}
 </div>
 </div>
 )}

 {/* SECTION 3: SKILL GAPS */}
 {activeSection === 'gaps' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Industry Skill Gap Analytics</h2>
 <p className="text-xs text-[#52627A]">
 Calculated by canonical skill gap engine comparing student skills against requirements in published industry opportunities.
 </p>
 </div>
 <div className="flex items-center space-x-2">
 <Filter className="w-3.5 h-3.5 text-[#52627A]" />
 <select
 value={gapFilter}
 onChange={(e) => setGapFilter(e.target.value as any)}
 className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-[#15243D] focus:ring-2 focus:ring-[#20BDF3] outline-none"
 >
 <option value="ALL">All Gaps</option>
 <option value="MAJOR">Major Gaps (&gt;15 pts)</option>
 <option value="IMPROVEMENT">Needs Improvement (1-15 pts)</option>
 <option value="STRONG">Strongly Aligned</option>
 </select>
 </div>
 </div>

 {filteredGaps.length === 0 ? (
 <div className="py-6 text-center text-[#52627A] text-xs">
 No skill gap analytics match the selected filter.
 </div>
 ) : (
 <div className="overflow-x-auto min-w-0">
 <table className="w-full text-left text-xs">
 <thead>
 <tr className="border-b border-[#DBE8F7] text-[#52627A] text-[10px]">
 <th className="py-2.5 font-bold">Required Skill</th>
 <th className="py-2.5 font-bold">Industry Benchmark</th>
 <th className="py-2.5 font-bold">Student Avg Level</th>
 <th className="py-2.5 font-bold">Average Gap</th>
 <th className="py-2.5 font-bold">Students with Deficit</th>
 <th className="py-2.5 font-bold">Gap Severity Breakdown</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {filteredGaps.map((g) => (
 <tr key={g.skillName} className="hover:bg-[#F8FBFE]/80">
 <td className="py-3 font-semibold text-[#15243D]">
 <div>{g.skillName}</div>
 <span className="text-[10px] text-[#52627A] font-normal">
 Demanded by {g.opportunityCount} published {g.opportunityCount === 1 ? 'posting' : 'postings'}
 </span>
 </td>
 <td className="py-3 font-mono font-medium text-[#15243D]">{g.requiredLevel}/100</td>
 <td className="py-3 font-mono text-[#15243D]">{g.averageStudentLevel}/100</td>
 <td className="py-3 font-bold">
 <span
 className={`px-2 py-0.5 rounded text-[11px] ${
 g.averageGap > 15
 ? 'bg-rose-100 text-rose-700'
 : g.averageGap > 0
 ? 'bg-amber-100 text-amber-700'
 : 'bg-emerald-100 text-emerald-700'
 }`}
 >
 {g.averageGap > 0 ? `-${g.averageGap} pts` : 'Aligned'}
 </span>
 </td>
 <td className="py-3 text-[#15243D]">
 {g.studentsWithGap} of {overview.totalStudents} (
 {overview.totalStudents > 0
 ? Math.round((g.studentsWithGap / overview.totalStudents) * 100)
 : 0}
 %)
 </td>
 <td className="py-3">
 <div className="flex items-center space-x-2 text-[10px] font-mono">
 <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
 Strong: {g.gapDistribution.strong}
 </span>
 <span className="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
 Improvement: {g.gapDistribution.needsImprovement}
 </span>
 <span className="text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
 Major: {g.gapDistribution.majorGap}
 </span>
 </div>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}
 </div>
 </div>
 )}

 {/* SECTION 4: INDUSTRY DEMAND */}
 {activeSection === 'demand' && (
 <div className="space-y-4">
 <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
 {/* Top In-Demand Skills */}
 <div className="lg:col-span-2 bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <h3 className="text-sm font-bold text-[#15243D] flex items-center space-x-2">
 <Briefcase className="w-4 h-4 text-[#1457D9]" />
 <span>Most Requested Skills (Published Postings Only)</span>
 </h3>
 <p className="text-xs text-[#52627A]">
 Aggregated exclusively from active PUBLISHED opportunities (excluding DRAFT, CLOSED, ARCHIVED).
 </p>

 {demandSkills.length === 0 ? (
 <p className="text-xs text-[#52627A] py-6 text-center">
 No published industry opportunities available for demand analysis.
 </p>
 ) : (
 <div className="space-y-3 pt-2">
 {demandSkills.map((d: any) => (
 <div key={d.skillName} className="space-y-1">
 <div className="flex justify-between text-xs">
 <span className="font-semibold text-[#15243D]">{d.skillName}</span>
 <span className="text-[#52627A]">
 {d.opportunityCount} postings · avg req {d.averageRequiredScore}/100
 </span>
 </div>
 <div className="w-full h-2 bg-slate-100 rounded overflow-hidden">
 <div
 className="h-full bg-amber-500 rounded"
 style={{
 width: `${Math.min(
 (d.opportunityCount / (overview.totalPublishedOpportunities || 1)) * 100,
 100
 )}%`,
 }}
 />
 </div>
 </div>
 ))}
 </div>
 )}
 </div>

 {/* Opportunity Type & Work Mode Distribution */}
 <div className="space-y-4">
 {/* Types */}
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-3">
 <h4 className="text-xs font-bold text-[#15243D]">
 Opportunity Types
 </h4>
 <div className="space-y-2">
 {(industryDemand?.opportunityTypes || []).map((ot) => (
 <div
 key={ot.type}
 className="flex items-center justify-between text-xs p-2 bg-[#F8FBFE] rounded-lg"
 >
 <span className="font-medium text-[#15243D]">{ot.type}</span>
 <span className="font-bold text-[#15243D]">{ot.count}</span>
 </div>
 ))}
 </div>
 </div>

 {/* Modes */}
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-3">
 <h4 className="text-xs font-bold text-[#15243D]">
 Workplace Modes
 </h4>
 <div className="space-y-2">
 {(industryDemand?.workModes || []).map((wm) => (
 <div
 key={wm.workMode}
 className="flex items-center justify-between text-xs p-2 bg-[#F8FBFE] rounded-lg"
 >
 <span className="font-medium text-[#15243D]">{wm.workMode}</span>
 <span className="font-bold text-[#15243D]">{wm.count}</span>
 </div>
 ))}
 </div>
 </div>
 </div>
 </div>
 </div>
 )}

 {/* SECTION 5: SUPPLY VS DEMAND */}
 {activeSection === 'supply-demand' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Student Supply vs Industry Demand</h2>
 <p className="text-xs text-[#52627A]">
 Descriptive comparison between student cohort skill supply and industry demand in published opportunities.
 </p>
 </div>
 <div className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-md text-[11px] font-medium">
 Descriptive summary only &middot; No predictive hiring claims
 </div>
 </div>

 {supplyVsDemand.length === 0 ? (
 <p className="text-xs text-[#52627A] py-8 text-center">
 Insufficient data to formulate supply vs demand comparison.
 </p>
 ) : (
 <div className="overflow-x-auto min-w-0">
 <table className="w-full text-left text-xs">
 <thead>
 <tr className="border-b border-[#DBE8F7] text-[#52627A] text-[10px]">
 <th className="py-2.5 font-bold">Skill</th>
 <th className="py-2.5 font-bold">Student Supply</th>
 <th className="py-2.5 font-bold">Industry Demand</th>
 <th className="py-2.5 font-bold">Cohort Alignment Status</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {supplyVsDemand.map((sd) => (
 <tr key={sd.skill} className="hover:bg-[#F8FBFE]/80">
 <td className="py-3 font-semibold text-[#15243D]">{sd.skill}</td>
 <td className="py-3 text-[#15243D]">
 {sd.studentSupplyCount} students
 </td>
 <td className="py-3 text-[#15243D]">
 {sd.industryDemandCount} opportunities
 </td>
 <td className="py-3">
 <span
 className={`px-2 py-0.5 rounded text-[10px] font-bold ${
 sd.status === 'SURPLUS'
 ? 'bg-blue-100 text-blue-700'
 : sd.status === 'BALANCED'
 ? 'bg-emerald-100 text-emerald-700'
 : sd.status === 'DEFICIT'
 ? 'bg-amber-100 text-amber-700'
 : 'bg-rose-100 text-rose-700'
 }`}
 >
 {sd.status}
 </span>
 </td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}
 </div>
 </div>
 )}

 {/* SECTION 6: INTERNSHIP ANALYTICS */}
 {activeSection === 'internships' && (
 <div className="space-y-4">
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-1">
 <span className="text-xs font-semibold text-[#52627A] uppercase">Published Internships</span>
 <p className="text-2xl font-bold text-[#15243D]">{internships.publishedInternships}</p>
 <p className="text-xs text-[#52627A]">Filtered by opportunityType == INTERNSHIP</p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-1">
 <span className="text-xs font-semibold text-[#52627A] uppercase">Internship Applications</span>
 <p className="text-2xl font-bold text-[#15243D]">{internships.totalInternshipApplications}</p>
 <p className="text-xs text-[#52627A]">Total applications toward internships</p>
 </div>

 <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-xs space-y-1">
 <span className="text-xs font-semibold text-[#52627A] uppercase">Internship Selections</span>
 <p className="text-2xl font-bold text-emerald-600">
 {internships.applicationsByStatus.SELECTED || 0}
 </p>
 <p className="text-xs text-[#52627A]">Candidates selected for internships</p>
 </div>
 </div>

 <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-3">
 <h4 className="text-xs font-bold text-[#15243D]">
 Internship Applications by Stage
 </h4>
 <div className="space-y-2">
 {Object.entries(internships?.applicationsByStatus || {}).map(([status, count]) => (
 <div
 key={status}
 className="flex items-center justify-between text-xs p-2.5 bg-[#F8FBFE] rounded-lg"
 >
 <span className="font-semibold text-[#15243D]">{status}</span>
 <span className="font-mono font-bold text-[#15243D]">{count}</span>
 </div>
 ))}
 </div>
 </div>

 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-3">
 <h4 className="text-xs font-bold text-[#15243D]">
 Internships by Location
 </h4>
 {internships.internshipsByLocation.length === 0 ? (
 <p className="text-xs text-[#52627A] py-6 text-center">No internships recorded.</p>
 ) : (
 <div className="space-y-2">
 {internships.internshipsByLocation.map((loc) => (
 <div
 key={loc.location}
 className="flex items-center justify-between text-xs p-2.5 bg-[#F8FBFE] rounded-lg"
 >
 <span className="font-semibold text-[#15243D]">{loc.location}</span>
 <span className="font-mono font-bold text-[#15243D]">{loc.count}</span>
 </div>
 ))}
 </div>
 )}
 </div>
 </div>
 </div>
 )}

 {/* SECTION 7: APPLICATION PIPELINE */}
 {activeSection === 'pipeline' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Application Pipeline Telemetry</h2>
 <p className="text-xs text-[#52627A]">
 Aggregate distribution across recruitment pipeline stages. Private individual student records remain confidential.
 </p>
 </div>
 <span className="text-xs font-bold text-[#1457D9] bg-[#EAF4FF] px-3 py-1 rounded border border-[#DBE8F7]">
 {applications.totalApplications} Total Applications
 </span>
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-2">
 {Object.entries(applications?.statusDistribution || (applications as any)?.statusBreakdown || {}).map(([status, count]) => (
 <div
 key={status}
 className="p-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-center space-y-1"
 >
 <p className="text-[10px] font-bold text-[#52627A] truncate">
 {status}
 </p>
 <p className="text-xl font-bold text-[#15243D]">{typeof count === 'number' ? count : '—'}</p>
 </div>
 ))}
 </div>

 <div className="pt-4 border-t border-[#DBE8F7]">
 <h4 className="text-xs font-bold text-[#15243D] mb-3">
 Applications by Opportunity Type
 </h4>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
 {(applications?.applicationsByOpportunityType || (applications as any)?.topTargetRoles || []).map((item: any, idx: number) => (
 <div
 key={item.type || item.role || item.title || idx}
 className="p-3 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE] flex items-center justify-between text-xs"
 >
 <span className="font-semibold text-[#15243D]">{item.type || item.role || item.title}</span>
 <span className="font-bold text-[#15243D]">{item.count}</span>
 </div>
 ))}
 </div>
 </div>
 </div>
 </div>
 )}

 {/* SECTION 8: RECRUITMENT OUTCOMES */}
 {activeSection === 'recruitment' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Recruitment Outcomes</h2>
 <p className="text-xs text-[#52627A]">
 Descriptive recruitment metrics based on authoritative application status milestones.
 </p>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
 <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-lg space-y-1">
 <span className="text-xs font-bold text-emerald-800">
 Selected Candidates
 </span>
 <p className="text-3xl font-bold text-emerald-900">{recruitment.selectedCandidates}</p>
 <p className="text-xs text-emerald-700">
 Applications reaching authoritative SELECTED status
 </p>
 </div>

 <div className="bg-[#F8FBFE] border border-[#DBE8F7] p-5 rounded-lg space-y-1">
 <span className="text-xs font-bold text-[#15243D]">
 Selection Rate
 </span>
 <p className="text-3xl font-bold text-[#15243D]">{recruitment.selectionRate}%</p>
 <p className="text-[11px] text-[#52627A] font-mono">
 Formula: ({recruitment.selectedCandidates} SELECTED / {recruitment.totalApplications} total applications) × 100
 </p>
 </div>

 <div className="bg-[#F8FBFE] border border-[#DBE8F7] p-5 rounded-lg space-y-1">
 <span className="text-xs font-bold text-[#15243D]">
 Total Applications Audited
 </span>
 <p className="text-3xl font-bold text-[#15243D]">{recruitment.totalApplications}</p>
 <p className="text-xs text-[#52627A]">Candidate applications evaluated</p>
 </div>
 </div>

 <div className="p-4 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7] text-xs text-[#52627A] leading-relaxed">
 <p className="font-semibold text-[#15243D] mb-1">Methodology Disclosure:</p>
 Recruitment outcomes reflect verified applications whose status transitioned to <strong>SELECTED</strong>. In adherence with platform governance protocols, selected candidates are not classified as &quot;PLACED&quot; until formal employment agreements are accredited.
 </div>
 </div>
 </div>
 )}

 {/* SECTION 9: PLACEMENTS */}
 {activeSection === 'placements' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Placement & Offer Outcomes</h2>
 <p className="text-xs text-[#52627A]">
 Official placement offers, acceptance rates, and employment transitions recorded for cohort scholars.
 </p>
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
 <div className="bg-[#F8FBFE] border border-[#DBE8F7] p-4 rounded-lg">
 <span className="text-xs font-semibold text-[#52627A] uppercase">Total Offers</span>
 <p className="text-2xl font-bold text-[#15243D] mt-1">{analytics.placements?.totalOffers || 0}</p>
 <p className="text-[11px] text-[#52627A] mt-0.5">Formal offers extended</p>
 </div>

 <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-lg">
 <span className="text-xs font-semibold text-emerald-800">Accepted Offers</span>
 <p className="text-2xl font-bold text-emerald-900 mt-1">{analytics.placements?.acceptedOffers || 0}</p>
 <p className="text-[11px] text-emerald-700 mt-0.5">Acceptance Rate: {analytics.placements?.acceptanceRate || 0}%</p>
 </div>

 <div className="bg-[#EAF4FF] border border-[#DBE8F7] p-4 rounded-lg">
 <span className="text-xs font-semibold text-[#1457D9]">Joined Scholars</span>
 <p className="text-2xl font-bold text-[#15243D] mt-1">{analytics.placements?.joinedPlacements || 0}</p>
 <p className="text-[11px] text-[#1457D9] mt-0.5">Active workplace tenure</p>
 </div>

 <div className="bg-[#F8FBFE] border border-[#DBE8F7] p-4 rounded-lg">
 <span className="text-xs font-semibold text-[#52627A]">Completed</span>
 <p className="text-2xl font-bold text-[#15243D] mt-1">{analytics.placements?.completedPlacements || 0}</p>
 <p className="text-[11px] text-[#52627A] mt-0.5">Finished program duration</p>
 </div>
 </div>

 {/* Placements by Industry */}
 {analytics.placements?.placementsByIndustry && analytics.placements.placementsByIndustry.length > 0 && (
 <div className="pt-3">
 <h3 className="text-xs font-semibold text-[#15243D] mb-2">Placements by Industry Partner</h3>
 <div className="flex flex-wrap gap-2">
 {analytics.placements.placementsByIndustry.map((ind) => (
 <span
 key={ind.industryName}
 className="px-3 py-1.5 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-xs text-[#15243D] flex items-center gap-2"
 >
 <Building2 className="w-3.5 h-3.5 text-[#52627A]" />
 <strong>{ind.industryName}:</strong> {ind.count} placed
 </span>
 ))}
 </div>
 </div>
 )}
 </div>
 </div>
 )}

 {/* SECTION 10: LEARNING PROGRESS */}
 {activeSection === 'learning' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Cohort Learning Activity & Skill Progression</h2>
 <p className="text-xs text-[#52627A]">
 Aggregated student engagement across curated skill development modules and learning tracks.
 </p>
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
 <div className="p-4 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg">
 <span className="text-xs font-semibold text-[#52627A]">Engaged Scholars</span>
 <p className="text-2xl font-bold text-[#15243D] mt-1">{analytics.learning?.totalEngagedStudents || 0}</p>
 <p className="text-[11px] text-[#52627A] mt-0.5">Active learners in cohort</p>
 </div>

 <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
 <span className="text-xs font-semibold text-emerald-800">Completed Modules</span>
 <p className="text-2xl font-bold text-emerald-900 mt-1">{analytics.learning?.completedModules || 0}</p>
 <p className="text-[11px] text-emerald-700 mt-0.5">Modules finished</p>
 </div>

 <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
 <span className="text-xs font-semibold text-blue-800">In Progress</span>
 <p className="text-2xl font-bold text-blue-900 mt-1">{analytics.learning?.inProgressModules || 0}</p>
 <p className="text-[11px] text-blue-700 mt-0.5">Currently studying</p>
 </div>

 <div className="p-4 bg-[#EAF4FF] border border-[#DBE8F7] rounded-lg">
 <span className="text-xs font-semibold text-[#1457D9]">Total Study Time</span>
 <p className="text-2xl font-bold text-[#15243D] mt-1">{analytics.learning?.totalTimeSpentMinutes || 0}m</p>
 <p className="text-[11px] text-[#1457D9] mt-0.5">Cumulative minutes</p>
 </div>
 </div>

 {/* Popular Skills in Learning */}
 <div className="pt-3">
 <h3 className="text-xs font-semibold text-[#15243D] mb-2">Most Popular Skills in Learning</h3>
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
 {(analytics.learning?.popularSkills || []).map((sk) => (
 <div key={sk.skill} className="p-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg flex justify-between items-center text-xs">
 <div>
 <p className="font-semibold text-[#15243D]">{sk.skill}</p>
 <p className="text-[11px] text-[#52627A]">{sk.completions} completions</p>
 </div>
 <span className="px-2 py-0.5 bg-[#EAF4FF] text-[#1457D9] rounded font-bold text-xs">
 {sk.learners} learners
 </span>
 </div>
 ))}
 </div>
 </div>
 </div>
 </div>
 )}

 {/* SECTION 11: CAREER TARGET TRENDS */}
 {activeSection === 'career-trends' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-2xs space-y-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Student Career Target Trends</h2>
 <p className="text-xs text-[#52627A]">
 Aspirational career tracks and average readiness levels tracked across the institutional cohort.
 </p>
 </div>

 <div className="p-4 bg-[#EAF4FF] border border-[#DBE8F7] rounded-lg flex items-center justify-between text-xs">
 <div>
 <span className="font-semibold text-[#15243D] text-sm">Active Career Target Engagement</span>
 <p className="text-[#1457D9] mt-0.5">
 {analytics.careerTrends?.studentsWithTarget || 0} scholars have designated active career target tracks.
 </p>
 </div>
 </div>

 <div className="space-y-2 pt-2">
 <h3 className="text-xs font-semibold text-[#15243D]">Top Target Roles & Readiness</h3>
 {(analytics.careerTrends?.topTargets || []).map((t) => (
 <div key={t.title} className="p-3.5 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg flex items-center justify-between">
 <div>
 <p className="text-sm font-semibold text-[#15243D]">{t.title}</p>
 <p className="text-xs text-[#52627A]">{t.count} students targeting this role</p>
 </div>
 <div className="text-right">
 <span className="text-sm font-bold text-[#1457D9]">{t.averageReadiness}%</span>
 <p className="text-[10px] text-[#52627A]">Avg Readiness</p>
 </div>
 </div>
 ))}
 </div>
 </div>
 </div>
 )}

 {/* SECTION 12: CERTIFICATION ANALYTICS */}
 {activeSection === 'certifications' && (
 <div className="space-y-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-4">
 <div>
 <h2 className="text-lg font-bold text-[#15243D]">Certification & Accreditation Analytics</h2>
 <p className="text-xs text-[#52627A]">
 Audited credentials registered across the student cohort.
 </p>
 </div>

 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
 <div className="p-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-center">
 <p className="text-[10px] font-bold text-[#52627A] uppercase">Total</p>
 <p className="text-xl font-bold text-[#15243D]">{certifications.totalCertifications}</p>
 </div>

 <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-center">
 <p className="text-[10px] font-bold text-emerald-700 uppercase">Verified</p>
 <p className="text-xl font-bold text-emerald-900">{certifications.verifiedCertifications}</p>
 </div>

 <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-center">
 <p className="text-[10px] font-bold text-amber-700 uppercase">Pending</p>
 <p className="text-xl font-bold text-amber-900">{certifications.pendingVerification}</p>
 </div>

 <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-center">
 <p className="text-[10px] font-bold text-blue-700 uppercase">Self-Declared</p>
 <p className="text-xl font-bold text-blue-900">{certifications.selfDeclared}</p>
 </div>

 <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-center">
 <p className="text-[10px] font-bold text-rose-700 uppercase">Rejected</p>
 <p className="text-xl font-bold text-rose-900">{certifications.rejected}</p>
 </div>

 <div className="p-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-center">
 <p className="text-[10px] font-bold text-[#52627A] uppercase">Expired</p>
 <p className="text-xl font-bold text-[#15243D]">{certifications.expired}</p>
 </div>
 </div>

 <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-blue-800">
 <strong>Verification Standard:</strong> Self-declared student certificates are segregated and never counted as formally verified credentials until accredited by authorized institutional faculty.
 </div>
 </div>

 {/* AFFILIATION VERIFICATION QUEUE & AUDIT HISTORY */}
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-3">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <div>
 <h3 className="text-sm font-bold text-[#15243D] flex items-center gap-1.5">
 <ShieldCheck className="w-4 h-4 text-[#1457D9]" />
 <span>Student Institutional Affiliation Queue & Audit History</span>
 </h3>
 <p className="text-xs text-[#52627A]">
 Verify or revoke student enrollment claims before granting institutional record visibility.
 </p>
 </div>
 <button
 type="button"
 onClick={loadVerificationQueues}
 disabled={verificationLoading}
 className="px-2.5 py-1 rounded-md border border-[#DBE8F7] bg-[#F8FBFE] text-xs font-semibold text-[#15243D] hover:bg-[#EAF4FF]"
 >
 {verificationLoading ? 'Refreshing...' : 'Refresh Queue'}
 </button>
 </div>

 {verificationError && (
 <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
 {verificationError}
 </div>
 )}

 {affiliationRequests.length === 0 ? (
 <p className="text-xs text-[#52627A] py-2">
 No student affiliation verification requests found for your institution yet.
 </p>
 ) : (
 <div className="divide-y divide-[#EAF1FA]">
 {affiliationRequests.map((req) => {
 const busy = verificationBusyId === req.id;
 return (
 <div key={req.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <div className="text-xs space-y-0.5">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="font-bold text-[#15243D]">{req.studentName}</span>
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
 req.status === 'VERIFIED'
 ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
 : req.status === 'PENDING'
 ? 'bg-amber-50 text-amber-700 border-amber-200'
 : 'bg-rose-50 text-rose-700 border-rose-200'
 }`}>
 {req.status}
 </span>
 {req.registrationNumber && (
 <span className="text-[#52627A]">Reg: {req.registrationNumber}</span>
 )}
 {req.department && <span className="text-[#52627A]">• {req.department}</span>}
 </div>
 <p className="text-[11px] text-[#52627A]">
 {req.studentEmail || req.studentId}
 {req.updatedAt ? ` • Updated ${new Date(req.updatedAt).toLocaleDateString()}` : ''}
 {req.reviewNotes ? ` • ${req.reviewNotes}` : ''}
 </p>
 </div>
 <div className="flex items-center gap-1.5">
 {req.status !== 'VERIFIED' && (
 <button
 type="button"
 disabled={busy}
 onClick={() => handleReviewAffiliation(req, 'VERIFIED')}
 className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-50"
 >
 Verify
 </button>
 )}
 {req.status === 'PENDING' && (
 <button
 type="button"
 disabled={busy}
 onClick={() => handleReviewAffiliation(req, 'REJECTED')}
 className="px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 disabled:opacity-50"
 >
 Reject
 </button>
 )}
 {req.status === 'VERIFIED' && (
 <button
 type="button"
 disabled={busy}
 onClick={() => handleReviewAffiliation(req, 'REVOKED')}
 className="px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 disabled:opacity-50"
 >
 Revoke
 </button>
 )}
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>

 {/* STUDENT CREDENTIAL VERIFICATION QUEUE */}
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7] shadow-sm space-y-3">
 <div>
 <h3 className="text-sm font-bold text-[#15243D] flex items-center gap-1.5">
 <Award className="w-4 h-4 text-[#1457D9]" />
 <span>Cohort Credential Verification Queue</span>
 </h3>
 <p className="text-xs text-[#52627A]">
 Authoritatively verify or revoke certificates submitted by verified affiliated students.
 </p>
 </div>

 {cohortCertifications.length === 0 ? (
 <p className="text-xs text-[#52627A] py-2">
 No cohort certifications submitted for review yet.
 </p>
 ) : (
 <div className="divide-y divide-[#EAF1FA]">
 {cohortCertifications.map((cert) => {
 const busy = verificationBusyId === cert.id;
 return (
 <div key={cert.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <div className="text-xs space-y-0.5">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="font-bold text-[#15243D]">{cert.name}</span>
 <span className="text-[#52627A]">• {cert.issuingOrganization}</span>
 <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
 cert.status === 'VERIFIED'
 ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
 : cert.status === 'PENDING_VERIFICATION'
 ? 'bg-amber-50 text-amber-700 border-amber-200'
 : cert.status === 'SELF_DECLARED'
 ? 'bg-blue-50 text-blue-700 border-blue-200'
 : 'bg-rose-50 text-rose-700 border-rose-200'
 }`}>
 {cert.status}
 </span>
 </div>
 <p className="text-[11px] text-[#52627A]">
 Student: {cert.studentName || cert.studentId}
 {cert.verificationNotes ? ` • ${cert.verificationNotes}` : ''}
 </p>
 </div>
 <div className="flex items-center gap-1.5">
 {cert.status !== 'VERIFIED' && (
 <button
 type="button"
 disabled={busy}
 onClick={() => handleReviewCertification(cert, 'VERIFIED')}
 className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 disabled:opacity-50"
 >
 Verify
 </button>
 )}
 {(cert.status === 'PENDING_VERIFICATION' || cert.status === 'SELF_DECLARED') && (
 <button
 type="button"
 disabled={busy}
 onClick={() => handleReviewCertification(cert, 'REJECTED')}
 className="px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 disabled:opacity-50"
 >
 Reject
 </button>
 )}
 {cert.status === 'VERIFIED' && (
 <button
 type="button"
 disabled={busy}
 onClick={() => handleReviewCertification(cert, 'REVOKED')}
 className="px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 disabled:opacity-50"
 >
 Revoke
 </button>
 )}
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>
 </div>
 )}
      </div>


      {/* REPORT EXPORT MODAL */}
      {renderReportModal()}
    </div>
  );
};

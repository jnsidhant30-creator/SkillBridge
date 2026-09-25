import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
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
  Filter,
  GraduationCap,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { InstitutionAnalyticsService } from '../../services/institutionAnalyticsService';
import { AnalyticsService } from '../../services/analyticsService';
import { InstitutionAnalyticsPayload } from '../../types/institutionAnalytics';
import { ReportMetadata, TimeRangeFilter, InstitutionFilterOptions } from '../../types/analytics';
import { Student } from '../../types/user';

interface InstitutionDashboardProps {
  onInspectStudent?: (student: Student) => void;
  initialSection?: string;
}

type SectionKey =
  | 'overview'
  | 'skills'
  | 'gaps'
  | 'demand'
  | 'supply-demand'
  | 'internships'
  | 'pipeline'
  | 'recruitment'
  | 'placements'
  | 'learning'
  | 'career-trends'
  | 'certifications';

export const InstitutionDashboard: React.FC<InstitutionDashboardProps> = ({
  initialSection = 'overview',
}) => {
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

  const fetchAnalytics = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const filters: InstitutionFilterOptions = {
        graduationYear: gradYearFilter === 'ALL' ? 'ALL' : Number(gradYearFilter),
        department: deptFilter,
        timeRange: timeRangeFilter,
      };
      const data = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION', undefined, filters);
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

  const handleOpenReportModal = async (type: 'SKILL_GAP' | 'INDUSTRY_DEMAND' | 'INTERNSHIP' | 'PLACEMENT') => {
    setSelectedReportType(type);
    const filters: InstitutionFilterOptions = {
      graduationYear: gradYearFilter === 'ALL' ? 'ALL' : Number(gradYearFilter),
      department: deptFilter,
      timeRange: timeRangeFilter,
    };
    const report = await InstitutionAnalyticsService.generateReport(type, filters, undefined, 'INSTITUTION');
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

  const sections: { key: SectionKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview', icon: <Layers className="w-4 h-4" /> },
    { key: 'skills', label: 'Skill Intelligence', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'gaps', label: 'Skill Gaps', icon: <AlertTriangle className="w-4 h-4" /> },
    { key: 'demand', label: 'Industry Demand', icon: <Briefcase className="w-4 h-4" /> },
    { key: 'supply-demand', label: 'Supply vs Demand', icon: <TrendingUp className="w-4 h-4" /> },
    { key: 'internships', label: 'Internships', icon: <GraduationCap className="w-4 h-4" /> },
    { key: 'pipeline', label: 'Applications', icon: <Users className="w-4 h-4" /> },
    { key: 'recruitment', label: 'Recruitment', icon: <CheckCircle2 className="w-4 h-4" /> },
    { key: 'placements', label: 'Placements', icon: <Award className="w-4 h-4" /> },
    { key: 'learning', label: 'Learning Progress', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'career-trends', label: 'Career Targets', icon: <Compass className="w-4 h-4" /> },
    { key: 'certifications', label: 'Certifications', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[420px] p-8 space-y-4">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-slate-600 text-sm font-medium">
          Aggregating institutional skill intelligence from real student and opportunity records...
        </p>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="p-8 max-w-2xl mx-auto text-center space-y-4 bg-rose-50 border border-rose-200 rounded-2xl">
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

  return (
    <div className="space-y-6 w-full mx-auto pb-12">
      {/* Institutional Intelligence Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-semibold">
                <Building2 className="w-3.5 h-3.5" />
                <span>{analytics.institutionName}</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium">
                <ShieldCheck className="w-3 h-3" />
                <span>Privacy-Safe Aggregation</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Institutional Skill Intelligence & Recruitment Analytics
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm max-w-3xl leading-relaxed">
              Deterministic cohort telemetry aggregated directly from verified student skill matrices, published industry requirements, and recruitment milestones.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-center">
            <button
              id="btn-institution-generate-report"
              onClick={() => handleOpenReportModal(selectedReportType)}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Generate & Export Report</span>
            </button>
            <button
              onClick={fetchAnalytics}
              className="inline-flex items-center space-x-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cohort & Time Range Filter Controls Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Filter className="w-4 h-4 text-indigo-600" />
            <span>Cohort Filters:</span>
          </div>

          {/* Graduation Year */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="select-grad-year" className="text-xs text-slate-500">Grad Year:</label>
            <select
              id="select-grad-year"
              value={gradYearFilter}
              onChange={(e) => setGradYearFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:ring-2 focus:ring-indigo-500 outline-hidden"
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
            <label htmlFor="select-dept" className="text-xs text-slate-500">Branch:</label>
            <select
              id="select-dept"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:ring-2 focus:ring-indigo-500 outline-hidden"
            >
              <option value="ALL">All Branches</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Information Technology">Information Technology</option>
              <option value="Electronics">Electronics</option>
            </select>
          </div>

          {/* Time Range */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="select-timerange" className="text-xs text-slate-500">Time Range:</label>
            <select
              id="select-timerange"
              value={timeRangeFilter}
              onChange={(e) => setTimeRangeFilter(e.target.value as TimeRangeFilter)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:ring-2 focus:ring-indigo-500 outline-hidden"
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
            onClick={() => {
              setGradYearFilter('ALL');
              setDeptFilter('ALL');
              setTimeRangeFilter('ALL');
            }}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer underline"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Section Navigation Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-1.5 shadow-sm overflow-x-auto">
        <div className="flex space-x-1 min-w-max">
          {sections.map((sec) => (
            <button
              key={sec.key}
              id={`tab-inst-${sec.key}`}
              onClick={() => setActiveSection(sec.key)}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                activeSection === sec.key
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {sec.icon}
              <span>{sec.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: OVERVIEW */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Students */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Students</span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">{overview.totalStudents}</p>
              <p className="text-xs text-slate-500">Enrolled institutional scholars</p>
            </div>

            {/* Profile Completion */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Completed Profiles</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">
                {overview.studentsWithCompletedProfiles}
              </p>
              <p className="text-xs text-slate-500">
                {overview.totalStudents > 0
                  ? `${Math.round((overview.studentsWithCompletedProfiles / overview.totalStudents) * 100)}% completion rate`
                  : 'No scholars registered'}
              </p>
            </div>

            {/* Assessed Skills */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Assessed Scholars</span>
                <BarChart3 className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">
                {overview.studentsWithAssessedSkills}
              </p>
              <p className="text-xs text-slate-500">Possessing verified skill benchmarks</p>
            </div>

            {/* Published Opportunities */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Published Postings</span>
                <Briefcase className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">
                {overview.totalPublishedOpportunities}
              </p>
              <p className="text-xs text-slate-500">Active industry career postings</p>
            </div>

            {/* Internship Opportunities */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Internships</span>
                <GraduationCap className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">
                {overview.internshipOpportunities}
              </p>
              <p className="text-xs text-slate-500">Internship role openings</p>
            </div>

            {/* Total Applications */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Applications</span>
                <Clock className="w-4 h-4 text-purple-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">{overview.totalApplications}</p>
              <p className="text-xs text-slate-500">Applications submitted across cohort</p>
            </div>

            {/* Selected Candidates */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Selected Candidates</span>
                <Award className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">{overview.selectedCandidates}</p>
              <p className="text-xs text-slate-500">
                Recruitment status milestone: SELECTED
              </p>
            </div>

            {/* Verified Certifications */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wider">Verified Credentials</span>
                <ShieldCheck className="w-4 h-4 text-teal-600" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900">{overview.verifiedCertifications}</p>
              <p className="text-xs text-slate-500">Formally audited certifications</p>
            </div>
          </div>

          {/* Highlights & Quick Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                  <BarChart3 className="w-4 h-4 text-indigo-600" />
                  <span>Top Cohort Skills</span>
                </h3>
                <button
                  onClick={() => setActiveSection('skills')}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
                >
                  View All ({skills.length}) →
                </button>
              </div>

              {skills.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No assessed student skills currently recorded.
                </p>
              ) : (
                <div className="space-y-3">
                  {skills.slice(0, 5).map((s) => (
                    <div key={s.skill} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="text-slate-800 font-semibold">{s.skill}</span>
                        <span className="text-slate-500">
                          {s.studentCount} students · avg {s.averageScore}/100
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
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

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Key Industry Skill Gaps</span>
                </h3>
                <button
                  onClick={() => setActiveSection('gaps')}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
                >
                  View Diagnostics ({skillGaps.length}) →
                </button>
              </div>

              {skillGaps.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No published opportunities are currently available for gap analysis.
                </p>
              ) : (
                <div className="space-y-3">
                  {skillGaps.slice(0, 5).map((g) => (
                    <div
                      key={g.skillName}
                      className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-900">{g.skillName}</p>
                        <p className="text-slate-500 text-[11px]">
                          Req: {g.requiredLevel} · Student Avg: {g.averageStudentLevel}
                        </p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            g.averageGap > 15
                              ? 'bg-rose-100 text-rose-700'
                              : g.averageGap > 0
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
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
      )}

      {/* SECTION 2: SKILL INTELLIGENCE */}
      {activeSection === 'skills' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Student Skill Distribution</h2>
                <p className="text-xs text-slate-500">
                  Normalized aggregate counts of skills possessed by the student body.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search skills..."
                  value={skillSearchQuery}
                  onChange={(e) => setSkillSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </div>

            {filteredSkills.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No matching student skills found.
              </div>
            ) : (
              <div className="space-y-6 pt-2">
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
                          <span className="font-semibold text-slate-800">{s.skill}</span>
                          <span className="text-slate-500 font-mono text-[11px]">
                            {s.studentCount} students ({percent}%) · Avg Score: {s.averageScore}/100
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                          <div
                            className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Table representation */}
                <div className="overflow-x-auto pt-4 border-t border-slate-100">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 font-bold">Skill</th>
                        <th className="py-2.5 font-bold">Students</th>
                        <th className="py-2.5 font-bold">Cohort Share</th>
                        <th className="py-2.5 font-bold">Average Score</th>
                        <th className="py-2.5 font-bold">Verified Count</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSkills.map((s) => (
                        <tr key={s.skill} className="hover:bg-slate-50/80">
                          <td className="py-2.5 font-semibold text-slate-800">{s.skill}</td>
                          <td className="py-2.5 text-slate-700">{s.studentCount}</td>
                          <td className="py-2.5 text-slate-500">
                            {overview.totalStudents > 0
                              ? `${Math.round((s.studentCount / overview.totalStudents) * 100)}%`
                              : '0%'}
                          </td>
                          <td className="py-2.5 font-mono text-slate-700">{s.averageScore}/100</td>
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
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Industry Skill Gap Analytics</h2>
                <p className="text-xs text-slate-500">
                  Calculated by canonical skill gap engine comparing student skills against requirements in published industry opportunities.
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={gapFilter}
                  onChange={(e) => setGapFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  <option value="ALL">All Gaps</option>
                  <option value="MAJOR">Major Gaps (&gt;15 pts)</option>
                  <option value="IMPROVEMENT">Needs Improvement (1-15 pts)</option>
                  <option value="STRONG">Strongly Aligned</option>
                </select>
              </div>
            </div>

            {filteredGaps.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No skill gap analytics match the selected filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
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
                      <tr key={g.skillName} className="hover:bg-slate-50/80">
                        <td className="py-3 font-semibold text-slate-800">
                          <div>{g.skillName}</div>
                          <span className="text-[10px] text-slate-400 font-normal">
                            Demanded by {g.opportunityCount} published {g.opportunityCount === 1 ? 'posting' : 'postings'}
                          </span>
                        </td>
                        <td className="py-3 font-mono font-medium text-slate-700">{g.requiredLevel}/100</td>
                        <td className="py-3 font-mono text-slate-700">{g.averageStudentLevel}/100</td>
                        <td className="py-3 font-bold">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] ${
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
                        <td className="py-3 text-slate-700">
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
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top In-Demand Skills */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                <Briefcase className="w-4 h-4 text-indigo-600" />
                <span>Most Requested Skills (Published Postings Only)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Aggregated exclusively from active PUBLISHED opportunities (excluding DRAFT, CLOSED, ARCHIVED).
              </p>

              {industryDemand.skills.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No published industry opportunities available for demand analysis.
                </p>
              ) : (
                <div className="space-y-3 pt-2">
                  {industryDemand.skills.map((d) => (
                    <div key={d.skillName} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-800">{d.skillName}</span>
                        <span className="text-slate-500">
                          {d.opportunityCount} postings · avg req {d.averageRequiredScore}/100
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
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
            <div className="space-y-6">
              {/* Types */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Opportunity Types
                </h4>
                <div className="space-y-2">
                  {industryDemand.opportunityTypes.map((ot) => (
                    <div
                      key={ot.type}
                      className="flex items-center justify-between text-xs p-2 bg-slate-50 rounded-lg"
                    >
                      <span className="font-medium text-slate-700">{ot.type}</span>
                      <span className="font-bold text-slate-900">{ot.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modes */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Workplace Modes
                </h4>
                <div className="space-y-2">
                  {industryDemand.workModes.map((wm) => (
                    <div
                      key={wm.workMode}
                      className="flex items-center justify-between text-xs p-2 bg-slate-50 rounded-lg"
                    >
                      <span className="font-medium text-slate-700">{wm.workMode}</span>
                      <span className="font-bold text-slate-900">{wm.count}</span>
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
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Student Supply vs Industry Demand</h2>
                <p className="text-xs text-slate-500">
                  Descriptive comparison between student cohort skill supply and industry demand in published opportunities.
                </p>
              </div>
              <div className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-medium">
                Descriptive telemetry only · No predictive hiring claims
              </div>
            </div>

            {supplyVsDemand.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Insufficient data to formulate supply vs demand comparison.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 font-bold">Skill</th>
                      <th className="py-2.5 font-bold">Student Supply</th>
                      <th className="py-2.5 font-bold">Industry Demand</th>
                      <th className="py-2.5 font-bold">Cohort Alignment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {supplyVsDemand.map((sd) => (
                      <tr key={sd.skill} className="hover:bg-slate-50/80">
                        <td className="py-3 font-semibold text-slate-800">{sd.skill}</td>
                        <td className="py-3 text-slate-700">
                          {sd.studentSupplyCount} students
                        </td>
                        <td className="py-3 text-slate-700">
                          {sd.industryDemandCount} opportunities
                        </td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Published Internships</span>
              <p className="text-2xl font-bold text-slate-900">{internships.publishedInternships}</p>
              <p className="text-xs text-slate-400">Filtered by opportunityType == INTERNSHIP</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Internship Applications</span>
              <p className="text-2xl font-bold text-slate-900">{internships.totalInternshipApplications}</p>
              <p className="text-xs text-slate-400">Total applications toward internships</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Internship Selections</span>
              <p className="text-2xl font-bold text-emerald-600">
                {internships.applicationsByStatus.SELECTED || 0}
              </p>
              <p className="text-xs text-slate-400">Candidates selected for internships</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Internship Applications by Stage
              </h4>
              <div className="space-y-2">
                {Object.entries(internships.applicationsByStatus).map(([status, count]) => (
                  <div
                    key={status}
                    className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-lg"
                  >
                    <span className="font-semibold text-slate-700">{status}</span>
                    <span className="font-mono font-bold text-slate-900">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Internships by Location
              </h4>
              {internships.internshipsByLocation.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No internships recorded.</p>
              ) : (
                <div className="space-y-2">
                  {internships.internshipsByLocation.map((loc) => (
                    <div
                      key={loc.location}
                      className="flex items-center justify-between text-xs p-2.5 bg-slate-50 rounded-lg"
                    >
                      <span className="font-semibold text-slate-700">{loc.location}</span>
                      <span className="font-mono font-bold text-slate-900">{loc.count}</span>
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
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Application Pipeline Telemetry</h2>
                <p className="text-xs text-slate-500">
                  Aggregate distribution across recruitment pipeline stages. Private individual student records remain confidential.
                </p>
              </div>
              <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                {applications.totalApplications} Total Applications
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-2">
              {Object.entries(applications.statusDistribution).map(([status, count]) => (
                <div
                  key={status}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-1"
                >
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider truncate">
                    {status}
                  </p>
                  <p className="text-xl font-bold text-slate-900">{count}</p>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                Applications by Opportunity Type
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {applications.applicationsByOpportunityType.map((item) => (
                  <div
                    key={item.type}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-slate-700">{item.type}</span>
                    <span className="font-bold text-slate-900">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 8: RECRUITMENT OUTCOMES */}
      {activeSection === 'recruitment' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Recruitment Outcomes</h2>
              <p className="text-xs text-slate-500">
                Descriptive recruitment metrics based on authoritative application status milestones.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-2xl space-y-1">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  Selected Candidates
                </span>
                <p className="text-3xl font-bold text-emerald-900">{recruitment.selectedCandidates}</p>
                <p className="text-xs text-emerald-700">
                  Applications reaching authoritative SELECTED status
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-1">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Selection Rate
                </span>
                <p className="text-3xl font-bold text-slate-900">{recruitment.selectionRate}%</p>
                <p className="text-[11px] text-slate-500 font-mono">
                  Formula: ({recruitment.selectedCandidates} SELECTED / {recruitment.totalApplications} total applications) × 100
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-1">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Total Applications Audited
                </span>
                <p className="text-3xl font-bold text-slate-900">{recruitment.totalApplications}</p>
                <p className="text-xs text-slate-500">Candidate applications evaluated</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-800 mb-1">Methodology Disclosure:</p>
              Recruitment outcomes reflect verified applications whose status transitioned to <strong>SELECTED</strong>. In adherence with platform governance protocols, selected candidates are not classified as &quot;PLACED&quot; until formal employment agreements are accredited.
            </div>
          </div>
        </div>
      )}

      {/* SECTION 9: PLACEMENTS */}
      {activeSection === 'placements' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Placement & Offer Outcomes</h2>
              <p className="text-xs text-slate-500">
                Official placement offers, acceptance rates, and employment transitions recorded for cohort scholars.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
                <span className="text-xs font-semibold text-slate-500 uppercase">Total Offers</span>
                <p className="text-2xl font-bold text-slate-900 mt-1">{analytics.placements?.totalOffers || 0}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Formal offers extended</p>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl">
                <span className="text-xs font-semibold text-emerald-800 uppercase">Accepted Offers</span>
                <p className="text-2xl font-bold text-emerald-900 mt-1">{analytics.placements?.acceptedOffers || 0}</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">Acceptance Rate: {analytics.placements?.acceptanceRate || 0}%</p>
              </div>

              <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-xl">
                <span className="text-xs font-semibold text-indigo-800 uppercase">Joined Scholars</span>
                <p className="text-2xl font-bold text-indigo-900 mt-1">{analytics.placements?.joinedPlacements || 0}</p>
                <p className="text-[11px] text-indigo-700 mt-0.5">Active workplace tenure</p>
              </div>

              <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl">
                <span className="text-xs font-semibold text-slate-500 uppercase">Completed</span>
                <p className="text-2xl font-bold text-slate-900 mt-1">{analytics.placements?.completedPlacements || 0}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Finished program duration</p>
              </div>
            </div>

            {/* Placements by Industry */}
            {analytics.placements?.placementsByIndustry && analytics.placements.placementsByIndustry.length > 0 && (
              <div className="pt-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase mb-2">Placements by Industry Partner</h3>
                <div className="flex flex-wrap gap-2">
                  {analytics.placements.placementsByIndustry.map((ind) => (
                    <span
                      key={ind.industryName}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-center gap-2"
                    >
                      <Building2 className="w-3.5 h-3.5 text-slate-500" />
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
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Cohort Learning Activity & Skill Progression</h2>
              <p className="text-xs text-slate-500">
                Aggregated student engagement across curated skill development modules and learning tracks.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-xs font-semibold text-slate-500 uppercase">Engaged Scholars</span>
                <p className="text-2xl font-bold text-slate-900 mt-1">{analytics.learning?.totalEngagedStudents || 0}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Active learners in cohort</p>
              </div>

              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                <span className="text-xs font-semibold text-emerald-800 uppercase">Completed Modules</span>
                <p className="text-2xl font-bold text-emerald-900 mt-1">{analytics.learning?.completedModules || 0}</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">Modules finished</p>
              </div>

              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl">
                <span className="text-xs font-semibold text-blue-800 uppercase">In Progress</span>
                <p className="text-2xl font-bold text-blue-900 mt-1">{analytics.learning?.inProgressModules || 0}</p>
                <p className="text-[11px] text-blue-700 mt-0.5">Currently studying</p>
              </div>

              <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl">
                <span className="text-xs font-semibold text-indigo-800 uppercase">Total Study Time</span>
                <p className="text-2xl font-bold text-indigo-900 mt-1">{analytics.learning?.totalTimeSpentMinutes || 0}m</p>
                <p className="text-[11px] text-indigo-700 mt-0.5">Cumulative minutes</p>
              </div>
            </div>

            {/* Popular Skills in Learning */}
            <div className="pt-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase mb-2">Most Popular Skills in Learning</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(analytics.learning?.popularSkills || []).map((sk) => (
                  <div key={sk.skill} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{sk.skill}</p>
                      <p className="text-[11px] text-slate-500">{sk.completions} completions</p>
                    </div>
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded font-bold text-xs">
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
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Student Career Target Trends</h2>
              <p className="text-xs text-slate-500">
                Aspirational career tracks and average readiness levels tracked across the institutional cohort.
              </p>
            </div>

            <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-indigo-900 text-sm">Active Career Target Engagement</span>
                <p className="text-indigo-700 mt-0.5">
                  {analytics.careerTrends?.studentsWithTarget || 0} scholars have designated active career target tracks.
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-bold text-slate-700 uppercase">Top Target Roles & Readiness</h3>
              {(analytics.careerTrends?.topTargets || []).map((t) => (
                <div key={t.title} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                    <p className="text-xs text-slate-500">{t.count} students targeting this role</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-indigo-600">{t.averageReadiness}%</span>
                    <p className="text-[10px] text-slate-400">Avg Readiness</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 12: CERTIFICATION ANALYTICS */}
      {activeSection === 'certifications' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Certification & Accreditation Analytics</h2>
              <p className="text-xs text-slate-500">
                Audited credentials registered across the student cohort.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Total</p>
                <p className="text-xl font-bold text-slate-900">{certifications.totalCertifications}</p>
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                <p className="text-[10px] font-bold text-emerald-700 uppercase">Verified</p>
                <p className="text-xl font-bold text-emerald-900">{certifications.verifiedCertifications}</p>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center">
                <p className="text-[10px] font-bold text-amber-700 uppercase">Pending</p>
                <p className="text-xl font-bold text-amber-900">{certifications.pendingVerification}</p>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-center">
                <p className="text-[10px] font-bold text-blue-700 uppercase">Self-Declared</p>
                <p className="text-xl font-bold text-blue-900">{certifications.selfDeclared}</p>
              </div>

              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-center">
                <p className="text-[10px] font-bold text-rose-700 uppercase">Rejected</p>
                <p className="text-xl font-bold text-rose-900">{certifications.rejected}</p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Expired</p>
                <p className="text-xl font-bold text-slate-900">{certifications.expired}</p>
              </div>
            </div>

            <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-800">
              <strong>Verification Standard:</strong> Self-declared student certificates are segregated and never counted as formally verified credentials until accredited by authorized institutional faculty.
            </div>
          </div>
        </div>
      )}

      {/* REPORT EXPORT MODAL */}
      {showReportModal && previewReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">{previewReport.title}</h3>
                <p className="text-xs text-slate-500">{previewReport.scope} • Generated {new Date(previewReport.generatedAt).toLocaleString()}</p>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <div className="flex flex-wrap gap-2">
                {(['SKILL_GAP', 'INDUSTRY_DEMAND', 'INTERNSHIP', 'PLACEMENT'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => handleOpenReportModal(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedReportType === type
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {type.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>

              {previewReport.summaryNotes && (
                <div className="p-3 bg-indigo-50 rounded-lg text-xs text-indigo-800 border border-indigo-200">
                  {previewReport.summaryNotes}
                </div>
              )}

              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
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
                        <td colSpan={previewReport.dataHeaders.length} className="py-4 text-center text-slate-400">
                          No records match this report scope.
                        </td>
                      </tr>
                    ) : (
                      previewReport.dataRows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((val, cIdx) => (
                            <td key={cIdx} className="py-2 px-3 text-slate-700">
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

            <div className="p-4 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
              <button
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                Close
              </button>
              <button
                id="btn-download-institution-csv"
                onClick={handleDownloadCSV}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download CSV
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

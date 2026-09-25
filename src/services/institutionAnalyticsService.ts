import { calculateSkillGaps } from '../lib/skillGapEngine';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { Application, ApplicationStatus } from '../types/application';
import { Opportunity, OpportunityType, WorkplaceType } from '../types/opportunity';
import { Student, UserRole } from '../types/user';
import { Certification } from '../types/certification';
import { Placement, PlacementStatus, PlacementType } from '../types/placement';
import { InstitutionFilterOptions, ReportMetadata } from '../types/analytics';
import {
  ApplicationPipelineAnalytics,
  CertificationAnalytics,
  IndustryDemandItem,
  InstitutionAnalyticsPayload,
  InstitutionOverviewMetrics,
  InternshipAnalytics,
  OpportunityTypeDistribution,
  PlacementAnalytics,
  RecruitmentOutcomesAnalytics,
  SkillDistributionItem,
  SkillGapAnalyticsItem,
  SupplyDemandComparisonItem,
  WorkModeDistribution,
} from '../types/institutionAnalytics';

export class InstitutionAnalyticsService {
  /**
   * Enforces role-based access control for institutional analytics endpoints.
   */
  static verifyInstitutionAccess(userRole?: UserRole): void {
    if (!userRole) {
      throw new Error('Authentication required: Unauthenticated users cannot access institutional analytics.');
    }
    if (userRole !== 'INSTITUTION') {
      throw new Error(`Unauthorized: Role "${userRole}" is forbidden from accessing institutional intelligence analytics.`);
    }
  }

  /**
   * Helper to normalize skill names: trim whitespace and lowercase for consistent deduplication.
   */
  static normalizeSkillName(name: string): string {
    return (name || '').trim().toLowerCase();
  }

  /**
   * Helper to capitalize display names nicely (e.g. 'typescript' -> 'TypeScript' or title case)
   */
  static formatSkillDisplayName(rawName: string): string {
    const trimmed = (rawName || '').trim();
    if (!trimmed) return '';
    const knownMap: Record<string, string> = {
      typescript: 'TypeScript',
      javascript: 'JavaScript',
      nodejs: 'Node.js',
      react: 'React',
      python: 'Python',
      docker: 'Docker',
      kubernetes: 'Kubernetes',
      aws: 'AWS',
      sql: 'SQL',
      postgresql: 'PostgreSQL',
      graphql: 'GraphQL',
      java: 'Java',
      golang: 'Go',
      rust: 'Rust',
    };
    const lower = trimmed.toLowerCase();
    return knownMap[lower] || trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  }

  /**
   * Helper to filter an item array by timestamp given timeRange options.
   */
  static filterByDateRange<T>(
    items: T[],
    getDateField: (item: T) => string | undefined,
    options?: InstitutionFilterOptions
  ): T[] {
    if (!options || !options.timeRange || options.timeRange === 'ALL') {
      return items;
    }

    const now = Date.now();
    let minTimestamp = 0;
    let maxTimestamp = Infinity;

    if (options.timeRange === '7D') {
      minTimestamp = now - 7 * 86400000;
    } else if (options.timeRange === '30D') {
      minTimestamp = now - 30 * 86400000;
    } else if (options.timeRange === '90D') {
      minTimestamp = now - 90 * 86400000;
    } else if (options.timeRange === 'YEAR') {
      const currentYearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
      minTimestamp = currentYearStart;
    } else if (options.timeRange === 'CUSTOM') {
      if (options.customStartDate) {
        minTimestamp = new Date(options.customStartDate).getTime();
      }
      if (options.customEndDate) {
        maxTimestamp = new Date(options.customEndDate).getTime() + 86400000; // end of day
      }
    }

    return items.filter((item) => {
      const dateStr = getDateField(item);
      if (!dateStr) return true;
      const ts = new Date(dateStr).getTime();
      if (isNaN(ts)) return true;
      return ts >= minTimestamp && ts <= maxTimestamp;
    });
  }

  /**
   * Computes the complete, sanitized Institution Analytics payload.
   * Ensures deterministic, reproducible numbers based entirely on real data.
   */
  static async getInstitutionAnalytics(
    userRole: UserRole = 'INSTITUTION',
    institutionId?: string,
    filters?: InstitutionFilterOptions
  ): Promise<InstitutionAnalyticsPayload> {
    this.verifyInstitutionAccess(userRole);

    const institutionProfile = SkillBridgeStorage.getInstitutionProfile();
    const effectiveInstId = institutionId || institutionProfile.userId || 'inst_default';

    // Fetch real data collections
    const allStudents = SkillBridgeStorage.getStudents();
    let instStudents = institutionId
      ? allStudents.filter((s) => s.institutionId === institutionId || !s.institutionId)
      : allStudents;

    // Apply Graduation Year filter
    if (filters?.graduationYear && filters.graduationYear !== 'ALL') {
      const targetYear = Number(filters.graduationYear);
      instStudents = instStudents.filter((s) => s.graduationYear === targetYear);
    }

    // Apply Department / Branch filter
    if (filters?.branch && filters.branch !== 'ALL') {
      instStudents = instStudents.filter(
        (s) => s.branch && s.branch.toLowerCase() === filters.branch!.toLowerCase()
      );
    } else if (filters?.department && filters.department !== 'ALL') {
      instStudents = instStudents.filter(
        (s) => s.branch && s.branch.toLowerCase().includes(filters.department!.toLowerCase())
      );
    }

    // Apply Degree filter
    if (filters?.degree && filters.degree !== 'ALL') {
      instStudents = instStudents.filter(
        (s) => s.degree && s.degree.toLowerCase() === filters.degree!.toLowerCase()
      );
    }

    const instStudentIds = new Set(instStudents.map((s) => s.uid));

    const allOpps = OpportunityService.getOpportunities();
    // Demand analysis strictly uses PUBLISHED opportunities
    const publishedOpps = allOpps.filter((o) => o.status === 'PUBLISHED');

    // Scoped and filtered applications
    let allApps = SkillBridgeStorage.getApplications().filter((a) => instStudentIds.has(a.studentId));
    allApps = this.filterByDateRange(allApps, (a) => a.appliedAt, filters);

    // Scoped and filtered certifications
    let allCerts = SkillBridgeStorage.getCertifications().filter((c) => instStudentIds.has(c.studentId));
    allCerts = this.filterByDateRange(allCerts, (c) => c.issueDate || c.createdAt, filters);

    // Scoped and filtered placements
    let allPlacements = SkillBridgeStorage.getPlacements().filter((p) => instStudentIds.has(p.studentId));
    allPlacements = this.filterByDateRange(allPlacements, (p) => p.offerDate || p.createdAt, filters);

    const overview = this.calculateOverviewMetrics(instStudents, publishedOpps, allApps, allCerts, allPlacements);
    const skills = this.calculateSkillDistribution(instStudents);
    const skillGaps = this.calculateSkillGapAnalytics(instStudents, publishedOpps);
    const industryDemand = this.calculateIndustryDemand(publishedOpps);
    const supplyVsDemand = this.calculateSupplyVsDemand(skills, industryDemand.skills);
    const internships = this.calculateInternshipAnalytics(publishedOpps, allApps);
    const applications = this.calculateApplicationPipeline(allApps);
    const recruitment = this.calculateRecruitmentOutcomes(allApps);
    const placements = this.calculatePlacementAnalytics(allPlacements);
    const certifications = this.calculateCertificationAnalytics(allCerts, instStudents);
    const learning = this.calculateLearningAnalytics(instStudents);
    const careerTrends = this.calculateCareerTrends(instStudents);

    return {
      institutionId: effectiveInstId,
      institutionName: institutionProfile.name || 'Accredited Educational Institution',
      generatedAt: new Date().toISOString(),
      overview,
      skills,
      skillGaps,
      industryDemand,
      supplyVsDemand,
      internships,
      applications,
      recruitment,
      placements,
      certifications,
      learning,
      careerTrends,
      learningNotice:
        'Learning analytics will become available when learning resources and progress tracking are implemented.',
      appliedFilters: filters
        ? {
            graduationYear: filters.graduationYear,
            department: filters.department || filters.branch,
            degree: filters.degree,
            timeRange: filters.timeRange || 'ALL',
          }
        : undefined,
    };
  }

  /**
   * Aggregates real student learning progress across the institution cohort.
   */
  static calculateLearningAnalytics(students: Student[]) {
    const studentIds = new Set(students.map((s) => s.uid));
    const allProgress = SkillBridgeStorage.getLearningProgress().filter((p) => studentIds.has(p.studentId));
    const allResources = SkillBridgeStorage.getLearningResources();
    const resMap = new Map(allResources.map((r) => [r.id, r]));

    const engagedStudents = new Set(allProgress.map((p) => p.studentId)).size;
    const completedModules = allProgress.filter((p) => p.status === 'COMPLETED').length;
    const inProgressModules = allProgress.filter((p) => p.status === 'IN_PROGRESS').length;
    const totalTimeSpentMinutes = allProgress.reduce((acc, p) => {
      const hours = resMap.get(p.resourceId)?.estimatedHours || 1;
      return acc + (p.status === 'COMPLETED' ? hours * 60 : 0);
    }, 0);

    const skillMap: Record<string, { completions: number; learners: Set<string> }> = {};
    allProgress.forEach((p) => {
      const skill = resMap.get(p.resourceId)?.skillName || 'General';
      if (!skillMap[skill]) {
        skillMap[skill] = { completions: 0, learners: new Set() };
      }
      skillMap[skill].learners.add(p.studentId);
      if (p.status === 'COMPLETED') {
        skillMap[skill].completions += 1;
      }
    });

    const popularSkills = Object.entries(skillMap)
      .map(([skill, data]) => ({
        skill,
        completions: data.completions,
        learners: data.learners.size,
      }))
      .sort((a, b) => b.learners - a.learners)
      .slice(0, 10);

    return {
      totalEngagedStudents: engagedStudents,
      completedModules,
      inProgressModules,
      totalTimeSpentMinutes,
      popularSkills,
    };
  }

  /**
   * Aggregates student career targets across the cohort.
   */
  static calculateCareerTrends(students: Student[]) {
    const studentMap = new Map(students.map((s) => [s.uid, s]));
    const allPrefs = SkillBridgeStorage.getStudentCareerPreferences();
    const targets = SkillBridgeStorage.getCareerTargets();
    const targetLookup = new Map(targets.map((t) => [t.id, t]));

    const targetMap: Record<string, { title: string; count: number; totalReadiness: number }> = {};
    let studentsWithTarget = 0;

    Object.entries(allPrefs).forEach(([studentId, pref]) => {
      const student = studentMap.get(studentId);
      if (!student) return;
      const targetId = pref.selectedTargetIds?.[0];
      if (targetId) {
        studentsWithTarget += 1;
        const target = targetLookup.get(targetId);
        const title = target?.title || 'Selected Career Track';
        if (!targetMap[title]) {
          targetMap[title] = { title, count: 0, totalReadiness: 0 };
        }
        targetMap[title].count += 1;
        targetMap[title].totalReadiness += student.readinessScore || 0;
      }
    });

    const topTargets = Object.values(targetMap)
      .map((item) => ({
        title: item.title,
        count: item.count,
        averageReadiness: item.count > 0 ? Math.round(item.totalReadiness / item.count) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      studentsWithTarget,
      topTargets,
    };
  }

  /**
   * Generates formatted Report metadata for institution reports.
   */
  static async generateReport(
    reportType: 'SKILL_GAP' | 'INDUSTRY_DEMAND' | 'INTERNSHIP' | 'PLACEMENT',
    filters?: InstitutionFilterOptions,
    institutionId?: string,
    userRole: UserRole = 'INSTITUTION'
  ): Promise<ReportMetadata> {
    const analytics = await this.getInstitutionAnalytics(userRole, institutionId, filters);
    const nowIso = new Date().toISOString();
    const dateRangeLabel = filters?.timeRange ? `Filter: ${filters.timeRange}` : 'All-Time Record';

    if (reportType === 'SKILL_GAP') {
      const headers = [
        'Skill Name',
        'Industry Required Level (%)',
        'Cohort Average Level (%)',
        'Average Gap (%)',
        'Students With Gap',
        'Opportunities Requiring Skill',
      ];
      const rows: (string | number)[][] = analytics.skillGaps.map((g) => [
        g.skillName,
        g.requiredLevel,
        g.averageStudentLevel,
        g.averageGap,
        g.studentsWithGap,
        g.opportunityCount,
      ]);

      return {
        reportId: `REP-INST-GAP-${Date.now()}`,
        title: 'Institutional Curriculum Skill Gap & Industry Alignment Report',
        scope: `Institution: ${analytics.institutionName}`,
        entityName: analytics.institutionName,
        userRole: 'INSTITUTION',
        generatedAt: nowIso,
        dateRange: dateRangeLabel,
        appliedFilters: filters || {},
        dataHeaders: headers,
        dataRows: rows,
        summaryNotes: `Total Gaps Analyzed: ${analytics.skillGaps.length} | Cohort Size: ${analytics.overview.totalStudents} | Assessed Students: ${analytics.overview.studentsWithAssessedSkills}`,
      };
    }

    if (reportType === 'INDUSTRY_DEMAND') {
      const headers = ['Skill Name', 'Active Published Postings', 'Average Minimum Required Score (%)'];
      const rows: (string | number)[][] = analytics.industryDemand.skills.map((s) => [
        s.skillName,
        s.opportunityCount,
        s.averageRequiredScore,
      ]);

      return {
        reportId: `REP-INST-DEMAND-${Date.now()}`,
        title: 'Industry Skill Demand & Hiring Requirements Report',
        scope: `Institution: ${analytics.institutionName}`,
        entityName: analytics.institutionName,
        userRole: 'INSTITUTION',
        generatedAt: nowIso,
        dateRange: 'Active Published Industry Opportunities',
        appliedFilters: filters || {},
        dataHeaders: headers,
        dataRows: rows,
        summaryNotes: `Total Published Opportunities: ${analytics.overview.totalPublishedOpportunities} | Unique Skills in Demand: ${analytics.industryDemand.skills.length}`,
      };
    }

    if (reportType === 'INTERNSHIP') {
      const headers = ['Metric', 'Count / Value'];
      const rows: (string | number)[][] = [
        ['Published Internships', analytics.internships.publishedInternships],
        ['Total Internship Applications', analytics.internships.totalInternshipApplications],
        ['Under Review', analytics.internships.applicationsByStatus.UNDER_REVIEW || 0],
        ['Shortlisted', analytics.internships.applicationsByStatus.SHORTLISTED || 0],
        ['Interview', analytics.internships.applicationsByStatus.INTERVIEW || 0],
        ['Selected Candidates', analytics.internships.applicationsByStatus.SELECTED || 0],
        ['Rejected', analytics.internships.applicationsByStatus.REJECTED || 0],
      ];

      return {
        reportId: `REP-INST-INTERN-${Date.now()}`,
        title: 'Institutional Internship Activity & Outcomes Report',
        scope: `Institution: ${analytics.institutionName}`,
        entityName: analytics.institutionName,
        userRole: 'INSTITUTION',
        generatedAt: nowIso,
        dateRange: dateRangeLabel,
        appliedFilters: filters || {},
        dataHeaders: headers,
        dataRows: rows,
        summaryNotes: `Published Internships: ${analytics.internships.publishedInternships} | Total Applications: ${analytics.internships.totalInternshipApplications}`,
      };
    }

    // PLACEMENT Report
    const headers = ['Metric / State', 'Count / Value'];
    const p = analytics.placements;
    const rows: (string | number)[][] = [
      ['Total Placement Offers Issued', p?.totalOffers || 0],
      ['Offers Accepted', p?.acceptedOffers || 0],
      ['Offers Declined', p?.declinedOffers || 0],
      ['Joined Placements', p?.joinedPlacements || 0],
      ['Completed Placements', p?.completedPlacements || 0],
      ['Cancelled Placements', p?.cancelledPlacements || 0],
      ['Offer Acceptance Rate (%)', `${p?.acceptanceRate || 0}%`],
    ];

    if (p?.placementsByIndustry && p.placementsByIndustry.length > 0) {
      p.placementsByIndustry.forEach((ind) => {
        rows.push([`Placements at ${ind.industryName}`, ind.count]);
      });
    }

    return {
      reportId: `REP-INST-PLACE-${Date.now()}`,
      title: 'Institutional Placement & Career Outcomes Report',
      scope: `Institution: ${analytics.institutionName}`,
      entityName: analytics.institutionName,
      userRole: 'INSTITUTION',
      generatedAt: nowIso,
      dateRange: dateRangeLabel,
      appliedFilters: filters || {},
      dataHeaders: headers,
      dataRows: rows,
      summaryNotes: `Total Placement Offers: ${p?.totalOffers || 0} | Joined Placements: ${p?.joinedPlacements || 0} | Acceptance Rate: ${p?.acceptanceRate || 0}%`,
    };
  }

  /**
   * Converts Report metadata to downloadable CSV string.
   */
  static exportReportToCSV(report: ReportMetadata): string {
    const escapeCsv = (val: any) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const lines: string[] = [
      `# ${report.title}`,
      `# Scope: ${report.scope}`,
      `# Generated At: ${report.generatedAt}`,
      `# Date Range: ${report.dateRange}`,
      `# Summary: ${report.summaryNotes || 'N/A'}`,
      '',
      report.dataHeaders.map(escapeCsv).join(','),
      ...report.dataRows.map((row) => row.map(escapeCsv).join(',')),
    ];

    return lines.join('\n');
  }

  /**
   * 1. Overview Metrics
   */
  static calculateOverviewMetrics(
    students: Student[],
    publishedOpps: Opportunity[],
    applications: Application[],
    certifications: Certification[],
    placements: Placement[] = []
  ): InstitutionOverviewMetrics {
    const totalStudents = students.length;
    const studentsWithCompletedProfiles = students.filter(
      (s) => (s.profileCompletion || 0) >= 80
    ).length;

    const studentsWithAssessedSkills = students.filter((s) => {
      const hasAssessedSkills = (s.skills || []).some((sk) => sk.verified || sk.score > 0);
      return hasAssessedSkills;
    }).length;

    const totalPublishedOpportunities = publishedOpps.length;
    const internshipOpportunities = publishedOpps.filter(
      (o) => o.type === 'INTERNSHIP'
    ).length;

    const totalApplications = applications.length;
    const selectedCandidates = applications.filter(
      (a) => a.status === 'SELECTED'
    ).length;

    const verifiedCertifications = certifications.filter(
      (c) => c.status === 'VERIFIED'
    ).length;

    const totalPlacementOffers = placements.length;
    const totalAcceptedPlacements = placements.filter((p) => p.status === 'ACCEPTED' || p.status === 'JOINED' || p.status === 'COMPLETED').length;
    const totalJoinedPlacements = placements.filter((p) => p.status === 'JOINED' || p.status === 'COMPLETED').length;

    return {
      totalStudents,
      studentsWithCompletedProfiles,
      studentsWithAssessedSkills,
      totalPublishedOpportunities,
      internshipOpportunities,
      totalApplications,
      selectedCandidates,
      verifiedCertifications,
      totalPlacementOffers,
      totalAcceptedPlacements,
      totalJoinedPlacements,
    };
  }

  /**
   * 2. Skill Intelligence (Distribution)
   * Real student skill distribution with whitespace-trimmed, case-insensitive normalization.
   */
  static calculateSkillDistribution(students: Student[]): SkillDistributionItem[] {
    // Map normalized skill key -> { displaySkill, scores: number[], verifiedCount: number, studentIds: Set<string> }
    const skillAggregates = new Map<
      string,
      { displayName: string; scores: number[]; verifiedCount: number; studentIds: Set<string> }
    >();

    students.forEach((student) => {
      // Avoid counting the same student twice for a single normalized skill
      const studentHandledSkills = new Set<string>();

      (student.skills || []).forEach((skill) => {
        const normKey = this.normalizeSkillName(skill.name);
        if (!normKey) return;

        if (!skillAggregates.has(normKey)) {
          skillAggregates.set(normKey, {
            displayName: this.formatSkillDisplayName(skill.name),
            scores: [],
            verifiedCount: 0,
            studentIds: new Set(),
          });
        }

        const entry = skillAggregates.get(normKey)!;
        entry.studentIds.add(student.uid);

        if (!studentHandledSkills.has(normKey)) {
          studentHandledSkills.add(normKey);
          entry.scores.push(skill.score || 0);
          if (skill.verified) {
            entry.verifiedCount += 1;
          }
        }
      });
    });

    const result: SkillDistributionItem[] = [];
    skillAggregates.forEach((val) => {
      const studentCount = val.studentIds.size;
      const averageScore =
        val.scores.length > 0
          ? Math.round(val.scores.reduce((a, b) => a + b, 0) / val.scores.length)
          : 0;

      result.push({
        skill: val.displayName,
        studentCount,
        averageScore,
        verifiedCount: val.verifiedCount,
      });
    });

    // Sort descending by studentCount
    return result.sort((a, b) => b.studentCount - a.studentCount);
  }

  /**
   * 3. Skill Gap Analytics
   * Reuses the canonical calculateSkillGaps engine from src/lib/skillGapEngine.ts.
   * Evaluates student cohort levels against skills demanded by PUBLISHED opportunities.
   */
  static calculateSkillGapAnalytics(
    students: Student[],
    publishedOpps: Opportunity[]
  ): SkillGapAnalyticsItem[] {
    // Collect all required skills from published opportunities
    // Map normalized skill -> { displayName, requiredScores: number[], opportunityIds: Set<string> }
    const oppSkillsMap = new Map<
      string,
      { displayName: string; requiredScores: number[]; oppIds: Set<string> }
    >();

    publishedOpps.forEach((opp) => {
      (opp.requiredSkills || []).forEach((req) => {
        const norm = this.normalizeSkillName(req.name);
        if (!norm) return;

        if (!oppSkillsMap.has(norm)) {
          oppSkillsMap.set(norm, {
            displayName: this.formatSkillDisplayName(req.name),
            requiredScores: [],
            oppIds: new Set(),
          });
        }

        const entry = oppSkillsMap.get(norm)!;
        entry.requiredScores.push(req.score || 70);
        entry.oppIds.add(opp.id);
      });
    });

    const items: SkillGapAnalyticsItem[] = [];

    oppSkillsMap.forEach((entry, normKey) => {
      const avgRequiredScore = Math.round(
        entry.requiredScores.reduce((a, b) => a + b, 0) / (entry.requiredScores.length || 1)
      );

      // Evaluate every student against this required skill benchmark using calculateSkillGaps
      let totalStudentScore = 0;
      let studentsWithGap = 0;
      let totalGap = 0;
      const gapDistribution = {
        strong: 0,
        needsImprovement: 0,
        majorGap: 0,
      };

      students.forEach((st) => {
        // Reuse canonical skill gap engine
        const gapResult = calculateSkillGaps(
          st.skills || [],
          [{ name: entry.displayName, score: avgRequiredScore }]
        );

        const detail = gapResult.skills[0];
        if (detail) {
          totalStudentScore += detail.studentScore;
          totalGap += detail.gap;

          if (detail.gap > 0) {
            studentsWithGap += 1;
          }

          if (detail.classification === 'Strong') gapDistribution.strong += 1;
          else if (detail.classification === 'Needs Improvement') gapDistribution.needsImprovement += 1;
          else if (detail.classification === 'Major Gap') gapDistribution.majorGap += 1;
        }
      });

      const studentCount = students.length || 1;
      const averageStudentLevel = Math.round(totalStudentScore / studentCount);
      const averageGap = Math.round(totalGap / studentCount);

      items.push({
        skillName: entry.displayName,
        requiredLevel: avgRequiredScore,
        averageStudentLevel,
        averageGap,
        studentsWithGap,
        gapDistribution,
        opportunityCount: entry.oppIds.size,
      });
    });

    // Sort descending by opportunityCount, then by averageGap
    return items.sort((a, b) => b.opportunityCount - a.opportunityCount || b.averageGap - a.averageGap);
  }

  /**
   * 4. Industry Demand
   * Analyzes skills and configurations of PUBLISHED opportunities only.
   */
  static calculateIndustryDemand(publishedOpps: Opportunity[]): {
    skills: IndustryDemandItem[];
    opportunityTypes: OpportunityTypeDistribution[];
    workModes: WorkModeDistribution[];
  } {
    const skillCounts = new Map<string, { displayName: string; oppIds: Set<string>; scores: number[] }>();
    const typeCounts: Record<string, number> = {};
    const modeCounts: Record<string, number> = {};

    publishedOpps.forEach((opp) => {
      // Opportunity Type
      typeCounts[opp.type] = (typeCounts[opp.type] || 0) + 1;

      // Work Mode / Workplace Type
      const mode = opp.workplaceType || 'HYBRID';
      modeCounts[mode] = (modeCounts[mode] || 0) + 1;

      // Required Skills
      (opp.requiredSkills || []).forEach((req) => {
        const norm = this.normalizeSkillName(req.name);
        if (!norm) return;

        if (!skillCounts.has(norm)) {
          skillCounts.set(norm, {
            displayName: this.formatSkillDisplayName(req.name),
            oppIds: new Set(),
            scores: [],
          });
        }

        const entry = skillCounts.get(norm)!;
        entry.oppIds.add(opp.id);
        entry.scores.push(req.score || 70);
      });
    });

    const skills: IndustryDemandItem[] = [];
    skillCounts.forEach((val) => {
      const avgScore =
        val.scores.length > 0
          ? Math.round(val.scores.reduce((a, b) => a + b, 0) / val.scores.length)
          : 0;

      skills.push({
        skillName: val.displayName,
        opportunityCount: val.oppIds.size,
        averageRequiredScore: avgScore,
      });
    });

    skills.sort((a, b) => b.opportunityCount - a.opportunityCount);

    const opportunityTypes: OpportunityTypeDistribution[] = Object.entries(typeCounts).map(
      ([type, count]) => ({ type: type as OpportunityType, count })
    );

    const workModes: WorkModeDistribution[] = Object.entries(modeCounts).map(
      ([workMode, count]) => ({ workMode: workMode as WorkplaceType, count })
    );

    return { skills, opportunityTypes, workModes };
  }

  /**
   * 5. Supply vs Demand Comparison
   * Strictly descriptive comparison; no predictive claims.
   */
  static calculateSupplyVsDemand(
    studentSkills: SkillDistributionItem[],
    demandSkills: IndustryDemandItem[]
  ): SupplyDemandComparisonItem[] {
    const supplyMap = new Map<string, number>();
    studentSkills.forEach((s) => {
      supplyMap.set(this.normalizeSkillName(s.skill), s.studentCount);
    });

    const demandMap = new Map<string, number>();
    demandSkills.forEach((d) => {
      demandMap.set(this.normalizeSkillName(d.skillName), d.opportunityCount);
    });

    // Merge all skill names
    const allNormalizedKeys = new Set([...supplyMap.keys(), ...demandMap.keys()]);
    const items: SupplyDemandComparisonItem[] = [];

    allNormalizedKeys.forEach((key) => {
      const studentSupplyCount = supplyMap.get(key) || 0;
      const industryDemandCount = demandMap.get(key) || 0;

      let status: SupplyDemandComparisonItem['status'] = 'BALANCED';
      if (industryDemandCount > 0 && studentSupplyCount === 0) {
        status = 'UNADDRESSED';
      } else if (industryDemandCount > studentSupplyCount) {
        status = 'DEFICIT';
      } else if (studentSupplyCount > industryDemandCount * 2) {
        status = 'SURPLUS';
      }

      items.push({
        skill: this.formatSkillDisplayName(key),
        studentSupplyCount,
        industryDemandCount,
        status,
      });
    });

    // Sort by industry demand count descending
    return items.sort((a, b) => b.industryDemandCount - a.industryDemandCount);
  }

  /**
   * 6. Internship Analytics
   * Filtered exclusively to opportunities where type === 'INTERNSHIP'.
   */
  static calculateInternshipAnalytics(
    publishedOpps: Opportunity[],
    applications: Application[]
  ): InternshipAnalytics {
    const internships = publishedOpps.filter((o) => o.type === 'INTERNSHIP');
    const internshipIds = new Set(internships.map((i) => i.id));

    const internshipApps = applications.filter((a) => {
      return internshipIds.has(a.opportunityId) || a.opportunityType === 'INTERNSHIP';
    });

    const statusCounts: Record<ApplicationStatus, number> = {
      APPLIED: 0,
      UNDER_REVIEW: 0,
      SHORTLISTED: 0,
      INTERVIEW: 0,
      SELECTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    };

    internshipApps.forEach((a) => {
      if (statusCounts[a.status as ApplicationStatus] !== undefined) {
        statusCounts[a.status as ApplicationStatus] += 1;
      }
    });

    // Locations
    const locMap: Record<string, number> = {};
    internships.forEach((i) => {
      const loc = (i.location || 'Remote').trim();
      locMap[loc] = (locMap[loc] || 0) + 1;
    });

    const internshipsByLocation = Object.entries(locMap)
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count);

    // Work Modes
    const modeMap: Record<string, number> = {};
    internships.forEach((i) => {
      const mode = i.workplaceType || 'HYBRID';
      modeMap[mode] = (modeMap[mode] || 0) + 1;
    });

    const internshipsByWorkMode = Object.entries(modeMap)
      .map(([workMode, count]) => ({ workMode, count }))
      .sort((a, b) => b.count - a.count);

    return {
      publishedInternships: internships.length,
      totalInternshipApplications: internshipApps.length,
      applicationsByStatus: statusCounts,
      internshipsByLocation,
      internshipsByWorkMode,
    };
  }

  /**
   * 7. Application Pipeline Analytics
   * Canonical status counts across all student applications.
   */
  static calculateApplicationPipeline(applications: Application[]): ApplicationPipelineAnalytics {
    const statusCounts: Record<ApplicationStatus, number> = {
      APPLIED: 0,
      UNDER_REVIEW: 0,
      SHORTLISTED: 0,
      INTERVIEW: 0,
      SELECTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    };

    const typeMap: Record<string, number> = {};

    applications.forEach((a) => {
      if (statusCounts[a.status as ApplicationStatus] !== undefined) {
        statusCounts[a.status as ApplicationStatus] += 1;
      }
      const type = a.opportunityType || 'INTERNSHIP';
      typeMap[type] = (typeMap[type] || 0) + 1;
    });

    const applicationsByOpportunityType = Object.entries(typeMap).map(([type, count]) => ({
      type,
      count,
    }));

    return {
      totalApplications: applications.length,
      statusDistribution: statusCounts,
      applicationsByOpportunityType,
    };
  }

  /**
   * 8. Recruitment Outcomes Analytics
   * Strictly tracks SELECTED status as the recruitment outcome.
   * Selection Rate = (SELECTED applications / total applications) * 100
   */
  static calculateRecruitmentOutcomes(applications: Application[]): RecruitmentOutcomesAnalytics {
    const selectedApplications = applications.filter((a) => a.status === 'SELECTED');
    const selectedCandidates = selectedApplications.length;
    const totalApplications = applications.length;

    const selectionRate =
      totalApplications > 0
        ? Number(((selectedCandidates / totalApplications) * 100).toFixed(1))
        : 0;

    const typeMap: Record<string, number> = {};
    selectedApplications.forEach((a) => {
      const t = a.opportunityType || 'INTERNSHIP';
      typeMap[t] = (typeMap[t] || 0) + 1;
    });

    const selectionDistributionByOpportunityType = Object.entries(typeMap).map(([type, count]) => ({
      type,
      count,
    }));

    return {
      selectedCandidates,
      totalApplications,
      selectionRate,
      selectionDistributionByOpportunityType,
    };
  }

  /**
   * 9. Certification Analytics
   * Strictly counts VERIFIED vs PENDING vs REJECTED vs EXPIRED vs SELF_DECLARED.
   * Explicitly avoids counting SELF_DECLARED as VERIFIED.
   */
  static calculateCertificationAnalytics(
    certifications: Certification[],
    students: Student[]
  ): CertificationAnalytics {
    // Gather all certifications from both certifications collection and student sub-arrays
    const allCerts: Certification[] = [...certifications];
    students.forEach((st) => {
      (st.certifications || []).forEach((c) => {
        if (!allCerts.some((existing) => existing.id === c.id)) {
          allCerts.push(c);
        }
      });
    });

    let verifiedCertifications = 0;
    let pendingVerification = 0;
    let rejected = 0;
    let expired = 0;
    let selfDeclared = 0;

    allCerts.forEach((c) => {
      if (c.status === 'VERIFIED') verifiedCertifications += 1;
      else if (c.status === 'PENDING_VERIFICATION') pendingVerification += 1;
      else if (c.status === 'REJECTED') rejected += 1;
      else if (c.status === 'EXPIRED') expired += 1;
      else if (c.status === 'SELF_DECLARED') selfDeclared += 1;
    });

    return {
      totalCertifications: allCerts.length,
      verifiedCertifications,
      pendingVerification,
      rejected,
      expired,
      selfDeclared,
    };
  }

  /**
   * 10. Placement Analytics
   * Strictly counts real placement records (OFFERED, ACCEPTED, DECLINED, JOINED, COMPLETED, CANCELLED).
   * Acceptance rate = (acceptedOffers / totalOffers) * 100
   */
  static calculatePlacementAnalytics(placements: Placement[]): PlacementAnalytics {
    const totalOffers = placements.length;
    let acceptedOffers = 0;
    let declinedOffers = 0;
    let joinedPlacements = 0;
    let completedPlacements = 0;
    let cancelledPlacements = 0;

    const statusCounts: Record<PlacementStatus, number> = {
      OFFERED: 0,
      ACCEPTED: 0,
      DECLINED: 0,
      JOINED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };

    const typeCounts: Partial<Record<PlacementType, number>> = {};
    const industryCounts: Record<string, number> = {};

    placements.forEach((p) => {
      if (statusCounts[p.status] !== undefined) {
        statusCounts[p.status] += 1;
      }
      if (p.status === 'ACCEPTED' || p.status === 'JOINED' || p.status === 'COMPLETED') {
        acceptedOffers += 1;
      }
      if (p.status === 'DECLINED') {
        declinedOffers += 1;
      }
      if (p.status === 'JOINED' || p.status === 'COMPLETED') {
        joinedPlacements += 1;
      }
      if (p.status === 'COMPLETED') {
        completedPlacements += 1;
      }
      if (p.status === 'CANCELLED') {
        cancelledPlacements += 1;
      }

      const pType = p.placementType || 'INTERNSHIP';
      typeCounts[pType] = (typeCounts[pType] || 0) + 1;

      const comp = p.companyName || 'Unknown Employer';
      industryCounts[comp] = (industryCounts[comp] || 0) + 1;
    });

    const acceptanceRate =
      totalOffers > 0 ? Number(((acceptedOffers / totalOffers) * 100).toFixed(1)) : 0;

    const placementsByType = Object.entries(typeCounts).map(([type, count]) => ({
      type: type as PlacementType,
      count: count || 0,
    }));

    const placementsByIndustry = Object.entries(industryCounts)
      .map(([industryName, count]) => ({ industryName, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalOffers,
      acceptedOffers,
      declinedOffers,
      joinedPlacements,
      completedPlacements,
      cancelledPlacements,
      acceptanceRate,
      placementsByType,
      placementsByStatus: statusCounts,
      placementsByIndustry,
    };
  }

  // Convenience section extractors:
  static async getInstitutionOverview(institutionId?: string): Promise<InstitutionOverviewMetrics> {
    const data = await this.getInstitutionAnalytics('INSTITUTION', institutionId);
    return data.overview;
  }

  static async getSkillAnalytics(institutionId?: string): Promise<SkillDistributionItem[]> {
    const data = await this.getInstitutionAnalytics('INSTITUTION', institutionId);
    return data.skills;
  }

  static async getSkillGapAnalytics(institutionId?: string): Promise<SkillGapAnalyticsItem[]> {
    const data = await this.getInstitutionAnalytics('INSTITUTION', institutionId);
    return data.skillGaps;
  }

  static async getIndustryDemandAnalytics(): Promise<InstitutionAnalyticsPayload['industryDemand']> {
    const data = await this.getInstitutionAnalytics('INSTITUTION');
    return data.industryDemand;
  }

  static async getInternshipAnalytics(): Promise<InternshipAnalytics> {
    const data = await this.getInstitutionAnalytics('INSTITUTION');
    return data.internships;
  }

  static async getApplicationAnalytics(institutionId?: string): Promise<ApplicationPipelineAnalytics> {
    const data = await this.getInstitutionAnalytics('INSTITUTION', institutionId);
    return data.applications;
  }

  static async getRecruitmentAnalytics(institutionId?: string): Promise<RecruitmentOutcomesAnalytics> {
    const data = await this.getInstitutionAnalytics('INSTITUTION', institutionId);
    return data.recruitment;
  }

  static async getPlacementAnalytics(institutionId?: string): Promise<PlacementAnalytics | undefined> {
    const data = await this.getInstitutionAnalytics('INSTITUTION', institutionId);
    return data.placements;
  }

  static async getCertificationAnalytics(institutionId?: string): Promise<CertificationAnalytics> {
    const data = await this.getInstitutionAnalytics('INSTITUTION', institutionId);
    return data.certifications;
  }
}

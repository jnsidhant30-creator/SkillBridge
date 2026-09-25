import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { RecruitmentService } from './recruitmentService';
import { Opportunity, OpportunityType, WorkplaceType } from '../types/opportunity';
import { Application, ApplicationStatus } from '../types/application';
import { Placement } from '../types/placement';
import { UserRole } from '../types/user';
import {
  IndustryAnalyticsPayload,
  IndustryRecruitmentFunnelStage,
  IndustrySkillDemandItem,
  ReportMetadata,
} from '../types/analytics';

export class IndustryAnalyticsService {
  /**
   * Normalizes skill names for consistent aggregation.
   */
  static normalizeSkillName(name: string): string {
    return (name || '').trim().toLowerCase();
  }

  static formatSkillDisplayName(name: string): string {
    const trimmed = (name || '').trim();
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
    return knownMap[trimmed.toLowerCase()] || trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  }

  /**
   * Enforces enterprise boundary check for Industry analytics.
   */
  static verifyIndustryAccess(userRole?: UserRole, industryId?: string): void {
    if (userRole && userRole !== 'INDUSTRY' && userRole !== 'INSTITUTION') {
      throw new Error(`Unauthorized: Role "${userRole}" cannot access industry recruiter analytics.`);
    }
  }

  /**
   * Computes comprehensive descriptive analytics strictly for the authenticated industry.
   */
  static getIndustryAnalytics(industryIdParam?: string, userRole: UserRole = 'INDUSTRY'): IndustryAnalyticsPayload {
    this.verifyIndustryAccess(userRole, industryIdParam);

    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    const allOpps = OpportunityService.getOpportunities();
    const myOpps = allOpps.filter((o) => o.industryId === industryId);
    const myOppIds = new Set(myOpps.map((o) => o.id));

    const publishedOpps = myOpps.filter((o) => o.status === 'PUBLISHED');
    const draftOpps = myOpps.filter((o) => o.status === 'DRAFT');
    const closedOpps = myOpps.filter((o) => o.status === 'CLOSED' || o.status === 'ARCHIVED');

    const companyName = myOpps[0]?.companyName || 'Enterprise Partner';

    // Applications strictly scoped to this industry
    const allApps = SkillBridgeStorage.getApplications();
    const myApps = allApps.filter((a) => a.industryId === industryId || myOppIds.has(a.opportunityId));

    const appStatusCounts: Record<ApplicationStatus, number> = {
      APPLIED: 0,
      UNDER_REVIEW: 0,
      SHORTLISTED: 0,
      INTERVIEW: 0,
      SELECTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    };

    myApps.forEach((a) => {
      if (appStatusCounts[a.status] !== undefined) {
        appStatusCounts[a.status] += 1;
      }
    });

    // Interviews strictly scoped to this industry
    const allInterviews = SkillBridgeStorage.getInterviews();
    const myInterviews = allInterviews.filter(
      (i) => i.industryId === industryId || myOppIds.has(i.opportunityId)
    );
    const interviewsScheduled = myInterviews.filter(
      (i) => i.status === 'SCHEDULED'
    ).length;
    const interviewsCompleted = myInterviews.filter((i) => i.status === 'COMPLETED').length;

    // Placements strictly scoped to this industry
    const allPlacements = SkillBridgeStorage.getPlacements();
    const myPlacements = allPlacements.filter(
      (p) => p.industryId === industryId || myOppIds.has(p.opportunityId)
    );

    const offersExtended = myPlacements.length;
    const offersAccepted = myPlacements.filter(
      (p) => p.status === 'ACCEPTED' || p.status === 'JOINED' || p.status === 'COMPLETED'
    ).length;
    const joinedPlacements = myPlacements.filter((p) => p.status === 'JOINED' || p.status === 'COMPLETED').length;
    const completedPlacements = myPlacements.filter((p) => p.status === 'COMPLETED').length;

    // Skill Demand strictly from this industry's PUBLISHED opportunities
    const skillMap = new Map<string, { displayName: string; scores: number[]; count: number }>();

    publishedOpps.forEach((opp) => {
      (opp.requiredSkills || []).forEach((req) => {
        const norm = this.normalizeSkillName(req.name);
        if (!norm) return;

        if (!skillMap.has(norm)) {
          skillMap.set(norm, {
            displayName: this.formatSkillDisplayName(req.name),
            scores: [req.score || 70],
            count: 1,
          });
        } else {
          const entry = skillMap.get(norm)!;
          entry.scores.push(req.score || 70);
          entry.count += 1;
        }
      });
    });

    const skillDemand: IndustrySkillDemandItem[] = Array.from(skillMap.values())
      .map((entry) => ({
        skill: entry.displayName,
        requiredOpportunitiesCount: entry.count,
        averageRequiredScore: Math.round(
          entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length
        ),
      }))
      .sort((a, b) => b.requiredOpportunitiesCount - a.requiredOpportunitiesCount);

    // Recruitment Funnel
    const totalAppsCount = myApps.length;
    const underReviewCount =
      appStatusCounts.UNDER_REVIEW +
      appStatusCounts.SHORTLISTED +
      appStatusCounts.INTERVIEW +
      appStatusCounts.SELECTED;
    const shortlistedCount =
      appStatusCounts.SHORTLISTED + appStatusCounts.INTERVIEW + appStatusCounts.SELECTED;
    const interviewCount = appStatusCounts.INTERVIEW + appStatusCounts.SELECTED;
    const selectedCount = appStatusCounts.SELECTED;

    const recruitmentFunnel: IndustryRecruitmentFunnelStage[] = [
      { stage: 'Applications', count: totalAppsCount, description: 'Total candidate submissions received' },
      { stage: 'Under Review', count: underReviewCount, description: 'Screened or currently progressing' },
      { stage: 'Shortlisted', count: shortlistedCount, description: 'Advanced past initial screening' },
      { stage: 'Interview', count: interviewCount, description: 'Invited or completed technical interviews' },
      { stage: 'Selected', count: selectedCount, description: 'Finalist selection for formal offer' },
      { stage: 'Placement Offer', count: offersExtended, description: 'Formal placement/internship offer issued' },
      { stage: 'Accepted', count: offersAccepted, description: 'Offer accepted by candidate' },
      { stage: 'Joined', count: joinedPlacements, description: 'Confirmed started at enterprise' },
    ];

    // Opportunity Distributions
    const oppTypeMap: Record<OpportunityType, number> = {
      INTERNSHIP: 0,
      JOB: 0,
    };
    const workModeMap: Record<WorkplaceType, number> = {
      REMOTE: 0,
      HYBRID: 0,
      ON_SITE: 0,
    };
    const locationMap: Record<string, number> = {};

    myOpps.forEach((opp) => {
      if (oppTypeMap[opp.type] !== undefined) oppTypeMap[opp.type] += 1;
      if (opp.workplaceType && workModeMap[opp.workplaceType] !== undefined) {
        workModeMap[opp.workplaceType] += 1;
      }
      const loc = opp.location || 'Flexible';
      locationMap[loc] = (locationMap[loc] || 0) + 1;
    });

    const recentOpportunityMetrics = myOpps.slice(0, 5).map((o) => {
      const oApps = myApps.filter((a) => a.opportunityId === o.id);
      return {
        id: o.id,
        title: o.title,
        type: o.type,
        status: o.status,
        applicantsCount: oApps.length,
        shortlistedCount: oApps.filter(
          (a) => a.status === 'SHORTLISTED' || a.status === 'INTERVIEW' || a.status === 'SELECTED'
        ).length,
        selectedCount: oApps.filter((a) => a.status === 'SELECTED').length,
        createdAt: o.createdAt,
      };
    });

    return {
      industryId,
      companyName,
      generatedAt: new Date().toISOString(),
      overview: {
        publishedOpportunities: publishedOpps.length,
        draftOpportunities: draftOpps.length,
        closedOpportunities: closedOpps.length,
        totalApplicationsReceived: totalAppsCount,
        applicationsUnderReview: appStatusCounts.UNDER_REVIEW,
        shortlistedCandidates: appStatusCounts.SHORTLISTED,
        interviewsScheduled,
        interviewsCompleted,
        selectedCandidates: appStatusCounts.SELECTED,
        placementOffersExtended: offersExtended,
        placementOffersAccepted: offersAccepted,
        joinedPlacements,
        completedPlacements,
      },
      recruitmentFunnel,
      skillDemand,
      opportunityBreakdown: {
        byType: Object.entries(oppTypeMap).map(([type, count]) => ({
          type: type as OpportunityType,
          count,
        })),
        byWorkMode: Object.entries(workModeMap).map(([workMode, count]) => ({
          workMode: workMode as WorkplaceType,
          count,
        })),
        byLocation: Object.entries(locationMap)
          .map(([location, count]) => ({ location, count }))
          .sort((a, b) => b.count - a.count),
      },
      applicationStatusBreakdown: appStatusCounts,
      recentOpportunityMetrics,
    };
  }

  /**
   * Generates formatted Report metadata for industry reports.
   */
  static generateReport(
    reportType: 'RECRUITMENT_ACTIVITY' | 'SKILL_DEMAND',
    industryIdParam?: string,
    userRole: UserRole = 'INDUSTRY'
  ): ReportMetadata {
    const analytics = this.getIndustryAnalytics(industryIdParam, userRole);
    const nowIso = new Date().toISOString();

    if (reportType === 'RECRUITMENT_ACTIVITY') {
      const headers = ['Opportunity Title', 'Type', 'Status', 'Total Applicants', 'Shortlisted', 'Selected', 'Offers Extended'];
      const myOpps = OpportunityService.getOpportunities().filter((o) => o.industryId === analytics.industryId);
      const allApps = SkillBridgeStorage.getApplications();
      const allPlacements = SkillBridgeStorage.getPlacements();

      const rows: (string | number)[][] = myOpps.map((opp) => {
        const oppApps = allApps.filter((a) => a.opportunityId === opp.id);
        const shortlisted = oppApps.filter(
          (a) => a.status === 'SHORTLISTED' || a.status === 'INTERVIEW' || a.status === 'SELECTED'
        ).length;
        const selected = oppApps.filter((a) => a.status === 'SELECTED').length;
        const offers = allPlacements.filter((p) => p.opportunityId === opp.id).length;

        return [opp.title, opp.type, opp.status, oppApps.length, shortlisted, selected, offers];
      });

      return {
        reportId: `REP-IND-REC-${analytics.industryId}-${Date.now()}`,
        title: 'Enterprise Recruitment Activity & Funnel Report',
        scope: `Company Scope: ${analytics.companyName}`,
        entityName: analytics.companyName,
        userRole: 'INDUSTRY',
        generatedAt: nowIso,
        dateRange: 'All-Time Record',
        appliedFilters: { industryId: analytics.industryId },
        dataHeaders: headers,
        dataRows: rows,
        summaryNotes: `Published Postings: ${analytics.overview.publishedOpportunities} | Total Applications: ${analytics.overview.totalApplicationsReceived} | Selected Candidates: ${analytics.overview.selectedCandidates} | Offers Accepted: ${analytics.overview.placementOffersAccepted} | Joined: ${analytics.overview.joinedPlacements}`,
      };
    }

    // SKILL_DEMAND
    const headers = ['Required Skill', 'Published Postings Requiring Skill', 'Average Required Score (%)'];
    const rows: (string | number)[][] = analytics.skillDemand.map((s) => [
      s.skill,
      s.requiredOpportunitiesCount,
      s.averageRequiredScore,
    ]);

    return {
      reportId: `REP-IND-SKILL-${analytics.industryId}-${Date.now()}`,
      title: 'Enterprise Skill Demand & Qualification Requirements Report',
      scope: `Company Scope: ${analytics.companyName}`,
      entityName: analytics.companyName,
      userRole: 'INDUSTRY',
      generatedAt: nowIso,
      dateRange: 'Active Published Opportunities',
      appliedFilters: { industryId: analytics.industryId },
      dataHeaders: headers,
      dataRows: rows,
      summaryNotes: `Total Unique Skills Tracked: ${analytics.skillDemand.length} across ${analytics.overview.publishedOpportunities} published opportunities.`,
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
}

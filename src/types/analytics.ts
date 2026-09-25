import { ApplicationStatus } from './application';
import { OpportunityType, WorkplaceType } from './opportunity';
import { PlacementStatus, PlacementType } from './placement';
import { UserRole } from './user';
import { LearningProgressStatus } from './learning';

export type TimeRangeFilter = '7D' | '30D' | '90D' | 'YEAR' | 'ALL' | 'CUSTOM';

export interface DateFilterOptions {
  timeRange: TimeRangeFilter;
  customStartDate?: string;
  customEndDate?: string;
}

export interface InstitutionFilterOptions extends Partial<DateFilterOptions> {
  graduationYear?: number | 'ALL';
  department?: string | 'ALL';
  branch?: string | 'ALL';
  degree?: string | 'ALL';
}

// ============================================================================
// Student Analytics
// ============================================================================

export interface StudentSkillCategoryBreakdown {
  strong: { name: string; score: number; verified: boolean }[];
  needsImprovement: { name: string; score: number; verified: boolean }[];
  majorGap: { name: string; score: number; verified: boolean }[];
}

export interface StudentLearningAnalytics {
  totalEnrolled: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  totalTimeSpentMinutes: number;
  completedBySkill: { skill: string; count: number }[];
  statusDistribution: { status: LearningProgressStatus; count: number }[];
}

export interface StudentApplicationFunnel {
  totalSubmitted: number;
  statusCounts: Record<ApplicationStatus, number>;
  selectionRate: number; // (SELECTED / totalSubmitted) * 100
  opportunityTypeCounts: Record<OpportunityType, number>;
}

export interface StudentPlacementSummary {
  totalOffers: number;
  accepted: number;
  declined: number;
  joined: number;
  completed: number;
  cancelled: number;
  offers: {
    id: string;
    companyName: string;
    roleTitle: string;
    placementType: PlacementType;
    status: PlacementStatus;
    offerDate: string;
    joiningDate?: string;
    packageOrStipend?: string;
  }[];
}

export interface StudentAnalyticsPayload {
  studentId: string;
  studentName: string;
  generatedAt: string;
  metrics: {
    totalSkills: number;
    verifiedSkills: number;
    averageSkillScore: number;
    assessmentsCompleted: number;
    averageAssessmentScore: number;
    learningResourcesCompleted: number;
    activeApplications: number;
    scheduledInterviews: number;
    selectedApplications: number;
    placementOffersCount: number;
  };
  skills: {
    distribution: { skill: string; score: number; verified: boolean }[];
    categoryBreakdown: StudentSkillCategoryBreakdown;
    hasActiveRequirementSource: boolean;
    requirementSourceLabel?: string;
  };
  learning: StudentLearningAnalytics;
  applications: StudentApplicationFunnel;
  interviews: {
    total: number;
    scheduled: number;
    completed: number;
    cancelled: number;
  };
  placements: StudentPlacementSummary;
  careerTarget?: {
    id: string;
    title: string;
    readinessScore: number;
    targetDeadline?: string;
  };
}

// ============================================================================
// Industry Analytics
// ============================================================================

export interface IndustrySkillDemandItem {
  skill: string;
  requiredOpportunitiesCount: number;
  averageRequiredScore: number;
}

export interface IndustryRecruitmentFunnelStage {
  stage: string;
  count: number;
  description: string;
}

export interface IndustryAnalyticsPayload {
  industryId: string;
  companyName: string;
  generatedAt: string;
  overview: {
    publishedOpportunities: number;
    draftOpportunities: number;
    closedOpportunities: number;
    totalApplicationsReceived: number;
    applicationsUnderReview: number;
    shortlistedCandidates: number;
    interviewsScheduled: number;
    interviewsCompleted: number;
    selectedCandidates: number;
    placementOffersExtended: number;
    placementOffersAccepted: number;
    joinedPlacements: number;
    completedPlacements: number;
  };
  recruitmentFunnel: IndustryRecruitmentFunnelStage[];
  skillDemand: IndustrySkillDemandItem[];
  opportunityBreakdown: {
    byType: { type: OpportunityType; count: number }[];
    byWorkMode: { workMode: WorkplaceType; count: number }[];
    byLocation: { location: string; count: number }[];
  };
  applicationStatusBreakdown: Record<ApplicationStatus, number>;
  recentOpportunityMetrics: {
    id: string;
    title: string;
    type: OpportunityType;
    status: string;
    applicantsCount: number;
    shortlistedCount: number;
    selectedCount: number;
    createdAt: string;
  }[];
}

// ============================================================================
// Institution Analytics & Reports
// ============================================================================

export interface InstitutionLearningAnalytics {
  totalStudentsEngaged: number;
  totalModulesCompleted: number;
  totalModulesInProgress: number;
  popularSkillsInLearning: { skill: string; completions: number; activeLearners: number }[];
}

export interface InstitutionCareerTargetTrends {
  totalStudentsWithTargets: number;
  topTargetRoles: { roleTitle: string; studentCount: number; averageReadiness: number }[];
}

export interface ReportMetadata {
  reportId: string;
  title: string;
  scope: string;
  entityName: string;
  userRole: UserRole;
  generatedAt: string;
  dateRange: string;
  appliedFilters: Record<string, any>;
  dataHeaders: string[];
  dataRows: (string | number)[][];
  summaryNotes?: string;
}

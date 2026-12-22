import { ApplicationStatus } from './application';
import { OpportunityType, WorkplaceType } from './opportunity';
import { PlacementStatus, PlacementType } from './placement';

export interface InstitutionOverviewMetrics {
 totalStudents: number;
 studentsWithCompletedProfiles: number;
 studentsWithAssessedSkills: number;
 totalPublishedOpportunities: number;
 internshipOpportunities: number;
 totalApplications: number;
 selectedCandidates: number;
 verifiedCertifications: number;
 totalPlacementOffers?: number;
 totalAcceptedPlacements?: number;
 totalJoinedPlacements?: number;
}

export interface SkillDistributionItem {
 skill: string;
 studentCount: number;
 averageScore: number;
 verifiedCount: number;
}

export interface SkillGapAnalyticsItem {
 skillName: string;
 requiredLevel: number;
 averageStudentLevel: number;
 averageGap: number;
 studentsWithGap: number;
 gapDistribution: {
 strong: number;
 needsImprovement: number;
 majorGap: number;
 };
 opportunityCount: number;
}

export interface IndustryDemandItem {
 skillName: string;
 opportunityCount: number;
 averageRequiredScore: number;
}

export interface OpportunityTypeDistribution {
 type: OpportunityType;
 count: number;
}

export interface WorkModeDistribution {
 workMode: WorkplaceType;
 count: number;
}

export interface SupplyDemandComparisonItem {
 skill: string;
 studentSupplyCount: number;
 industryDemandCount: number;
 status: 'SURPLUS' | 'BALANCED' | 'DEFICIT' | 'UNADDRESSED';
}

export interface InternshipAnalytics {
 publishedInternships: number;
 totalInternshipApplications: number;
 applicationsByStatus: Record<ApplicationStatus, number>;
 internshipsByLocation: { location: string; count: number }[];
 internshipsByWorkMode: { workMode: string; count: number }[];
}

export interface ApplicationPipelineAnalytics {
 totalApplications: number;
 statusDistribution: Record<ApplicationStatus, number>;
 applicationsByOpportunityType: { type: string; count: number }[];
}

export interface RecruitmentOutcomesAnalytics {
 selectedCandidates: number;
 totalApplications: number;
 selectionRate: number; // Documented calculation: (selectedCandidates / totalApplications) * 100
 selectionDistributionByOpportunityType: { type: string; count: number }[];
}

export interface CertificationAnalytics {
 totalCertifications: number;
 verifiedCertifications: number;
 pendingVerification: number;
 rejected: number;
 expired: number;
 selfDeclared: number;
}

export interface PlacementAnalytics {
 totalOffers: number;
 acceptedOffers: number;
 declinedOffers: number;
 joinedPlacements: number;
 completedPlacements: number;
 cancelledPlacements: number;
 acceptanceRate: number; // (acceptedOffers / totalOffers) * 100
 placementsByType: { type: PlacementType; count: number }[];
 placementsByStatus: Record<PlacementStatus, number>;
 placementsByIndustry: { industryName: string; count: number }[];
}

export interface InstitutionAnalyticsDataAvailability {
 hasStudents: boolean;
 hasApplications: boolean;
 hasCertifications: boolean;
 hasPlacements: boolean;
 hasLearningActivity: boolean;
 hasCareerTargets: boolean;
 studentsTruncated?: boolean;
 opportunitiesTruncated?: boolean;
}

export interface InstitutionAnalyticsPayload {
 institutionId: string;
 institutionName: string;
 generatedAt: string;
 overview: InstitutionOverviewMetrics;
 skills: SkillDistributionItem[];
 skillGaps: SkillGapAnalyticsItem[];
 industryDemand: {
 skills: IndustryDemandItem[];
 opportunityTypes: OpportunityTypeDistribution[];
 workModes: WorkModeDistribution[];
 };
 supplyVsDemand: SupplyDemandComparisonItem[];
 internships: InternshipAnalytics;
 applications: ApplicationPipelineAnalytics;
 recruitment: RecruitmentOutcomesAnalytics;
 placements?: PlacementAnalytics;
 certifications: CertificationAnalytics;
 learning?: {
 totalEngagedStudents: number;
 completedModules: number;
 inProgressModules: number;
 totalTimeSpentMinutes: number;
 popularSkills: { skill: string; completions: number; learners: number }[];
 };
 careerTrends?: {
 studentsWithTarget: number;
 topTargets: { title: string; count: number; averageReadiness: number }[];
 };
 appliedFilters?: {
 graduationYear?: number | 'ALL';
 department?: string | 'ALL';
 degree?: string | 'ALL';
 timeRange?: string;
 };
 dataAvailability?: InstitutionAnalyticsDataAvailability;
 learningNotice?: string;
}

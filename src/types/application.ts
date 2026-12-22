import { MatchBreakdown, SkillMatchItem } from './matching';
import { OpportunityType } from './opportunity';

export type ApplicationStatus =
 | 'APPLIED'
 | 'UNDER_REVIEW'
 | 'SHORTLISTED'
 | 'INTERVIEW'
 | 'SELECTED'
 | 'REJECTED'
 | 'WITHDRAWN';

export interface StatusHistoryEntry {
 status: ApplicationStatus;
 changedAt: string;
 changedBy: string;
 notes?: string;
}

export interface Application {
 id: string;
 studentId: string;
 studentName: string;
 studentEmail: string;
 studentBranch?: string;
 studentDegree?: string;
 studentLocation?: string;
 studentReadinessScore?: number;
 opportunityId: string;
 opportunityTitle: string;
 opportunityType: OpportunityType;
 industryId: string;
 companyName: string;
 matchScore: number;
 matchBreakdown: MatchBreakdown;
 skillMatchItems: SkillMatchItem[];
 strengths: string[];
 gaps: string[];
 status: ApplicationStatus;
 appliedAt: string;
 updatedAt: string;
 notes?: string;
 coverLetter?: string;
 projectUrl?: string;
 resumeUrl?: string;
 resumeStoragePath?: string;
 statusHistory?: StatusHistoryEntry[];
}

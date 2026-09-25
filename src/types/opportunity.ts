export type OpportunityType = 'INTERNSHIP' | 'JOB';

export type WorkplaceType = 'REMOTE' | 'HYBRID' | 'ON_SITE';

export type OpportunityStatus = 'DRAFT' | 'OPEN' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';

export interface RequiredSkill {
  name: string;
  score: number; // 0 - 100 required minimum level
  mandatory?: boolean;
  weight?: number; // default 1
}

export interface EligibilityCriteria {
  minDegree?: string;
  branches?: string[];
  minGraduationYear?: number;
  minExperienceYears?: number;
  minCerts?: number;
  locationRequirement?: string;
  requiredCertifications?: string[];
}

export interface Opportunity {
  id: string;
  industryId: string;
  companyName: string;
  companyLogo?: string;
  title: string;
  description: string;
  type: OpportunityType;
  location: string;
  workplaceType?: 'REMOTE' | 'HYBRID' | 'ON_SITE';
  duration?: string; // e.g. "3 Months", "6 Months", "Full Time"
  stipend?: string; // e.g. "₹25,000 / month" or "₹12-18 LPA"
  requiredSkills: RequiredSkill[];
  eligibility: EligibilityCriteria;
  minExp?: number;
  requiredInterests?: string[];
  preferredInterests?: string[];
  requiredCertifications?: string[];
  deadline: string;
  applicationDeadline?: string;
  status: OpportunityStatus;
  openingsCount: number;
  appliedCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Normalizes an opportunity to ensure canonical fields (minExp, applicationDeadline, etc.)
 * are synchronized with eligibility and legacy aliases.
 */
export function normalizeOpportunity(opp: Opportunity): Opportunity {
  const minExp = opp.minExp ?? opp.eligibility?.minExperienceYears ?? 0;
  const applicationDeadline = opp.applicationDeadline || opp.deadline || '';
  const requiredInterests = opp.requiredInterests || opp.preferredInterests || [];
  const requiredCertifications = opp.requiredCertifications || opp.eligibility?.requiredCertifications || [];

  return {
    ...opp,
    minExp,
    applicationDeadline,
    deadline: opp.deadline || applicationDeadline,
    requiredInterests,
    preferredInterests: opp.preferredInterests || requiredInterests,
    requiredCertifications,
    eligibility: {
      ...opp.eligibility,
      minExperienceYears: minExp,
      requiredCertifications,
    },
  };
}

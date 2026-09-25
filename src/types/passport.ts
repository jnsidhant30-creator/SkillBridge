import { Project } from './project';

export type SkillVerificationStatus = 'SELF_DECLARED' | 'ASSESSED' | 'VERIFIED';

export interface PassportSkill {
  name: string;
  score: number; // 0 - 100
  category?: string;
  status: SkillVerificationStatus;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  lastTested?: string;
  assessmentEvidence?: {
    assessmentTitle: string;
    score: number;
    completedAt: string;
  };
}

export interface PassportVerifiedCertification {
  id: string;
  name: string;
  issuingOrganization: string;
  credentialId?: string;
  issueDate?: string;
  expiryDate?: string;
  credentialUrl?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  status: 'VERIFIED';
}

export interface PassportAssessmentEvidence {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  overallScore: number;
  submittedAt: string;
  attemptNumber?: number;
  skillScores: {
    skillName: string;
    score: number;
  }[];
}

export interface PassportLearningEvidence {
  id: string;
  resourceId: string;
  resourceTitle: string;
  skillName: string;
  provider?: string;
  completedAt: string;
  isVerifiedSkill: false; // Invariant: Learning completion is evidence only, never verified skill
}

export interface PublicPassport {
  id: string; // studentId
  studentId: string;
  fullName: string;
  headline?: string;
  bio?: string;
  institutionName: string;
  degree: string;
  branch: string;
  graduationYear?: number;
  profilePhotoUrl?: string;
  isPublic: boolean;
  skills: PassportSkill[];
  verifiedCertifications: PassportVerifiedCertification[];
  projects: Project[];
  assessmentEvidence: PassportAssessmentEvidence[];
  learningEvidence: PassportLearningEvidence[];
  readinessScore: number;
  ledgerHash: string;
  publishedAt: string;
  updatedAt: string;
}

export interface StudentPassportSettings {
  isPublic: boolean;
  showProjects: boolean;
  showAssessments: boolean;
  showLearning: boolean;
  customHeadline?: string;
  customBio?: string;
  updatedAt: string;
}

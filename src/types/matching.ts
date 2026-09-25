export type SkillGapClassification = 'Strong' | 'Needs Improvement' | 'Major Gap';

export interface SkillGapDetail {
  skillName: string;
  studentScore: number;
  requiredScore: number;
  gap: number;
  classification: SkillGapClassification;
}

export interface SkillGapResult {
  skills: SkillGapDetail[];
  strongSkills: SkillGapDetail[];
  improvementSkills: SkillGapDetail[];
  majorGapSkills: SkillGapDetail[];
  stats: {
    totalRequired: number;
    strongCount: number;
    improvementCount: number;
    majorGapCount: number;
  };
}

export type RecommendationPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface LearningRecommendation {
  skillName: string;
  classification: SkillGapClassification;
  priority: RecommendationPriority;
  studentScore: number;
  requiredScore: number;
  gap: number;
  reason: string;
}

export interface LearningRecommendationResult {
  recommendations: LearningRecommendation[];
  totalRecommendations: number;
  highPriorityCount: number;
  mediumPriorityCount: number;
}

export interface MatchBreakdown {
  skillScore: number; // 0 - 50
  qualificationScore: number; // 0 - 15
  interestScore: number; // 0 - 15
  experienceScore: number; // 0 - 10
  locationScore: number; // 0 - 5
  certificationScore: number; // 0 - 5
  skill?: number;
  qualification?: number;
  interest?: number;
  experience?: number;
  location?: number;
  certification?: number;
}

export interface SkillMatchItem {
  name: string;
  requiredSkill?: string;
  studentScore: number;
  requiredScore: number;
  gap: number;
  status: 'Strong Match' | 'Needs Improvement' | 'Major Gap';
  classification?: SkillGapClassification;
  contribution?: number;
  weightedContribution: number;
}

export interface OpportunityMatchResult {
  overallScore: number; // 0 - 100
  breakdown: MatchBreakdown;
  skillBreakdown: SkillMatchItem[];
  skillDetails?: SkillMatchItem[];
  strengths: string[];
  gaps: string[];
  explanation: string;
  skillGaps?: SkillGapResult;
  calculatedAt?: string;
  opportunityId?: string;
  studentId?: string;
}

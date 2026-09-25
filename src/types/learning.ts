import { RecommendationPriority, SkillGapClassification } from './matching';

export type LearningResourceType =
  | 'COURSE'
  | 'TUTORIAL'
  | 'DOCUMENTATION'
  | 'VIDEO'
  | 'BOOK'
  | 'PROJECT';

export type LearningDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export interface LearningResource {
  id: string;
  title: string;
  description?: string;
  skillName: string; // Normalized: trim + case-insensitive matching
  provider?: string;
  resourceType: LearningResourceType;
  url: string;
  difficulty?: LearningDifficulty | string;
  estimatedHours?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LearningProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface LearningProgress {
  id: string; // Deterministic: `${studentId}_${resourceId}`
  studentId: string;
  resourceId: string;
  status: LearningProgressStatus;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RequirementSource {
  type: 'OPPORTUNITY' | 'CAREER_TARGET';
  title: string;
  id?: string;
}

export interface RecommendedLearningItem {
  skill: string;
  gapSeverity: SkillGapClassification;
  gapPoints: number;
  priority: RecommendationPriority;
  studentScore: number;
  requiredScore: number;
  reason: string;
  source: RequirementSource;
  resource?: LearningResource; // Real resource from learningResources; undefined if none exists
}

export interface LearningEvidence {
  id: string;
  studentId: string;
  resourceId: string;
  resourceTitle: string;
  skillName: string;
  provider?: string;
  completedAt: string;
  isVerifiedSkill: false; // Completing learning is evidence only; NEVER automatic skill verification
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  SkillGapDetail,
  SkillGapResult,
  LearningRecommendationResult,
  OpportunityMatchResult,
} from './matching';
import { LearningResource } from './learning';
import { Opportunity } from './opportunity';

export interface CareerRequiredSkill {
  skillName: string;
  requiredScore: number;
}

export interface CareerTarget {
  id: string;
  title: string;
  description?: string;
  requiredSkills: CareerRequiredSkill[];
  preferredSkills?: CareerRequiredSkill[];
  qualification?: string;
  preferredInterests?: string[];
  requiredCertifications?: string[];
  minimumExperienceYears?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentCareerPreference {
  studentId: string;
  selectedTargetIds: string[];
  updatedAt: string;
}

export interface CareerReadinessSummary {
  totalRequiredSkills: number;
  strongCount: number;
  improvementCount: number;
  majorGapCount: number;
  availableLearningResourcesCount: number;
  matchingOpportunitiesCount: number;
  /**
   * Deterministic Skill Coverage Ratio (% of required skills where studentScore >= requiredScore).
   * Exact formula: (strongCount / totalRequiredSkills) * 100, rounded to 1 decimal place.
   * If totalRequiredSkills === 0, returns 100.
   */
  skillCoveragePercentage: number;
}

export interface CareerAnalysisResult {
  careerTargetId: string;
  careerTitle: string;
  careerTarget: CareerTarget;
  gapResult: SkillGapResult;
  recommendations: LearningRecommendationResult;
  recommendedResources: {
    skillName: string;
    resources: LearningResource[];
  }[];
  matchingOpportunities: {
    opportunity: Opportunity;
    matchResult: OpportunityMatchResult;
  }[];
  readinessSummary: CareerReadinessSummary;
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PlanStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export type StepProgressStatus = 'STRONG' | 'IN_PROGRESS' | 'NEEDS_ATTENTION' | 'COMPLETED';

export interface PlanResourceItem {
  id: string;
  title: string;
  provider: string;
  resourceType: string;
  url: string;
  estimatedHours?: number;
  isCompleted: boolean;
}

export interface DevelopmentPlanStep {
  skillName: string;
  requiredScore: number;
  currentScore: number;
  gap: number;
  status: StepProgressStatus;
  learningResources: PlanResourceItem[];
  matchingOpportunityCount: number;
}

export interface LearningPlan {
  id: string;
  studentId: string;
  careerTargetId: string;
  careerTitle: string;
  status: PlanStatus;
  overallProgress: number; // 0 - 100 percentage based on resolved gaps & completed learning
  steps: DevelopmentPlanStep[];
  aiGuidance?: string;
  createdAt: string;
  updatedAt: string;
}

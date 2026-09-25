/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SkillBridgeStorage } from './storageService';
import { CareerService } from './careerService';
import { calculateSkillGaps } from '../lib/skillGapEngine';
import { generateRecommendations } from '../lib/recommendationEngine';
import { LearningService } from './learningService';
import { OpportunityService } from './opportunityService';
import { NotificationService } from './notificationService';
import {
  LearningPlan,
  DevelopmentPlanStep,
  PlanResourceItem,
  StepProgressStatus,
} from '../types/developmentPlan';
import { Student } from '../types/user';

export class DevelopmentPlanService {
  /**
   * Generates a deterministic development plan linking:
   * Career Target -> Required Skills -> Current Skills -> Skill Gaps -> Verified Learning Resources -> Opportunity Discovery.
   */
  static generateDeterministicPlan(
    student: Student,
    careerTargetId: string
  ): LearningPlan {
    const target = CareerService.getCareerTargetById(careerTargetId);
    if (!target) {
      throw new Error(`Career Target "${careerTargetId}" not found.`);
    }

    const studentSkills = (student.skills || []).map((s) => ({
      name: s.name,
      score: s.score || 0,
    }));

    const mappedTargetSkills = (target.requiredSkills || []).map((r) => ({
      name: r.skillName,
      score: r.requiredScore,
    }));

    const gapResult = calculateSkillGaps(studentSkills, mappedTargetSkills);
    const recommendations = generateRecommendations(gapResult);
    const existingProgress = SkillBridgeStorage.getLearningProgress().filter(
      (p) => p.studentId === student.uid
    );
    const completedResourceIds = new Set(
      existingProgress.filter((p) => p.status === 'COMPLETED').map((p) => p.resourceId)
    );

    const publishedOpps = OpportunityService.getOpportunities({ status: 'PUBLISHED' });

    let completedStepsCount = 0;

    const steps: DevelopmentPlanStep[] = target.requiredSkills.map((req) => {
      const gapDetail = (gapResult.skills || []).find(
        (d) => d.skillName.toLowerCase().trim() === req.skillName.toLowerCase().trim()
      );
      const currentScore = gapDetail ? gapDetail.studentScore : 0;
      const gap = gapDetail ? gapDetail.gap : req.requiredScore;

      // Find real matching learning resources
      const matchedResources = LearningService.getActiveLearningResources({
        skill: req.skillName,
      });

      const resourceItems: PlanResourceItem[] = matchedResources.map((r) => ({
        id: r.id,
        title: r.title,
        provider: r.provider || 'SkillBridge Academy',
        resourceType: r.resourceType,
        url: r.url,
        estimatedHours: r.estimatedHours,
        isCompleted: completedResourceIds.has(r.id),
      }));

      // Count published opportunities requiring this skill
      const matchingOppCount = publishedOpps.filter((opp) =>
        (opp.requiredSkills || []).some(
          (os) => os.name.toLowerCase().trim() === req.skillName.toLowerCase().trim()
        )
      ).length;

      let status: StepProgressStatus = 'NEEDS_ATTENTION';
      if (gap <= 0) {
        status = 'STRONG';
        completedStepsCount++;
      } else if (resourceItems.some((r) => r.isCompleted)) {
        status = 'IN_PROGRESS';
      }

      return {
        skillName: req.skillName,
        requiredScore: req.requiredScore,
        currentScore,
        gap,
        status,
        learningResources: resourceItems,
        matchingOpportunityCount: matchingOppCount,
      };
    });

    const totalSteps = steps.length || 1;
    const progressRatio = (completedStepsCount / totalSteps) * 100;
    const overallProgress = Number(progressRatio.toFixed(1));

    const planId = `plan_${student.uid}_${target.id}`;
    const nowIso = new Date().toISOString();

    const plan: LearningPlan = {
      id: planId,
      studentId: student.uid,
      careerTargetId: target.id,
      careerTitle: target.title,
      status: overallProgress >= 100 ? 'COMPLETED' : 'ACTIVE',
      overallProgress,
      steps,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return plan;
  }

  /**
   * Saves or updates a student's learning development plan in storage.
   */
  static savePlan(plan: LearningPlan): void {
    const plans = this.getStudentPlans(plan.studentId);
    const existingIndex = plans.findIndex((p) => p.id === plan.id);
    if (existingIndex >= 0) {
      plans[existingIndex] = { ...plan, updatedAt: new Date().toISOString() };
    } else {
      plans.push(plan);
    }
    SkillBridgeStorage.saveData('learningPlans', plans);

    // Trigger notification
    NotificationService.createNotificationInternal({
      recipientId: plan.studentId,
      title: 'Development Plan Updated',
      message: `Your learning plan for "${plan.careerTitle}" is now active with ${plan.steps.length} skill pathways.`,
      type: 'CAREER_UPDATE',
      actionUrl: '#career-guidance',
    });
  }

  /**
   * Retrieves all development plans for a given student.
   */
  static getStudentPlans(studentId: string): LearningPlan[] {
    const all = SkillBridgeStorage.getData<LearningPlan>('learningPlans');
    return all.filter((p) => p.studentId === studentId);
  }

  /**
   * Retrieves a single development plan by ID.
   */
  static getPlanById(planId: string): LearningPlan | undefined {
    const all = SkillBridgeStorage.getData<LearningPlan>('learningPlans');
    return all.find((p) => p.id === planId);
  }
}

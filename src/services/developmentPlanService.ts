/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { SkillBridgeStorage } from './storageService';
import { CareerService } from './careerService';
import { calculateSkillGaps } from '../lib/skillGapEngine';
import { LearningService } from './learningService';
import { OpportunityService } from './opportunityService';
import { NotificationService } from './notificationService';
import { auth, db } from '../lib/firebase';
import { FirestoreDataService, sanitizeForFirestore } from '../lib/firestoreService';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';
import { CareerTarget } from '../types/career';
import { LearningProgress, LearningResource } from '../types/learning';
import { Opportunity } from '../types/opportunity';
import {
  LearningPlan,
  DevelopmentPlanStep,
  PlanResourceItem,
  StepProgressStatus,
} from '../types/developmentPlan';
import { Student } from '../types/user';

function buildPlan(
  student: Student,
  target: CareerTarget,
  existingProgress: LearningProgress[],
  activeResources: LearningResource[],
  publishedOpps: Opportunity[]
): LearningPlan {
  const studentSkills = (student.skills || []).map((s) => ({
    name: s.name,
    score: s.score || 0,
  }));

  const mappedTargetSkills = (target.requiredSkills || []).map((r) => ({
    name: r.skillName,
    score: r.requiredScore,
  }));

  const gapResult = calculateSkillGaps(studentSkills, mappedTargetSkills);
  const completedResourceIds = new Set(
    existingProgress.filter((p) => p.status === 'COMPLETED').map((p) => p.resourceId)
  );

  let completedStepsCount = 0;

  const steps: DevelopmentPlanStep[] = target.requiredSkills.map((req) => {
    const gapDetail = (gapResult.skills || []).find(
      (d) => d.skillName.toLowerCase().trim() === req.skillName.toLowerCase().trim()
    );
    const currentScore = gapDetail ? gapDetail.studentScore : 0;
    const gap = gapDetail ? gapDetail.gap : req.requiredScore;

    const normSkill = req.skillName.toLowerCase().trim();
    const matchedResources = activeResources.filter(
      (r) => r.isActive && r.skillName.toLowerCase().trim() === normSkill
    );

    const resourceItems: PlanResourceItem[] = matchedResources.map((r) => ({
      id: r.id,
      title: r.title,
      provider: r.provider || 'SkillBridge Academy',
      resourceType: r.resourceType,
      url: r.url,
      estimatedHours: r.estimatedHours,
      isCompleted: completedResourceIds.has(r.id),
    }));

    const matchingOppCount = publishedOpps.filter((opp) =>
      (opp.requiredSkills || []).some(
        (os) => os.name.toLowerCase().trim() === normSkill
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
  const overallProgress = Number(((completedStepsCount / totalSteps) * 100).toFixed(1));
  const planId = `plan_${student.uid}_${target.id}`;
  const nowIso = new Date().toISOString();

  return {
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
}

export class DevelopmentPlanService {
  static async generateDeterministicPlanAsync(
    student: Student,
    careerTargetId: string
  ): Promise<LearningPlan> {
    if (isUnitTestFixtureMode()) {
      return this.generateDeterministicPlan(student, careerTargetId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to generate development plan.');
    }
    const targetSnap = await getDoc(doc(db, 'careerTargets', careerTargetId));
    if (!targetSnap.exists()) {
      throw new Error(`Career Target "${careerTargetId}" not found.`);
    }
    const target = { ...(targetSnap.data() as CareerTarget), id: targetSnap.id };
    const [existingProgress, activeResources, publishedOpps] = await Promise.all([
      LearningService.fetchMyLearningProgress(student.uid),
      LearningService.fetchActiveLearningResources(),
      FirestoreDataService.getPublishedOpportunities(100),
    ]);
    return buildPlan(student, target, existingProgress, activeResources, publishedOpps);
  }

  static async savePlanAsync(plan: LearningPlan): Promise<void> {
    if (isUnitTestFixtureMode()) {
      this.savePlan(plan);
      return;
    }
    if (!db || !auth?.currentUser || auth.currentUser.uid !== plan.studentId) {
      throw new Error('Authentication mismatch: Cannot save another student development plan.');
    }
    const planId = plan.id || `plan_${plan.studentId}_${Date.now()}`;
    await setDoc(
      doc(db, 'learningPlans', planId),
      sanitizeForFirestore({
        ...plan,
        id: planId,
        updatedAt: new Date().toISOString(),
      }),
      { merge: true }
    );
  }

  static async fetchStudentPlans(studentId: string, maxLimit = 50): Promise<LearningPlan[]> {
    if (!studentId) return [];
    if (isUnitTestFixtureMode()) {
      return this.getStudentPlans(studentId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load development plans.');
    }
    const cap = Math.min(Math.max(maxLimit, 1), 100);
    const snap = await getDocs(
      query(collection(db, 'learningPlans'), where('studentId', '==', studentId), limit(cap))
    );
    return snap.docs.map((d) => ({ ...(d.data() as LearningPlan), id: d.id }));
  }

  static generateDeterministicPlan(student: Student, careerTargetId: string): LearningPlan {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous DevelopmentPlanService.generateDeterministicPlan is disabled in runtime; use generateDeterministicPlanAsync().');
    }
    const target = CareerService.getCareerTargetById(careerTargetId);
    if (!target) {
      throw new Error(`Career Target "${careerTargetId}" not found.`);
    }
    const existingProgress = SkillBridgeStorage.getLearningProgress().filter(
      (p) => p.studentId === student.uid
    );
    const activeResources = LearningService.getActiveLearningResources();
    const publishedOpps = OpportunityService.getOpportunities({ status: 'PUBLISHED' });
    return buildPlan(student, target, existingProgress, activeResources, publishedOpps);
  }

  static savePlan(plan: LearningPlan): void {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous DevelopmentPlanService.savePlan is disabled in runtime; use savePlanAsync().');
    }
    const plans = this.getStudentPlans(plan.studentId);
    const existingIndex = plans.findIndex((p) => p.id === plan.id);
    if (existingIndex >= 0) {
      plans[existingIndex] = { ...plan, updatedAt: new Date().toISOString() };
    } else {
      plans.push(plan);
    }
    SkillBridgeStorage.saveData('learningPlans', plans);

    NotificationService.createNotificationInternal({
      recipientId: plan.studentId,
      title: 'Development Plan Updated',
      message: `Your learning plan for "${plan.careerTitle}" is now active with ${plan.steps.length} skill pathways.`,
      type: 'CAREER_UPDATE',
      actionUrl: '#career-guidance',
    });
  }

  static getStudentPlans(studentId: string): LearningPlan[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous DevelopmentPlanService.getStudentPlans is disabled in runtime; use fetchStudentPlans().');
    }
    const all = SkillBridgeStorage.getData<LearningPlan>('learningPlans');
    return all.filter((p) => p.studentId === studentId);
  }

  static getPlanById(planId: string): LearningPlan | undefined {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous DevelopmentPlanService.getPlanById is disabled in runtime.');
    }
    const all = SkillBridgeStorage.getData<LearningPlan>('learningPlans');
    return all.find((p) => p.id === planId);
  }
}

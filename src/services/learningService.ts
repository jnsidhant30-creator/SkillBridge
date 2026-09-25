import { calculateSkillGaps } from '../lib/skillGapEngine';
import { generateRecommendations } from '../lib/recommendationEngine';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { Student, UserRole } from '../types/user';
import { NotificationService } from './notificationService';
import {
  LearningEvidence,
  LearningProgress,
  LearningProgressStatus,
  LearningResource,
  LearningResourceType,
  RecommendedLearningItem,
  RequirementSource,
} from '../types/learning';

const normalizeSkill = (name: string): string => name.trim().toLowerCase();

export class LearningService {
  /**
   * Deterministic ID for progress documents: `{studentId}_{resourceId}`.
   * Enforces 1:1 progress tracking and prevents duplicate records.
   */
  static generateProgressId(studentId: string, resourceId: string): string {
    return `${studentId}_${resourceId}`;
  }

  /**
   * Retrieves active learning resources available for student discovery.
   * Inactive or draft curriculum resources are strictly filtered out.
   */
  static getActiveLearningResources(filters?: {
    skill?: string;
    resourceType?: LearningResourceType | 'ALL';
    difficulty?: string | 'ALL';
    provider?: string | 'ALL';
    search?: string;
  }): LearningResource[] {
    let resources = SkillBridgeStorage.getLearningResources().filter((r) => r.isActive);

    if (filters) {
      if (filters.skill && filters.skill !== 'ALL') {
        const normFilter = normalizeSkill(filters.skill);
        resources = resources.filter((r) => normalizeSkill(r.skillName) === normFilter);
      }

      if (filters.resourceType && filters.resourceType !== 'ALL') {
        resources = resources.filter((r) => r.resourceType === filters.resourceType);
      }

      if (filters.difficulty && filters.difficulty !== 'ALL') {
        resources = resources.filter((r) => r.difficulty === filters.difficulty);
      }

      if (filters.provider && filters.provider !== 'ALL') {
        resources = resources.filter((r) => r.provider === filters.provider);
      }

      if (filters.search && filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        resources = resources.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.skillName.toLowerCase().includes(q) ||
            (r.provider && r.provider.toLowerCase().includes(q)) ||
            (r.description && r.description.toLowerCase().includes(q))
        );
      }
    }

    return resources;
  }

  /**
   * Direct lookup of a specific learning resource.
   */
  static getLearningResourceById(resourceId: string): LearningResource | undefined {
    return SkillBridgeStorage.getLearningResources().find((r) => r.id === resourceId);
  }

  /**
   * Connects learning resources to the canonical skill-gap and recommendation engines.
   * Flow: Student Profile + Real Requirement Source -> skillGapEngine -> recommendationEngine -> learningResources.
   * 
   * Strict rules:
   * - If no requirement source is provided, does NOT invent skill gaps.
   * - Never fabricates fake resources or fake URLs.
   * - Strong skills are excluded from remediation by default.
   */
  static getRecommendedResources(
    student: Student,
    requirementSource?: RequirementSource
  ): {
    recommendations: RecommendedLearningItem[];
    notice?: string;
    requirementSource?: RequirementSource;
  } {
    if (!requirementSource || !requirementSource.id) {
      return {
        recommendations: [],
        notice: 'Select an opportunity or career target to generate skill-gap-based learning recommendations.',
      };
    }

    // Retrieve real required skills from the specified requirement source
    let requiredSkills: { name: string; score: number }[] = [];

    if (requirementSource.type === 'OPPORTUNITY') {
      const opp = OpportunityService.getOpportunityById(requirementSource.id);
      if (!opp || opp.status !== 'PUBLISHED') {
        return {
          recommendations: [],
          notice: 'Selected opportunity is not published or no longer available.',
          requirementSource,
        };
      }
      requiredSkills = (opp.requiredSkills || []).map((s) => ({
        name: s.name,
        score: s.score,
      }));
    } else {
      // Career target source
      return {
        recommendations: [],
        notice: 'No learning resources are currently available for this target.',
        requirementSource,
      };
    }

    if (requiredSkills.length === 0) {
      return {
        recommendations: [],
        notice: 'No required skills defined for this opportunity.',
        requirementSource,
      };
    }

    // 1. Calculate deterministic skill gaps using canonical skillGapEngine
    const studentSkills = (student.skills || []).map((s) => ({
      name: s.name,
      score: s.score,
    }));
    const gapResult = calculateSkillGaps(studentSkills, requiredSkills);

    // 2. Generate prioritized recommendations using canonical recommendationEngine
    const recResult = generateRecommendations(gapResult);

    // 3. Connect to real active learning resources only (NO fake URLs or synthetic courses)
    const activeResources = this.getActiveLearningResources();

    const items: RecommendedLearningItem[] = recResult.recommendations.map((rec) => {
      const normRecSkill = normalizeSkill(rec.skillName);
      // Find matching resource stored in learningResources
      const matchingResource = activeResources.find(
        (res) => normalizeSkill(res.skillName) === normRecSkill
      );

      return {
        skill: rec.skillName,
        gapSeverity: rec.classification,
        gapPoints: rec.gap,
        priority: rec.priority,
        studentScore: rec.studentScore,
        requiredScore: rec.requiredScore,
        reason: rec.reason,
        source: requirementSource,
        resource: matchingResource, // undefined if no real resource exists in collection
      };
    });

    return {
      recommendations: items,
      requirementSource,
    };
  }

  /**
   * Retrieves all learning progress records belonging strictly to the specified student.
   */
  static getMyLearningProgress(studentId: string): LearningProgress[] {
    return SkillBridgeStorage.getStudentLearningProgress(studentId);
  }

  /**
   * Direct deterministic lookup of a student's progress on a resource.
   */
  static getResourceProgress(
    studentId: string,
    resourceId: string
  ): LearningProgress | undefined {
    const progressId = this.generateProgressId(studentId, resourceId);
    return SkillBridgeStorage.getLearningProgress().find((p) => p.id === progressId);
  }

  /**
   * Initiates learning progress: NOT_STARTED -> IN_PROGRESS.
   * Enforces privacy: student can only initiate progress for themselves.
   */
  static startLearningResource(
    callerStudentId: string,
    targetStudentId: string,
    resourceId: string
  ): LearningProgress {
    if (callerStudentId !== targetStudentId) {
      throw new Error('Unauthorized: Student cannot create progress for another student.');
    }

    const resource = this.getLearningResourceById(resourceId);
    if (!resource || !resource.isActive) {
      throw new Error('Resource not found or is currently inactive.');
    }

    const progressId = this.generateProgressId(targetStudentId, resourceId);
    const existing = SkillBridgeStorage.getLearningProgress().find((p) => p.id === progressId);

    if (existing) {
      if (existing.status === 'COMPLETED') {
        throw new Error('Invalid state transition: Completed resource cannot be transitioned to in progress.');
      }
      return existing; // Already in progress, resume
    }

    const now = new Date().toISOString();
    const newProgress: LearningProgress = {
      id: progressId,
      studentId: targetStudentId,
      resourceId,
      status: 'IN_PROGRESS',
      startedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    SkillBridgeStorage.saveLearningProgress(newProgress);
    return newProgress;
  }

  /**
   * Completes a learning resource: IN_PROGRESS -> COMPLETED.
   * 
   * CRITICAL BUSINESS RULE:
   * Completing a learning resource is evidence only.
   * It MUST NOT:
   * - modify student's skill score
   * - set verified = true on any skill
   * - create a VERIFIED certification
   * - change assessment results
   * - alter matching scores
   */
  static completeLearningResource(
    callerStudentId: string,
    targetStudentId: string,
    resourceId: string
  ): { progress: LearningProgress; evidence: LearningEvidence } {
    if (callerStudentId !== targetStudentId) {
      throw new Error('Unauthorized: Student cannot modify progress for another student.');
    }

    const resource = this.getLearningResourceById(resourceId);
    if (!resource) {
      throw new Error('Resource not found.');
    }

    const progressId = this.generateProgressId(targetStudentId, resourceId);
    const existing = SkillBridgeStorage.getLearningProgress().find((p) => p.id === progressId);

    if (!existing) {
      throw new Error('Invalid state transition: Cannot complete a resource that has not been started.');
    }

    if (existing.status === 'COMPLETED') {
      // Idempotent return
      return {
        progress: existing,
        evidence: {
          id: `ev-${progressId}`,
          studentId: targetStudentId,
          resourceId,
          resourceTitle: resource.title,
          skillName: resource.skillName,
          provider: resource.provider,
          completedAt: existing.completedAt || existing.updatedAt,
          isVerifiedSkill: false,
        },
      };
    }

    if (existing.status !== 'IN_PROGRESS') {
      throw new Error(`Invalid state transition: Cannot transition from ${existing.status} to COMPLETED.`);
    }

    const now = new Date().toISOString();
    const completedProgress: LearningProgress = {
      ...existing,
      status: 'COMPLETED',
      completedAt: now,
      updatedAt: now,
    };

    SkillBridgeStorage.saveLearningProgress(completedProgress);

    // Phase 13: Emit learning completed notification
    try {
      NotificationService.createNotificationInternal({
        recipientId: targetStudentId,
        type: 'LEARNING_UPDATE',
        title: 'Learning Resource Completed',
        message: `You completed "${resource.title}". Evidence added to your learning portfolio.`,
        entityType: 'LEARNING_RESOURCE',
        entityId: resource.id,
        actionUrl: '/student/learning',
        eventKey: `learning_complete_${progressId}`,
      });
    } catch (notifErr) {
      console.warn('[LearningService] Notification generation notice:', notifErr);
    }

    // Evidence record created - explicitly non-verified
    const evidence: LearningEvidence = {
      id: `ev-${progressId}`,
      studentId: targetStudentId,
      resourceId,
      resourceTitle: resource.title,
      skillName: resource.skillName,
      provider: resource.provider,
      completedAt: now,
      isVerifiedSkill: false,
    };

    return {
      progress: completedProgress,
      evidence,
    };
  }

  /**
   * Resource management authorization:
   * Only INSTITUTION users can create/update learning resources.
   * Students and Industry users are strictly rejected.
   */
  static createLearningResource(
    callerRole: UserRole,
    data: Omit<LearningResource, 'id' | 'createdAt' | 'updatedAt'>
  ): LearningResource {
    if (callerRole !== 'INSTITUTION') {
      throw new Error('Unauthorized: Only Institution users are permitted to manage learning resources.');
    }

    const now = new Date().toISOString();
    const newResource: LearningResource = {
      ...data,
      id: `res-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      skillName: data.skillName.trim(),
      createdAt: now,
      updatedAt: now,
    };

    SkillBridgeStorage.saveLearningResource(newResource);
    return newResource;
  }

  /**
   * Deactivates a resource without deleting historic student progress records.
   */
  static deactivateLearningResource(callerRole: UserRole, resourceId: string): LearningResource {
    if (callerRole !== 'INSTITUTION') {
      throw new Error('Unauthorized: Only Institution users are permitted to manage learning resources.');
    }

    const resource = this.getLearningResourceById(resourceId);
    if (!resource) {
      throw new Error('Resource not found.');
    }

    const updated = {
      ...resource,
      isActive: false,
      updatedAt: new Date().toISOString(),
    };

    SkillBridgeStorage.saveLearningResource(updated);
    return updated;
  }
}

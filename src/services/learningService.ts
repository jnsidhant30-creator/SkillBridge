import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { calculateSkillGaps } from '../lib/skillGapEngine';
import { generateRecommendations } from '../lib/recommendationEngine';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { Student, UserRole } from '../types/user';
import { NotificationService } from './notificationService';
import { auth, db } from '../lib/firebase';
import { sanitizeForFirestore } from '../lib/firestoreService';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';
import { sanitizeExternalUrl } from '../lib/urlSafety';
import { Opportunity } from '../types/opportunity';
import {
  LearningEvidence,
  LearningProgress,
  LearningResource,
  LearningResourceType,
  RecommendedLearningItem,
  RequirementSource,
} from '../types/learning';

const normalizeSkill = (name: string): string => name.trim().toLowerCase();

function applyResourceFilters(
  list: LearningResource[],
  filters?: {
    skill?: string;
    resourceType?: LearningResourceType | 'ALL';
    difficulty?: string | 'ALL';
    provider?: string | 'ALL';
    search?: string;
  }
): LearningResource[] {
  let resources = list.filter((r) => r.isActive);
  if (!filters) return resources;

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
  return resources;
}

export class LearningService {
  static generateProgressId(studentId: string, resourceId: string): string {
    return `${studentId}_${resourceId}`;
  }

  /**
   * Authoritative Firestore read for active learning resources (bounded).
   */
  static async fetchActiveLearningResources(
    filters?: {
      skill?: string;
      resourceType?: LearningResourceType | 'ALL';
      difficulty?: string | 'ALL';
      provider?: string | 'ALL';
      search?: string;
    },
    maxLimit = 200
  ): Promise<LearningResource[]> {
    if (isUnitTestFixtureMode()) {
      return this.getActiveLearningResources(filters);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load learning resources.');
    }
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const snap = await getDocs(
      query(collection(db, 'learningResources'), where('isActive', '==', true), limit(cap))
    );
    const list = snap.docs.map((d) => ({ ...(d.data() as LearningResource), id: d.id }));
    return applyResourceFilters(list, filters);
  }

  static async fetchMyLearningProgress(studentId: string, maxLimit = 100): Promise<LearningProgress[]> {
    if (!studentId) return [];
    if (isUnitTestFixtureMode()) {
      return this.getMyLearningProgress(studentId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load learning progress.');
    }
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const snap = await getDocs(
      query(collection(db, 'learningProgress'), where('studentId', '==', studentId), limit(cap))
    );
    return snap.docs.map((d) => ({ ...(d.data() as LearningProgress), id: d.id }));
  }

  static async startLearningResourceAsync(
    callerStudentId: string,
    targetStudentId: string,
    resourceId: string
  ): Promise<LearningProgress> {
    if (callerStudentId !== targetStudentId) {
      throw new Error('Unauthorized: Student cannot create progress for another student.');
    }
    if (isUnitTestFixtureMode()) {
      return this.startLearningResource(callerStudentId, targetStudentId, resourceId);
    }
    if (!db || !auth?.currentUser || auth.currentUser.uid !== targetStudentId) {
      throw new Error('Authentication mismatch: Cannot write learning progress.');
    }
    const resSnap = await getDoc(doc(db, 'learningResources', resourceId));
    if (!resSnap.exists() || !resSnap.data()?.isActive) {
      throw new Error('Resource not found or is currently inactive.');
    }

    const progressId = this.generateProgressId(targetStudentId, resourceId);
    const progressRef = doc(db, 'learningProgress', progressId);
    const existingSnap = await getDoc(progressRef);
    if (existingSnap.exists()) {
      const existing = existingSnap.data() as LearningProgress;
      if (existing.status === 'COMPLETED') {
        throw new Error('Invalid state transition: Completed resource cannot be transitioned to in progress.');
      }
      return { ...existing, id: progressId };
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
    await setDoc(progressRef, sanitizeForFirestore(newProgress));
    return newProgress;
  }

  static async completeLearningResourceAsync(
    callerStudentId: string,
    targetStudentId: string,
    resourceId: string
  ): Promise<{ progress: LearningProgress; evidence: LearningEvidence }> {
    if (callerStudentId !== targetStudentId) {
      throw new Error('Unauthorized: Student cannot modify progress for another student.');
    }
    if (isUnitTestFixtureMode()) {
      return this.completeLearningResource(callerStudentId, targetStudentId, resourceId);
    }
    if (!db || !auth?.currentUser || auth.currentUser.uid !== targetStudentId) {
      throw new Error('Authentication mismatch: Cannot update learning progress.');
    }
    const resSnap = await getDoc(doc(db, 'learningResources', resourceId));
    if (!resSnap.exists()) {
      throw new Error('Resource not found.');
    }
    const resource = { ...(resSnap.data() as LearningResource), id: resSnap.id };
    const progressId = this.generateProgressId(targetStudentId, resourceId);
    const progressRef = doc(db, 'learningProgress', progressId);
    const existingSnap = await getDoc(progressRef);

    if (!existingSnap.exists()) {
      throw new Error('Invalid state transition: Cannot complete a resource that has not been started.');
    }
    const existing = { ...(existingSnap.data() as LearningProgress), id: progressId };
    if (existing.status === 'COMPLETED') {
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
    await updateDoc(progressRef, {
      status: 'COMPLETED',
      completedAt: now,
      updatedAt: now,
    });

    const completedProgress: LearningProgress = {
      ...existing,
      status: 'COMPLETED',
      completedAt: now,
      updatedAt: now,
    };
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
    return { progress: completedProgress, evidence };
  }

  static async createLearningResourceAsync(
    callerRole: UserRole,
    data: Omit<LearningResource, 'id' | 'createdAt' | 'updatedAt'> & { institutionId?: string }
  ): Promise<LearningResource> {
    if (callerRole !== 'INSTITUTION' && callerRole !== 'ADMIN') {
      throw new Error('Unauthorized: Only Institution users are permitted to manage learning resources.');
    }
    if (isUnitTestFixtureMode()) {
      return this.createLearningResource(callerRole, data);
    }
    if (!db || !auth?.currentUser) {
      throw new Error('Authentication required to create learning resource.');
    }
    if (!data.title?.trim() || !data.skillName?.trim()) {
      throw new Error('Title and skillName are required.');
    }
    let cleanUrl = data.url;
    if (data.url && data.url.trim()) {
      const sanitized = sanitizeExternalUrl(data.url.trim());
      if (!sanitized) {
        throw new Error('Enter a valid http or https learning resource URL.');
      }
      cleanUrl = sanitized;
    }

    const now = new Date().toISOString();
    const id = `lr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newResource: LearningResource = {
      ...data,
      id,
      url: cleanUrl,
      skillName: data.skillName.trim(),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(
      doc(db, 'learningResources', id),
      sanitizeForFirestore({
        ...newResource,
        institutionId: (data as any).institutionId || auth.currentUser.uid,
      })
    );
    return newResource;
  }

  static computeRecommendedResources(
    student: Student,
    requirementSource: RequirementSource | undefined,
    publishedOpportunities: Opportunity[],
    activeResources: LearningResource[]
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

    let requiredSkills: { name: string; score: number }[] = [];
    if (requirementSource.type === 'OPPORTUNITY') {
      const opp = publishedOpportunities.find((o) => o.id === requirementSource.id);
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

    const studentSkills = (student.skills || []).map((s) => ({
      name: s.name,
      score: s.score,
    }));
    const gapResult = calculateSkillGaps(studentSkills, requiredSkills);
    const recResult = generateRecommendations(gapResult);

    const items: RecommendedLearningItem[] = recResult.recommendations.map((rec) => {
      const normRecSkill = normalizeSkill(rec.skillName);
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
        resource: matchingResource,
      };
    });

    return { recommendations: items, requirementSource };
  }

  static getActiveLearningResources(filters?: {
    skill?: string;
    resourceType?: LearningResourceType | 'ALL';
    difficulty?: string | 'ALL';
    provider?: string | 'ALL';
    search?: string;
  }): LearningResource[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.getActiveLearningResources is disabled in runtime; use fetchActiveLearningResources().');
    }
    return applyResourceFilters(SkillBridgeStorage.getLearningResources(), filters);
  }

  static getLearningResourceById(resourceId: string): LearningResource | undefined {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.getLearningResourceById is disabled in runtime.');
    }
    return SkillBridgeStorage.getLearningResources().find((r) => r.id === resourceId);
  }

  static getRecommendedResources(
    student: Student,
    requirementSource?: RequirementSource
  ): {
    recommendations: RecommendedLearningItem[];
    notice?: string;
    requirementSource?: RequirementSource;
  } {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.getRecommendedResources is disabled in runtime; use computeRecommendedResources().');
    }
    const opps = OpportunityService.getPublishedOpportunities();
    const activeResources = this.getActiveLearningResources();
    return this.computeRecommendedResources(student, requirementSource, opps, activeResources);
  }

  static getMyLearningProgress(studentId: string): LearningProgress[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.getMyLearningProgress is disabled in runtime; use fetchMyLearningProgress().');
    }
    return SkillBridgeStorage.getStudentLearningProgress(studentId);
  }

  static getResourceProgress(
    studentId: string,
    resourceId: string
  ): LearningProgress | undefined {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.getResourceProgress is disabled in runtime.');
    }
    const progressId = this.generateProgressId(studentId, resourceId);
    return SkillBridgeStorage.getLearningProgress().find((p) => p.id === progressId);
  }

  static startLearningResource(
    callerStudentId: string,
    targetStudentId: string,
    resourceId: string
  ): LearningProgress {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.startLearningResource is disabled in runtime; use startLearningResourceAsync().');
    }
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
      return existing;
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

  static completeLearningResource(
    callerStudentId: string,
    targetStudentId: string,
    resourceId: string
  ): { progress: LearningProgress; evidence: LearningEvidence } {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.completeLearningResource is disabled in runtime; use completeLearningResourceAsync().');
    }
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

    return { progress: completedProgress, evidence };
  }

  static createLearningResource(
    callerRole: UserRole,
    data: Omit<LearningResource, 'id' | 'createdAt' | 'updatedAt'>
  ): LearningResource {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.createLearningResource is disabled in runtime; use createLearningResourceAsync().');
    }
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

  static deactivateLearningResource(callerRole: UserRole, resourceId: string): LearningResource {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous LearningService.deactivateLearningResource is disabled in runtime.');
    }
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

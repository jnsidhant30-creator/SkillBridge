/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SkillBridgeStorage } from './storageService';
import { FirestoreDataService } from '../lib/firestoreService';
import { CareerEngine } from '../lib/careerEngine';
import {
  CareerTarget,
  CareerAnalysisResult,
  StudentCareerPreference,
} from '../types/career';
import { Student } from '../types/user';

export interface CallerContext {
  authUid?: string;
  role?: string;
  institutionId?: string;
}

/**
 * Career Guidance Service.
 * Responsibilities:
 * - Fetch active career targets
 * - Fetch career target details
 * - Save student career preferences (multi-target supported)
 * - Fetch career analysis inputs
 * - Connect career requirements to existing pure deterministic engines
 * 
 * Note: Does NOT compute scoring internally; delegates strictly to CareerEngine.
 */
export class CareerService {
  /**
   * Retrieves all active career targets.
   * Open to authenticated students, industry, and institutions.
   */
  static getActiveCareerTargets(): CareerTarget[] {
    const all = SkillBridgeStorage.getCareerTargets();
    return all.filter((t) => t.isActive !== false);
  }

  /**
   * Retrieves single career target by ID.
   */
  static getCareerTargetById(id: string): CareerTarget | undefined {
    return SkillBridgeStorage.getCareerTargetById(id);
  }

  /**
   * Retrieves student's career preferences (target IDs).
   * Enforces privacy: student can only fetch their own preferences unless caller is Institution.
   */
  static getStudentPreferences(
    studentId: string,
    caller?: CallerContext
  ): StudentCareerPreference {
    if (caller && caller.role === 'STUDENT' && caller.authUid && caller.authUid !== studentId) {
      throw new Error("Unauthorized: Cannot access another student's career preferences.");
    }

    const pref = SkillBridgeStorage.getStudentCareerPreference(studentId);
    if (!pref) {
      return {
        studentId,
        selectedTargetIds: [],
        updatedAt: new Date().toISOString(),
      };
    }
    return pref;
  }

  /**
   * Toggles or updates a student's career target preference.
   * Multi-target exploration is fully supported.
   * Does NOT alter the student profile or student skills.
   */
  static async toggleCareerTargetPreference(
    studentId: string,
    targetId: string,
    caller?: CallerContext
  ): Promise<StudentCareerPreference> {
    if (caller && caller.role === 'STUDENT' && caller.authUid && caller.authUid !== studentId) {
      throw new Error("Unauthorized: Cannot modify another student's career preferences.");
    }

    const current = this.getStudentPreferences(studentId, caller);
    const existingSet = new Set(current.selectedTargetIds);

    if (existingSet.has(targetId)) {
      existingSet.delete(targetId);
    } else {
      existingSet.add(targetId);
    }

    const updated: StudentCareerPreference = {
      studentId,
      selectedTargetIds: Array.from(existingSet),
      updatedAt: new Date().toISOString(),
    };

    SkillBridgeStorage.saveStudentCareerPreference(updated);
    return updated;
  }

  /**
   * Explicitly sets all selected career targets for a student.
   */
  static async setCareerTargetPreferences(
    studentId: string,
    targetIds: string[],
    caller?: CallerContext
  ): Promise<StudentCareerPreference> {
    if (caller && caller.role === 'STUDENT' && caller.authUid && caller.authUid !== studentId) {
      throw new Error("Unauthorized: Cannot modify another student's career preferences.");
    }

    const updated: StudentCareerPreference = {
      studentId,
      selectedTargetIds: targetIds,
      updatedAt: new Date().toISOString(),
    };

    SkillBridgeStorage.saveStudentCareerPreference(updated);
    return updated;
  }

  /**
   * Performs on-demand pure career-fit analysis for a student and target.
   * No Gemini dependency; pure deterministic delegation.
   */
  static analyzeCareerFit(
    student: Student,
    target: CareerTarget
  ): CareerAnalysisResult {
    const learningResources = SkillBridgeStorage.getLearningResources();
    const opportunities = SkillBridgeStorage.getOpportunities();

    return CareerEngine.analyzeCareerFit(
      student,
      target,
      learningResources,
      opportunities
    );
  }
}

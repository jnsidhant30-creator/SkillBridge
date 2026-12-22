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
} from 'firebase/firestore';
import { SkillBridgeStorage } from './storageService';
import { sanitizeForFirestore } from '../lib/firestoreService';
import { CareerEngine } from '../lib/careerEngine';
import {
  CareerTarget,
  CareerAnalysisResult,
  StudentCareerPreference,
} from '../types/career';
import { LearningResource } from '../types/learning';
import { Opportunity } from '../types/opportunity';
import { Student } from '../types/user';
import { auth, db } from '../lib/firebase';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';

export interface CallerContext {
  authUid?: string;
  role?: string;
  institutionId?: string;
}

export class CareerService {
  static async fetchActiveCareerTargets(maxLimit = 100): Promise<CareerTarget[]> {
    if (isUnitTestFixtureMode()) {
      return this.getActiveCareerTargets();
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load career targets.');
    }
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const snap = await getDocs(query(collection(db, 'careerTargets'), limit(cap)));
    return snap.docs
      .map((d) => ({ ...(d.data() as CareerTarget), id: d.id }))
      .filter((t) => t.isActive !== false);
  }

  static async fetchStudentPreferences(
    studentId: string,
    caller?: CallerContext
  ): Promise<StudentCareerPreference> {
    if (caller && caller.role === 'STUDENT' && caller.authUid && caller.authUid !== studentId) {
      throw new Error("Unauthorized: Cannot access another student's career preferences.");
    }
    if (isUnitTestFixtureMode()) {
      return this.getStudentPreferences(studentId, caller);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load career preferences.');
    }
    const snap = await getDoc(doc(db, 'studentCareerTargets', studentId));
    if (!snap.exists()) {
      return {
        studentId,
        selectedTargetIds: [],
        updatedAt: new Date().toISOString(),
      };
    }
    const data = snap.data() as StudentCareerPreference;
    return {
      studentId,
      selectedTargetIds: Array.isArray(data.selectedTargetIds) ? data.selectedTargetIds : [],
      updatedAt: data.updatedAt || new Date().toISOString(),
    };
  }

  static async toggleCareerTargetPreference(
    studentId: string,
    targetId: string,
    caller?: CallerContext
  ): Promise<StudentCareerPreference> {
    if (caller && caller.role === 'STUDENT' && caller.authUid && caller.authUid !== studentId) {
      throw new Error("Unauthorized: Cannot modify another student's career preferences.");
    }

    if (isUnitTestFixtureMode()) {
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

    if (!db || !auth?.currentUser || auth.currentUser.uid !== studentId) {
      throw new Error('Authentication mismatch: Cannot update career preferences.');
    }

    const current = await this.fetchStudentPreferences(studentId, caller);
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
    await setDoc(doc(db, 'studentCareerTargets', studentId), sanitizeForFirestore(updated));
    return updated;
  }

  static async setCareerTargetPreferences(
    studentId: string,
    targetIds: string[],
    caller?: CallerContext
  ): Promise<StudentCareerPreference> {
    if (caller && caller.role === 'STUDENT' && caller.authUid && caller.authUid !== studentId) {
      throw new Error("Unauthorized: Cannot modify another student's career preferences.");
    }

    const cleanIds = Array.from(
      new Set(targetIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
    ).slice(0, 20);

    const updated: StudentCareerPreference = {
      studentId,
      selectedTargetIds: cleanIds,
      updatedAt: new Date().toISOString(),
    };

    if (isUnitTestFixtureMode()) {
      SkillBridgeStorage.saveStudentCareerPreference(updated);
      return updated;
    }

    if (!db || !auth?.currentUser || auth.currentUser.uid !== studentId) {
      throw new Error('Authentication mismatch: Cannot update career preferences.');
    }
    await setDoc(doc(db, 'studentCareerTargets', studentId), sanitizeForFirestore(updated));
    return updated;
  }

  static analyzeCareerFit(
    student: Student,
    target: CareerTarget,
    learningResourcesOverride?: LearningResource[],
    opportunitiesOverride?: Opportunity[]
  ): CareerAnalysisResult {
    const learningResources =
      learningResourcesOverride ??
      (isUnitTestFixtureMode() ? SkillBridgeStorage.getLearningResources() : []);
    const opportunities =
      opportunitiesOverride ??
      (isUnitTestFixtureMode() ? SkillBridgeStorage.getOpportunities() : []);

    return CareerEngine.analyzeCareerFit(student, target, learningResources, opportunities);
  }

  static getActiveCareerTargets(): CareerTarget[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous CareerService.getActiveCareerTargets is disabled in runtime; use fetchActiveCareerTargets().');
    }
    const all = SkillBridgeStorage.getCareerTargets();
    return all.filter((t) => t.isActive !== false);
  }

  static getCareerTargetById(id: string): CareerTarget | undefined {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous CareerService.getCareerTargetById is disabled in runtime.');
    }
    return SkillBridgeStorage.getCareerTargetById(id);
  }

  static getStudentPreferences(
    studentId: string,
    caller?: CallerContext
  ): StudentCareerPreference {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous CareerService.getStudentPreferences is disabled in runtime; use fetchStudentPreferences().');
    }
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
}

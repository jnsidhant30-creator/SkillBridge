import {
  FacultyCollaboration,
  CreateFacultyCollaborationInput,
  UpdateFacultyCollaborationInput,
  CollaborationStatus,
} from '../types/mentorship';
import { UserRole } from '../types/user';
import { SkillBridgeStorage } from './storageService';
import { auth, db } from '../lib/firebase';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { COLLECTIONS } from '../lib/firestoreService';

export interface AuthoritativeFacultyContext {
  authUid?: string;
  role?: UserRole;
  institutionId?: string;
}

export class FacultyCollaborationService {
  private static resolveCallerContext(ctx?: AuthoritativeFacultyContext): {
    uid: string;
    role: UserRole;
    institutionId?: string;
  } {
    if (ctx?.authUid && ctx?.role) {
      return {
        uid: ctx.authUid,
        role: ctx.role,
        institutionId: ctx.institutionId || ctx.authUid,
      };
    }

    if (auth?.currentUser) {
      const activeRole = SkillBridgeStorage.getActiveRole();
      return {
        uid: auth.currentUser.uid,
        role: ctx?.role || activeRole,
        institutionId: ctx?.institutionId || auth.currentUser.uid,
      };
    }

    const activeRole = SkillBridgeStorage.getActiveRole();
    let defaultUid = '';
    let institutionId = '';

    if (activeRole === 'INSTITUTION') {
      const inst = SkillBridgeStorage.getInstitutionProfile();
      defaultUid = inst.userId;
      institutionId = inst.userId;
    } else if (activeRole === 'INDUSTRY') {
      const ind = SkillBridgeStorage.getIndustryProfiles()[0];
      defaultUid = ind ? ind.userId : 'ind-cloudscale';
    } else {
      defaultUid = SkillBridgeStorage.getCurrentStudentId();
    }

    return {
      uid: ctx?.authUid || defaultUid,
      role: ctx?.role || activeRole,
      institutionId: ctx?.institutionId || institutionId,
    };
  }

  /**
   * Get all collaborations accessible to the caller.
   * - INSTITUTION: Only collaborations where collaboration.institutionId matches the caller's institution
   * - INDUSTRY: Only collaborations where collaboration.industryId matches caller's industryId
   * - STUDENT: No access (empty list)
   * - Unauthenticated: No access
   */
  static getCollaborations(callerCtx?: AuthoritativeFacultyContext): FacultyCollaboration[] {
    const { uid: callerUid, role: callerRole, institutionId } = this.resolveCallerContext(callerCtx);
    if (!callerUid) return [];

    const all = SkillBridgeStorage.getFacultyCollaborations();

    if (callerRole === 'INSTITUTION') {
      const targetInstId = institutionId || callerUid;
      return all.filter((c) => c.institutionId === targetInstId);
    }

    if (callerRole === 'INDUSTRY') {
      return all.filter((c) => c.industryId === callerUid);
    }

    // Students have no access to faculty collaboration internal records
    return [];
  }

  /**
   * Get a specific collaboration by ID.
   * Enforces security:
   * - Institution can only view its own collaboration.
   * - Industry can only view collaborations where they are explicitly associated.
   */
  static getCollaborationById(
    collabId: string,
    callerCtx?: AuthoritativeFacultyContext
  ): FacultyCollaboration | null {
    const { uid: callerUid, role: callerRole, institutionId } = this.resolveCallerContext(callerCtx);
    if (!callerUid) return null;

    const collab = SkillBridgeStorage.getFacultyCollaborationById(collabId);
    if (!collab) return null;

    if (callerRole === 'INSTITUTION') {
      const targetInstId = institutionId || callerUid;
      if (collab.institutionId !== targetInstId) {
        throw new Error(`Unauthorized: Institution '${targetInstId}' cannot access collaboration owned by '${collab.institutionId}'.`);
      }
      return collab;
    }

    if (callerRole === 'INDUSTRY') {
      if (collab.industryId !== callerUid) {
        throw new Error(`Unauthorized: Industry '${callerUid}' is not associated with collaboration '${collabId}'.`);
      }
      return collab;
    }

    throw new Error('Unauthorized: Students cannot access faculty collaboration records.');
  }

  /**
   * Create a new faculty collaboration.
   * Allowed ONLY for INSTITUTION role.
   * InstitutionId is strictly derived from the caller's context.
   */
  static async createCollaboration(
    input: CreateFacultyCollaborationInput,
    callerCtx?: AuthoritativeFacultyContext
  ): Promise<FacultyCollaboration> {
    const { uid: callerUid, role: callerRole, institutionId } = this.resolveCallerContext(callerCtx);

    if (!callerUid) {
      throw new Error('Authentication required: Unauthenticated user cannot create a collaboration.');
    }

    if (callerRole !== 'INSTITUTION') {
      throw new Error(`Unauthorized: Only users with the INSTITUTION role can create faculty collaborations (current: ${callerRole}).`);
    }

    const targetInstId = institutionId || callerUid;
    const now = new Date().toISOString();
    const id = `collab-${targetInstId}-${Date.now()}`;

    const newCollab: FacultyCollaboration = {
      id,
      institutionId: targetInstId,
      title: input.title.trim(),
      description: input.description?.trim(),
      collaborationType: input.collaborationType,
      industryId: input.industryId?.trim() || undefined,
      skills: input.skills || [],
      status: input.status || 'DRAFT',
      createdAt: now,
      updatedAt: now,
    };

    SkillBridgeStorage.saveFacultyCollaboration(newCollab);

    if (db) {
      try {
        await setDoc(doc(db, COLLECTIONS.FACULTY_COLLABORATIONS, newCollab.id), newCollab);
      } catch (err) {
        console.warn('[Firestore] Syncing faculty collaboration notice:', err);
      }
    }

    return newCollab;
  }

  /**
   * Update an existing faculty collaboration.
   * Only the owning institution can update it.
   */
  static async updateCollaboration(
    collabId: string,
    updates: UpdateFacultyCollaborationInput,
    callerCtx?: AuthoritativeFacultyContext
  ): Promise<FacultyCollaboration> {
    const { uid: callerUid, role: callerRole, institutionId } = this.resolveCallerContext(callerCtx);

    if (!callerUid) {
      throw new Error('Authentication required.');
    }

    if (callerRole !== 'INSTITUTION') {
      throw new Error('Unauthorized: Only the owning institution can update this collaboration.');
    }

    const collab = SkillBridgeStorage.getFacultyCollaborationById(collabId);
    if (!collab) {
      throw new Error(`Faculty collaboration '${collabId}' not found.`);
    }

    const targetInstId = institutionId || callerUid;
    if (collab.institutionId !== targetInstId) {
      throw new Error(`Unauthorized: Institution '${targetInstId}' cannot modify collaboration owned by '${collab.institutionId}'.`);
    }

    const now = new Date().toISOString();
    const updated: FacultyCollaboration = {
      ...collab,
      ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
      ...(updates.description !== undefined ? { description: updates.description.trim() } : {}),
      ...(updates.collaborationType !== undefined ? { collaborationType: updates.collaborationType } : {}),
      ...(updates.industryId !== undefined ? { industryId: updates.industryId.trim() || undefined } : {}),
      ...(updates.skills !== undefined ? { skills: updates.skills } : {}),
      ...(updates.status !== undefined ? { status: updates.status } : {}),
      updatedAt: now,
    };

    SkillBridgeStorage.saveFacultyCollaboration(updated);

    if (db) {
      try {
        await updateDoc(doc(db, COLLECTIONS.FACULTY_COLLABORATIONS, collabId), {
          ...updated,
        });
      } catch (err) {
        console.warn('[Firestore] Syncing faculty collaboration update notice:', err);
      }
    }

    return updated;
  }

  /**
   * Delete an existing collaboration.
   * Only the owning institution can delete it.
   */
  static async deleteCollaboration(
    collabId: string,
    callerCtx?: AuthoritativeFacultyContext
  ): Promise<void> {
    const { uid: callerUid, role: callerRole, institutionId } = this.resolveCallerContext(callerCtx);

    if (!callerUid || callerRole !== 'INSTITUTION') {
      throw new Error('Unauthorized: Only the owning institution can delete this collaboration.');
    }

    const collab = SkillBridgeStorage.getFacultyCollaborationById(collabId);
    if (!collab) {
      throw new Error(`Faculty collaboration '${collabId}' not found.`);
    }

    const targetInstId = institutionId || callerUid;
    if (collab.institutionId !== targetInstId) {
      throw new Error('Unauthorized: You cannot delete another institution\'s collaboration.');
    }

    SkillBridgeStorage.deleteFacultyCollaboration(collabId);

    if (db) {
      try {
        await deleteDoc(doc(db, COLLECTIONS.FACULTY_COLLABORATIONS, collabId));
      } catch (err) {
        console.warn('[Firestore] Syncing faculty collaboration delete notice:', err);
      }
    }
  }
}

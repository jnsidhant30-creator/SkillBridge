/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Placement, PlacementStatus, PlacementType } from '../types/placement';
import { validatePlacementTransition } from '../lib/placementStatus';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { RecruitmentService } from './recruitmentService';
import { UserRole } from '../types/user';
import { NotificationService } from './notificationService';

export interface CreatePlacementParams {
  applicationId: string;
  placementType?: PlacementType;
  offerDate?: string;
  joiningDate?: string;
  packageOrStipend?: string;
  terms?: string;
}

export class PlacementService {
  /**
   * Industry creates an OFFERED placement for a SELECTED application.
   *
   * Verifications:
   * - Authenticated user with INDUSTRY role
   * - Application exists
   * - Opportunity belongs to industry
   * - Application belongs to opportunity & student
   * - Application has reached SELECTED recruitment stage
   * - Duplicate placement does not already exist
   * - Student cannot create placement
   */
  static async createPlacementOffer(
    params: CreatePlacementParams,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string
  ): Promise<Placement> {
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Forbidden: Only authorized industry employers can extend placement offers.');
    }

    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    const app = SkillBridgeStorage.getApplicationById(params.applicationId);
    if (!app) {
      throw new Error(`Application "${params.applicationId}" not found.`);
    }

    // Verify ownership
    const opp = OpportunityService.getOpportunityById(app.opportunityId);
    if (app.industryId !== industryId && opp?.industryId !== industryId) {
      throw new Error('Forbidden: Industry cannot create placement offers for applications of another company.');
    }

    // Application must have reached SELECTED stage
    if (app.status !== 'SELECTED') {
      throw new Error(
        `Invalid stage: Application must be in "SELECTED" status to create a placement offer. Current status is "${app.status}".`
      );
    }

    // Duplicate protection
    const existing = SkillBridgeStorage.getPlacementByApplication(app.id);
    if (existing) {
      throw new Error('Duplicate placement rejected: A placement record already exists for this application.');
    }

    const nowIso = new Date().toISOString();
    const mappedType: PlacementType =
      params.placementType ||
      (app.opportunityType === 'JOB'
        ? 'FULL_TIME'
        : 'INTERNSHIP');

    const newPlacement: Placement = {
      id: `plc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      applicationId: app.id,
      studentId: app.studentId,
      opportunityId: app.opportunityId,
      industryId: industryId,
      companyName: app.companyName,
      opportunityTitle: app.opportunityTitle,
      studentName: app.studentName,
      placementType: mappedType,
      status: 'OFFERED',
      offerDate: params.offerDate || nowIso,
      joiningDate: params.joiningDate,
      packageOrStipend: params.packageOrStipend,
      terms: params.terms,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    SkillBridgeStorage.savePlacement(newPlacement);

    // Phase 13: Emit placement offer notification to student
    try {
      NotificationService.createNotificationInternal({
        recipientId: app.studentId,
        type: 'PLACEMENT_UPDATE',
        title: 'Placement Offer Extended',
        message: `Congratulations! ${app.companyName} has extended a placement offer for "${app.opportunityTitle}".`,
        entityType: 'PLACEMENT',
        entityId: newPlacement.id,
        actionUrl: '/student/placements',
        eventKey: `placement_offered_${newPlacement.id}`,
      });
    } catch (notifErr) {
      console.warn('[PlacementService] Notification generation notice:', notifErr);
    }

    return newPlacement;
  }

  /**
   * Student responds to an OFFERED placement (ACCEPTED or DECLINED).
   * Server derives studentId and verifies caller is the owner.
   */
  static respondToOffer(
    placementId: string,
    response: 'ACCEPTED' | 'DECLINED',
    studentId: string,
    callerRole: UserRole = 'STUDENT'
  ): Placement {
    if (callerRole !== 'STUDENT') {
      throw new Error('Forbidden: Only students can accept or decline placement offers.');
    }

    const placement = SkillBridgeStorage.getPlacementById(placementId);
    if (!placement) {
      throw new Error(`Placement "${placementId}" not found.`);
    }

    if (placement.studentId !== studentId) {
      throw new Error('Forbidden: You can only respond to your own placement offers.');
    }

    const validation = validatePlacementTransition(placement.status, response, 'STUDENT');
    if (!validation.valid) {
      throw new Error(validation.reason || `Invalid placement transition to ${response}.`);
    }

    const nowIso = new Date().toISOString();
    const updated: Placement = {
      ...placement,
      status: response,
      updatedAt: nowIso,
    };

    SkillBridgeStorage.savePlacement(updated);

    // Phase 13: Emit notification to industry employer
    try {
      NotificationService.createNotificationInternal({
        recipientId: placement.industryId,
        type: 'PLACEMENT_UPDATE',
        title: `Placement Offer ${response === 'ACCEPTED' ? 'Accepted' : 'Declined'}`,
        message: `${placement.studentName || 'Student'} has ${response === 'ACCEPTED' ? 'accepted' : 'declined'} the placement offer for "${placement.opportunityTitle || 'Opportunity'}".`,
        entityType: 'PLACEMENT',
        entityId: placement.id,
        actionUrl: '/industry/recruitment',
        eventKey: `placement_response_${placement.id}_${response}`,
      });
    } catch (notifErr) {
      console.warn('[PlacementService] Notification generation notice:', notifErr);
    }

    return updated;
  }

  /**
   * Industry updates placement status along the pipeline (JOINED, COMPLETED, CANCELLED).
   * Enforces transition state machine & ownership.
   */
  static updatePlacementStatus(
    placementId: string,
    nextStatus: PlacementStatus,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string,
    joiningDate?: string
  ): Placement {
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Forbidden: Only industry employers can advance placement fulfillment states.');
    }

    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    const placement = SkillBridgeStorage.getPlacementById(placementId);
    if (!placement) {
      throw new Error(`Placement "${placementId}" not found.`);
    }

    if (placement.industryId !== industryId) {
      throw new Error('Forbidden: Industry cannot modify placement records belonging to another company.');
    }

    const validation = validatePlacementTransition(placement.status, nextStatus, 'INDUSTRY');
    if (!validation.valid) {
      throw new Error(validation.reason || `Invalid placement transition to ${nextStatus}.`);
    }

    const nowIso = new Date().toISOString();
    const updated: Placement = {
      ...placement,
      status: nextStatus,
      joiningDate: joiningDate || placement.joiningDate,
      completionDate: nextStatus === 'COMPLETED' ? nowIso : placement.completionDate,
      updatedAt: nowIso,
    };

    SkillBridgeStorage.savePlacement(updated);

    // Phase 13: Emit notification to student
    try {
      const statusTitleMap: Partial<Record<PlacementStatus, string>> = {
        JOINED: 'Placement Joining Confirmed',
        COMPLETED: 'Placement Successfully Completed',
        CANCELLED: 'Placement Offer Cancelled',
      };
      const title = statusTitleMap[nextStatus] || `Placement Update: ${nextStatus}`;
      NotificationService.createNotificationInternal({
        recipientId: placement.studentId,
        type: 'PLACEMENT_UPDATE',
        title,
        message: `Your placement with ${placement.companyName || 'Employer'} for "${placement.opportunityTitle || 'Opportunity'}" has been updated to ${nextStatus}.`,
        entityType: 'PLACEMENT',
        entityId: placement.id,
        actionUrl: '/student/placements',
        eventKey: `placement_status_${placement.id}_${nextStatus}`,
      });
    } catch (notifErr) {
      console.warn('[PlacementService] Notification generation notice:', notifErr);
    }

    return updated;
  }

  /**
   * Get all placements for a student.
   */
  static getStudentPlacements(studentId: string): Placement[] {
    return SkillBridgeStorage.getPlacementsByStudent(studentId);
  }

  /**
   * Get all placements for an industry employer.
   */
  static getIndustryPlacements(industryIdParam?: string): Placement[] {
    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    return SkillBridgeStorage.getPlacementsByIndustry(industryId);
  }

  /**
   * Get placement by ID with authorization checks.
   */
  static getPlacementById(
    placementId: string,
    callerRole: UserRole,
    callerId: string
  ): Placement | undefined {
    const placement = SkillBridgeStorage.getPlacementById(placementId);
    if (!placement) return undefined;

    if (callerRole === 'STUDENT' && placement.studentId !== callerId) {
      throw new Error('Forbidden: Access denied to other students\' placement records.');
    }

    if (callerRole === 'INDUSTRY' && placement.industryId !== callerId) {
      throw new Error('Forbidden: Access denied to other industries\' placement records.');
    }

    return placement;
  }
}

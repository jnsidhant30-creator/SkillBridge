/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { Placement, PlacementStatus, PlacementType } from '../types/placement';
import { validatePlacementTransition } from '../lib/placementStatus';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { RecruitmentService } from './recruitmentService';
import { UserRole } from '../types/user';
import { NotificationService } from './notificationService';
import { app, auth, db } from '../lib/firebase';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';

export interface CreatePlacementParams {
  applicationId: string;
  placementType?: PlacementType;
  offerDate?: string;
  joiningDate?: string;
  packageOrStipend?: string;
  terms?: string;
  idempotencyKey?: string;
}

export class PlacementService {
  /**
   * Industry creates an OFFERED placement for a SELECTED application via Cloud Function.
   */
  static async createPlacementOffer(
    params: CreatePlacementParams,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string
  ): Promise<Placement> {
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Forbidden: Only authorized industry employers can extend placement offers.');
    }

    if (!isUnitTestFixtureMode()) {
      if (!app || !auth?.currentUser) {
        throw new Error('Authentication required: Sign in as an approved employer to extend offers.');
      }
      const fn = httpsCallable<CreatePlacementParams, { success: boolean; placement: Placement }>(
        getFunctions(app),
        'createPlacementOfferAuthoritative'
      );
      const res = await fn(params);
      if (!res.data?.success || !res.data?.placement) {
        throw new Error('Failed to create placement offer authoritatively.');
      }
      return res.data.placement;
    }

    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    const appRecord = SkillBridgeStorage.getApplicationById(params.applicationId);
    if (!appRecord) {
      throw new Error(`Application "${params.applicationId}" not found.`);
    }

    const opp = OpportunityService.getOpportunityById(appRecord.opportunityId);
    if (appRecord.industryId !== industryId && opp?.industryId !== industryId) {
      throw new Error('Forbidden: Industry cannot create placement offers for applications of another company.');
    }

    if (appRecord.status !== 'SELECTED') {
      throw new Error(
        `Invalid stage: Application must be in "SELECTED" status to create a placement offer. Current status is "${appRecord.status}".`
      );
    }

    const existing = SkillBridgeStorage.getPlacementByApplication(appRecord.id);
    if (existing) {
      throw new Error('Duplicate placement rejected: A placement record already exists for this application.');
    }

    const nowIso = new Date().toISOString();
    const mappedType: PlacementType =
      params.placementType || (appRecord.opportunityType === 'JOB' ? 'FULL_TIME' : 'INTERNSHIP');

    const newPlacement: Placement = {
      id: `plc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      applicationId: appRecord.id,
      studentId: appRecord.studentId,
      opportunityId: appRecord.opportunityId,
      industryId,
      companyName: appRecord.companyName,
      opportunityTitle: appRecord.opportunityTitle,
      studentName: appRecord.studentName,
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

    try {
      NotificationService.createNotificationInternal({
        recipientId: appRecord.studentId,
        type: 'PLACEMENT_UPDATE',
        title: 'Placement Offer Extended',
        message: `Congratulations! ${appRecord.companyName} has extended a placement offer for "${appRecord.opportunityTitle}".`,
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
   * Authoritative student offer response (ACCEPTED or DECLINED) via Cloud Function.
   */
  static async respondToOfferAsync(
    placementId: string,
    response: 'ACCEPTED' | 'DECLINED',
    studentId: string,
    callerRole: UserRole = 'STUDENT'
  ): Promise<Placement> {
    if (callerRole !== 'STUDENT') {
      throw new Error('Forbidden: Only students can accept or decline placement offers.');
    }
    if (isUnitTestFixtureMode()) {
      return this.respondToOffer(placementId, response, studentId, callerRole);
    }
    if (!app || !auth?.currentUser) {
      throw new Error('Authentication required to respond to placement offer.');
    }
    const fn = httpsCallable<
      { placementId: string; response: 'ACCEPTED' | 'DECLINED' },
      { success: boolean; placement: Placement }
    >(getFunctions(app), 'respondToPlacementOfferAuthoritative');
    const res = await fn({ placementId, response });
    if (!res.data?.success || !res.data?.placement) {
      throw new Error('Failed to respond to placement offer.');
    }
    return res.data.placement;
  }

  /**
   * Authoritative employer fulfillment status transition (JOINED, COMPLETED, CANCELLED) via Cloud Function.
   */
  static async updatePlacementStatusAsync(
    placementId: string,
    nextStatus: PlacementStatus,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string,
    joiningDate?: string
  ): Promise<Placement> {
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Forbidden: Only industry employers can advance placement fulfillment states.');
    }
    if (isUnitTestFixtureMode()) {
      return this.updatePlacementStatus(placementId, nextStatus, callerRole, industryIdParam, joiningDate);
    }
    if (!app || !auth?.currentUser) {
      throw new Error('Authentication required to update placement status.');
    }
    const fn = httpsCallable<
      { placementId: string; nextStatus: PlacementStatus; joiningDate?: string },
      { success: boolean; placement: Placement }
    >(getFunctions(app), 'updatePlacementStatusAuthoritative');
    const res = await fn({ placementId, nextStatus, ...(joiningDate ? { joiningDate } : {}) });
    if (!res.data?.success || !res.data?.placement) {
      throw new Error('Failed to update placement status.');
    }
    return res.data.placement;
  }

  static async fetchStudentPlacements(studentId: string, maxLimit = 100): Promise<Placement[]> {
    if (!studentId) return [];
    if (isUnitTestFixtureMode()) {
      return this.getStudentPlacements(studentId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load placements.');
    }
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const snap = await getDocs(
      query(collection(db, 'placements'), where('studentId', '==', studentId), limit(cap))
    );
    return snap.docs
      .map((d) => ({ ...(d.data() as Placement), id: d.id }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  static async fetchIndustryPlacements(industryIdParam?: string, maxLimit = 100): Promise<Placement[]> {
    if (isUnitTestFixtureMode()) {
      return this.getIndustryPlacements(industryIdParam);
    }
    if (!db || !auth?.currentUser) {
      throw new Error('Authentication required to load placements.');
    }
    const industryId = industryIdParam || auth.currentUser.uid;
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const snap = await getDocs(
      query(collection(db, 'placements'), where('industryId', '==', industryId), limit(cap))
    );
    return snap.docs
      .map((d) => ({ ...(d.data() as Placement), id: d.id }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  static async fetchPlacementByApplication(
    applicationId: string,
    callerRole: UserRole,
    callerId: string
  ): Promise<Placement | undefined> {
    if (!applicationId) return undefined;
    if (isUnitTestFixtureMode()) {
      const found = SkillBridgeStorage.getPlacementByApplication(applicationId);
      if (!found) return undefined;
      return this.getPlacementById(found.id, callerRole, callerId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load placement.');
    }
    let q;
    if (callerRole === 'STUDENT') {
      q = query(
        collection(db, 'placements'),
        where('applicationId', '==', applicationId),
        where('studentId', '==', callerId),
        limit(1)
      );
    } else if (callerRole === 'INDUSTRY') {
      q = query(
        collection(db, 'placements'),
        where('applicationId', '==', applicationId),
        where('industryId', '==', callerId),
        limit(1)
      );
    } else {
      q = query(collection(db, 'placements'), where('applicationId', '==', applicationId), limit(1));
    }
    const snap = await getDocs(q);
    if (snap.empty) return undefined;
    return { ...(snap.docs[0].data() as Placement), id: snap.docs[0].id };
  }

  static respondToOffer(
    placementId: string,
    response: 'ACCEPTED' | 'DECLINED',
    studentId: string,
    callerRole: UserRole = 'STUDENT'
  ): Placement {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous PlacementService.respondToOffer is disabled in runtime; use respondToOfferAsync().');
    }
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

  static updatePlacementStatus(
    placementId: string,
    nextStatus: PlacementStatus,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string,
    joiningDate?: string
  ): Placement {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous PlacementService.updatePlacementStatus is disabled in runtime; use updatePlacementStatusAsync().');
    }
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

  static getStudentPlacements(studentId: string): Placement[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous PlacementService.getStudentPlacements is disabled in runtime; use fetchStudentPlacements().');
    }
    return SkillBridgeStorage.getPlacementsByStudent(studentId);
  }

  static getIndustryPlacements(industryIdParam?: string): Placement[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous PlacementService.getIndustryPlacements is disabled in runtime; use fetchIndustryPlacements().');
    }
    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    return SkillBridgeStorage.getPlacementsByIndustry(industryId);
  }

  static getPlacementById(
    placementId: string,
    callerRole: UserRole,
    callerId: string
  ): Placement | undefined {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous PlacementService.getPlacementById is disabled in runtime.');
    }
    const placement = SkillBridgeStorage.getPlacementById(placementId);
    if (!placement) return undefined;

    if (callerRole === 'STUDENT' && placement.studentId !== callerId) {
      throw new Error("Forbidden: Access denied to other students' placement records.");
    }

    if (callerRole === 'INDUSTRY' && placement.industryId !== callerId) {
      throw new Error("Forbidden: Access denied to other industries' placement records.");
    }

    return placement;
  }
}

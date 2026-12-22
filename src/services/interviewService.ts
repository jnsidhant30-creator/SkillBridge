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
  where,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { Interview, InterviewMode, InterviewStatus } from '../types/placement';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { RecruitmentService } from './recruitmentService';
import { UserRole } from '../types/user';
import { NotificationService } from './notificationService';
import { app, auth, db } from '../lib/firebase';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';

export interface CreateInterviewParams {
  applicationId: string;
  mode: InterviewMode;
  scheduledAt?: string;
  timezone?: string;
  round?: string;
  location?: string;
  meetingUrl?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface UpdateInterviewParams {
  interviewId: string;
  mode?: InterviewMode;
  scheduledAt?: string;
  timezone?: string;
  location?: string;
  meetingUrl?: string;
  notes?: string;
  cancellationReason?: string;
  status?: InterviewStatus;
}

function normalizeInterviewDoc(id: string, data: Record<string, any>): Interview {
  return {
    ...(data as Interview),
    id: data.id || id,
    meetingUrl: data.meetingUrl || data.meetingLink || undefined,
    notes: undefined,
    createdAt:
      typeof data.createdAt === 'string'
        ? data.createdAt
        : data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
    updatedAt:
      typeof data.updatedAt === 'string'
        ? data.updatedAt
        : data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
  };
}

export class InterviewService {
  /**
   * Industry creates an interview via authoritative Cloud Function `scheduleInterviewAuthoritative`
   * in browser/emulator sessions (or unit-test fixture store offline).
   */
  static async createInterview(
    params: CreateInterviewParams,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string
  ): Promise<Interview> {
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Unauthorized: Only industry recruiters can schedule interviews.');
    }

    if (!isUnitTestFixtureMode()) {
      if (!app || !auth?.currentUser) {
        throw new Error('Authentication required: Sign in as an approved employer to schedule interviews.');
      }
      const fn = httpsCallable<
        {
          applicationId: string;
          mode: InterviewMode;
          scheduledAt: string;
          timezone?: string;
          round?: string;
          location?: string;
          meetingUrl?: string;
          notes?: string;
          idempotencyKey?: string;
        },
        { success: boolean; interviewId: string; interview?: Interview }
      >(getFunctions(app), 'scheduleInterviewAuthoritative');
      const res = await fn({
        applicationId: params.applicationId,
        mode: params.mode,
        scheduledAt: params.scheduledAt || new Date().toISOString(),
        timezone:
          params.timezone ||
          (typeof Intl !== 'undefined'
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : 'UTC'),
        ...(params.round ? { round: params.round } : {}),
        ...(params.location ? { location: params.location } : {}),
        ...(params.meetingUrl ? { meetingUrl: params.meetingUrl } : {}),
        ...(params.notes ? { notes: params.notes } : {}),
        ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
      });
      if (!res.data?.success || !res.data?.interview) {
        throw new Error('Failed to schedule interview authoritatively.');
      }
      return res.data.interview;
    }

    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    const appRecord = SkillBridgeStorage.getApplicationById(params.applicationId);
    if (!appRecord) {
      throw new Error(`Application "${params.applicationId}" not found.`);
    }

    const opp = OpportunityService.getOpportunityById(appRecord.opportunityId);
    if (appRecord.industryId !== industryId && opp?.industryId !== industryId) {
      throw new Error('Forbidden: Industry cannot schedule interviews for applications of another company.');
    }

    const existing = SkillBridgeStorage.getInterviewsByApplication(appRecord.id);
    const hasScheduled = existing.some((i) => i.status === 'SCHEDULED' || i.status === 'RESCHEDULED');
    if (hasScheduled) {
      throw new Error('Duplicate interview rejected: An active interview is already scheduled for this application.');
    }

    const nowIso = new Date().toISOString();
    const newInterview: Interview = {
      id: `int_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      applicationId: appRecord.id,
      opportunityId: appRecord.opportunityId,
      studentId: appRecord.studentId,
      industryId,
      studentName: appRecord.studentName,
      opportunityTitle: appRecord.opportunityTitle,
      companyName: appRecord.companyName,
      mode: params.mode,
      scheduledAt: params.scheduledAt || nowIso,
      timezone: params.timezone || 'UTC',
      location: params.location,
      meetingUrl: params.meetingUrl,
      notes: params.notes,
      status: 'SCHEDULED',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    SkillBridgeStorage.saveInterview(newInterview);

    try {
      NotificationService.createNotificationInternal({
        recipientId: appRecord.studentId,
        type: 'INTERVIEW_UPDATE',
        title: 'Interview Scheduled',
        message: `An interview (${params.mode}) has been scheduled for your application to "${appRecord.opportunityTitle}" at ${appRecord.companyName}.`,
        entityType: 'INTERVIEW',
        entityId: newInterview.id,
        actionUrl: '/student/applications',
        eventKey: `interview_scheduled_${newInterview.id}`,
      });
    } catch (notifErr) {
      console.warn('[InterviewService] Notification generation notice:', notifErr);
    }

    if (appRecord.status === 'SHORTLISTED' || appRecord.status === 'UNDER_REVIEW') {
      try {
        await RecruitmentService.updateApplicationStatus(
          appRecord.id,
          'INTERVIEW',
          industryId,
          `Interview scheduled (${params.mode}) for ${params.scheduledAt || nowIso}`
        );
      } catch (err) {
        console.warn('[InterviewService] Status update notice:', err);
      }
    }

    return newInterview;
  }

  /**
   * Authoritative interview reschedule, cancel, or completion via Cloud Function.
   */
  static async updateInterviewAsync(
    params: UpdateInterviewParams,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string
  ): Promise<Interview> {
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Unauthorized: Only industry recruiters can update interview details.');
    }
    if (isUnitTestFixtureMode()) {
      return this.updateInterview(params, callerRole, industryIdParam);
    }
    if (!app || !auth?.currentUser) {
      throw new Error('Authentication required to update interview.');
    }
    const fn = httpsCallable<UpdateInterviewParams, { success: boolean; interview: Interview }>(
      getFunctions(app),
      'updateInterviewAuthoritative'
    );
    const res = await fn(params);
    if (!res.data?.success || !res.data?.interview) {
      throw new Error('Failed to update interview authoritatively.');
    }
    return res.data.interview;
  }

  /**
   * Authoritative Firestore read of interviews for a student (strips recruiter notes).
   */
  static async fetchStudentInterviews(studentId: string, maxLimit = 100): Promise<Interview[]> {
    if (!studentId) return [];
    if (isUnitTestFixtureMode()) {
      return this.getStudentInterviews(studentId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load student interviews.');
    }
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const q = query(collection(db, 'interviews'), where('studentId', '==', studentId), limit(cap));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizeInterviewDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => new Date(b.scheduledAt || b.createdAt).getTime() - new Date(a.scheduledAt || a.createdAt).getTime());
  }

  /**
   * Authoritative Firestore read of interviews for an application, enforcing privacy on recruiter notes.
   */
  static async fetchApplicationInterviews(
    applicationId: string,
    callerRole: UserRole,
    callerId: string
  ): Promise<Interview[]> {
    if (!applicationId) return [];
    if (isUnitTestFixtureMode()) {
      return this.getApplicationInterviews(applicationId, callerRole, callerId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load application interviews.');
    }
    let q;
    if (callerRole === 'STUDENT') {
      q = query(
        collection(db, 'interviews'),
        where('applicationId', '==', applicationId),
        where('studentId', '==', callerId),
        limit(25)
      );
    } else if (callerRole === 'INDUSTRY') {
      q = query(
        collection(db, 'interviews'),
        where('applicationId', '==', applicationId),
        where('industryId', '==', callerId),
        limit(25)
      );
    } else {
      q = query(collection(db, 'interviews'), where('applicationId', '==', applicationId), limit(25));
    }

    const snap = await getDocs(q);
    const list = snap.docs.map((d) => normalizeInterviewDoc(d.id, d.data() as Record<string, any>));

    if (callerRole === 'INDUSTRY') {
      await Promise.all(
        list.map(async (item) => {
          try {
            const noteSnap = await getDoc(doc(db!, 'recruiterNotes', `int_${item.id}`));
            if (noteSnap.exists()) {
              item.notes = String(noteSnap.data()?.notes || '');
            }
          } catch {
            // private note optional
          }
        })
      );
    }

    return list;
  }

  /**
   * Authoritative Firestore read of interviews for an industry employer.
   */
  static async fetchIndustryInterviews(industryIdParam?: string, maxLimit = 100): Promise<Interview[]> {
    if (isUnitTestFixtureMode()) {
      return this.getIndustryInterviews(industryIdParam);
    }
    if (!db || !auth?.currentUser) {
      throw new Error('Authentication required to load employer interviews.');
    }
    const industryId = industryIdParam || auth.currentUser.uid;
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const q = query(collection(db, 'interviews'), where('industryId', '==', industryId), limit(cap));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizeInterviewDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => new Date(b.scheduledAt || b.createdAt).getTime() - new Date(a.scheduledAt || a.createdAt).getTime());
  }

  static updateInterview(
    params: UpdateInterviewParams,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string
  ): Interview {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous InterviewService.updateInterview is disabled in runtime; use updateInterviewAsync().');
    }
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Unauthorized: Only industry recruiters can update interview details.');
    }

    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    const interview = SkillBridgeStorage.getInterviewById(params.interviewId);
    if (!interview) {
      throw new Error(`Interview "${params.interviewId}" not found.`);
    }

    if (interview.industryId !== industryId) {
      throw new Error('Forbidden: Industry cannot modify interviews belonging to another employer.');
    }

    const nowIso = new Date().toISOString();
    const updated: Interview = {
      ...interview,
      mode: params.mode ?? interview.mode,
      scheduledAt: params.scheduledAt ?? interview.scheduledAt,
      timezone: params.timezone ?? interview.timezone,
      location: params.location !== undefined ? params.location : interview.location,
      meetingUrl: params.meetingUrl !== undefined ? params.meetingUrl : interview.meetingUrl,
      notes: params.notes !== undefined ? params.notes : interview.notes,
      status: params.status ?? interview.status,
      updatedAt: nowIso,
    };

    SkillBridgeStorage.saveInterview(updated);

    if (params.status && params.status !== interview.status) {
      try {
        NotificationService.createNotificationInternal({
          recipientId: interview.studentId,
          type: 'INTERVIEW_UPDATE',
          title: `Interview ${params.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}`,
          message: `Your interview for "${interview.opportunityTitle || 'Opportunity'}" has been marked as ${params.status}.`,
          entityType: 'INTERVIEW',
          entityId: interview.id,
          actionUrl: '/student/applications',
          eventKey: `interview_status_${interview.id}_${params.status}`,
        });
      } catch (notifErr) {
        console.warn('[InterviewService] Notification generation notice:', notifErr);
      }
    }

    return updated;
  }

  static getStudentInterviews(studentId: string): Interview[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous InterviewService.getStudentInterviews is disabled in runtime; use fetchStudentInterviews().');
    }
    return SkillBridgeStorage.getInterviewsByStudent(studentId).map((i) => ({
      ...i,
      notes: undefined,
    }));
  }

  static getApplicationInterviews(
    applicationId: string,
    callerRole: UserRole,
    callerId: string
  ): Interview[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous InterviewService.getApplicationInterviews is disabled in runtime; use fetchApplicationInterviews().');
    }
    const interviews = SkillBridgeStorage.getInterviewsByApplication(applicationId);
    if (callerRole === 'STUDENT') {
      return interviews
        .filter((i) => i.studentId === callerId)
        .map((i) => ({ ...i, notes: undefined }));
    }
    if (callerRole === 'INDUSTRY') {
      return interviews.filter((i) => i.industryId === callerId);
    }
    return interviews.map((i) => ({ ...i, notes: undefined }));
  }

  static getIndustryInterviews(industryIdParam?: string): Interview[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous InterviewService.getIndustryInterviews is disabled in runtime; use fetchIndustryInterviews().');
    }
    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    return SkillBridgeStorage.getInterviewsByIndustry(industryId);
  }
}

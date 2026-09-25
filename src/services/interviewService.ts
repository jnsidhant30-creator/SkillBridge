/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Interview, InterviewMode, InterviewStatus } from '../types/placement';
import { Application } from '../types/application';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { RecruitmentService } from './recruitmentService';
import { UserRole } from '../types/user';
import { NotificationService } from './notificationService';

export interface CreateInterviewParams {
  applicationId: string;
  mode: InterviewMode;
  scheduledAt?: string;
  location?: string;
  meetingUrl?: string;
  notes?: string;
}

export interface UpdateInterviewParams {
  interviewId: string;
  mode?: InterviewMode;
  scheduledAt?: string;
  location?: string;
  meetingUrl?: string;
  notes?: string;
  status?: InterviewStatus;
}

export class InterviewService {
  /**
   * Industry creates an interview for an application belonging to their own opportunity.
   * Enforces:
   * - Authentication & INDUSTRY role
   * - Application exists
   * - Opportunity belongs to Industry
   * - Prevents duplicate SCHEDULED interview for the same application
   * - Advances application status to INTERVIEW if needed
   */
  static async createInterview(
    params: CreateInterviewParams,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string
  ): Promise<Interview> {
    if (callerRole !== 'INDUSTRY') {
      throw new Error('Unauthorized: Only industry recruiters can schedule interviews.');
    }

    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    const app = SkillBridgeStorage.getApplicationById(params.applicationId);
    if (!app) {
      throw new Error(`Application "${params.applicationId}" not found.`);
    }

    // Verify ownership
    const opp = OpportunityService.getOpportunityById(app.opportunityId);
    if (app.industryId !== industryId && opp?.industryId !== industryId) {
      throw new Error('Forbidden: Industry cannot schedule interviews for applications of another company.');
    }

    // Duplicate protection: prevent multiple SCHEDULED interviews for same application
    const existing = SkillBridgeStorage.getInterviewsByApplication(app.id);
    const hasScheduled = existing.some((i) => i.status === 'SCHEDULED');
    if (hasScheduled) {
      throw new Error('Duplicate interview rejected: An active interview is already scheduled for this application.');
    }

    const nowIso = new Date().toISOString();
    const newInterview: Interview = {
      id: `int_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      applicationId: app.id,
      opportunityId: app.opportunityId,
      studentId: app.studentId,
      industryId: industryId,
      studentName: app.studentName,
      opportunityTitle: app.opportunityTitle,
      companyName: app.companyName,
      mode: params.mode,
      scheduledAt: params.scheduledAt || nowIso,
      location: params.location,
      meetingUrl: params.meetingUrl,
      notes: params.notes,
      status: 'SCHEDULED',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    SkillBridgeStorage.saveInterview(newInterview);

    // Phase 13: Emit interview scheduled notification to student
    try {
      NotificationService.createNotificationInternal({
        recipientId: app.studentId,
        type: 'INTERVIEW_UPDATE',
        title: 'Interview Scheduled',
        message: `An interview (${params.mode}) has been scheduled for your application to "${app.opportunityTitle}" at ${app.companyName}.`,
        entityType: 'INTERVIEW',
        entityId: newInterview.id,
        actionUrl: '/student/applications',
        eventKey: `interview_scheduled_${newInterview.id}`,
      });
    } catch (notifErr) {
      console.warn('[InterviewService] Notification generation notice:', notifErr);
    }

    // If application is in SHORTLISTED or UNDER_REVIEW, advance it to INTERVIEW status
    if (app.status === 'SHORTLISTED' || app.status === 'UNDER_REVIEW') {
      try {
        await RecruitmentService.updateApplicationStatus(
          app.id,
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
   * Industry updates interview status (e.g. mark COMPLETED or CANCELLED) or details.
   */
  static updateInterview(
    params: UpdateInterviewParams,
    callerRole: UserRole = 'INDUSTRY',
    industryIdParam?: string
  ): Interview {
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
      location: params.location !== undefined ? params.location : interview.location,
      meetingUrl: params.meetingUrl !== undefined ? params.meetingUrl : interview.meetingUrl,
      notes: params.notes !== undefined ? params.notes : interview.notes,
      status: params.status ?? interview.status,
      updatedAt: nowIso,
    };

    SkillBridgeStorage.saveInterview(updated);

    // Phase 13: Emit interview update notification if status changed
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

  /**
   * Get interviews for a student.
   * Sanitizes private recruiter notes to ensure student privacy boundaries.
   */
  static getStudentInterviews(studentId: string): Interview[] {
    const interviews = SkillBridgeStorage.getInterviewsByStudent(studentId);
    return interviews.map((i) => ({
      ...i,
      notes: undefined, // Hide private industry recruiter internal notes
    }));
  }

  /**
   * Get interviews for an application.
   * Enforces role-based privacy on recruiter internal notes.
   */
  static getApplicationInterviews(
    applicationId: string,
    callerRole: UserRole,
    callerId: string
  ): Interview[] {
    const interviews = SkillBridgeStorage.getInterviewsByApplication(applicationId);
    if (callerRole === 'STUDENT') {
      return interviews
        .filter((i) => i.studentId === callerId)
        .map((i) => ({ ...i, notes: undefined }));
    }
    if (callerRole === 'INDUSTRY') {
      return interviews.filter((i) => i.industryId === callerId);
    }
    // Institution gets basic details, stripped of private notes
    return interviews.map((i) => ({ ...i, notes: undefined }));
  }

  /**
   * Get interviews for an industry employer.
   */
  static getIndustryInterviews(industryIdParam?: string): Interview[] {
    const industryId = RecruitmentService.resolveCurrentIndustryId(industryIdParam);
    return SkillBridgeStorage.getInterviewsByIndustry(industryId);
  }
}

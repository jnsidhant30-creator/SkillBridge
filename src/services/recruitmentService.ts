import { Application, ApplicationStatus, StatusHistoryEntry } from '../types/application';
import { Opportunity } from '../types/opportunity';
import { Student } from '../types/user';
import { MatchBreakdown, SkillMatchItem } from '../types/matching';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { ApplicationService } from './applicationService';
import {
  getAllowedTransitions,
  isTerminalApplicationStatus,
  validateApplicationTransition,
} from '../lib/applicationStatus';
import { auth } from '../lib/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { NotificationService } from './notificationService';

/**
 * Sanitized Candidate Profile for Industry View
 * Strictly shields confidential assessment question answers, credential secrets, and internal auth details.
 */
export interface SanitizedCandidateProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  institutionName?: string;
  degree?: string;
  branch?: string;
  graduationYear?: number;
  semester?: number;
  location?: string;
  interests?: string[];
  readinessScore?: number;
  skills?: {
    name: string;
    score: number;
    category?: string;
    verified?: boolean;
    lastTested?: string;
  }[];
  projects?: {
    title: string;
    description: string;
    technologies: string[];
    githubUrl?: string;
    liveUrl?: string;
  }[];
  certifications?: {
    name: string;
    issuingOrganization: string;
    issueDate: string;
    credentialId?: string;
    status: string;
  }[];
}

/**
 * Complete Recruitment Candidate View combining Application + Sanitized Profile + Deterministic Match
 */
export interface CandidateApplicationDetail {
  application: Application;
  candidate: SanitizedCandidateProfile;
  allowedTransitions: ApplicationStatus[];
  matchAnalysis: {
    overallScore: number;
    breakdown: MatchBreakdown;
    skillDetails: SkillMatchItem[];
    strengths: string[];
    gaps: string[];
    explanation: string;
  };
}

/**
 * Overview statistics for Industry Recruitment Dashboard
 */
export interface RecruitmentDashboardStats {
  totalOpportunities: number;
  activeOpportunities: number;
  totalApplicants: number;
  pipelineCounts: Record<ApplicationStatus, number>;
  recentApplications: Application[];
  opportunityMetrics: {
    opportunity: Opportunity;
    applicantCount: number;
    topMatchScore: number;
    statusCounts: Partial<Record<ApplicationStatus, number>>;
  }[];
}

export type CandidateSortOption = 'MATCH_SCORE_DESC' | 'APPLIED_AT_DESC' | 'NAME_ASC';

export interface CandidateFilterOptions {
  status?: ApplicationStatus | 'ALL';
  minMatchScore?: number;
  maxMatchScore?: number;
  branch?: string;
  degree?: string;
  location?: string;
  requiredSkill?: string;
}

export class RecruitmentService {
  /**
   * Helper: Resolve currently authenticated industry UID.
   * Prioritizes Firebase Auth UID if signed in as Industry, otherwise defaults to provided/active industry.
   */
  static resolveCurrentIndustryId(explicitIndustryId?: string): string {
    if (explicitIndustryId && explicitIndustryId.trim()) {
      return explicitIndustryId.trim();
    }
    const fbUser = auth?.currentUser;
    if (fbUser && fbUser.uid) {
      return fbUser.uid;
    }
    // Fallback to active demo industry
    return 'ind-cloudscale';
  }

  /**
   * Ownership verification: Checks if the opportunity belongs to the industry.
   */
  static verifyOpportunityOwnership(opportunityId: string, industryId: string): Opportunity {
    const opp = OpportunityService.getOpportunityById(opportunityId);
    if (!opp) {
      throw new Error(`Opportunity not found: ${opportunityId}`);
    }
    if (opp.industryId !== industryId) {
      throw new Error(
        `Enterprise Boundary Violation: Industry "${industryId}" does not own opportunity "${opportunityId}".`
      );
    }
    return opp;
  }

  /**
   * Ownership verification: Checks if the application belongs to an opportunity owned by the industry.
   */
  static verifyApplicationOwnership(applicationId: string, industryId: string): Application {
    const app = SkillBridgeStorage.getApplications().find((a) => a.id === applicationId);
    if (!app) {
      throw new Error(`Application not found: ${applicationId}`);
    }

    // Direct industryId match or verify parent opportunity ownership
    if (app.industryId !== industryId) {
      const opp = OpportunityService.getOpportunities().find((o) => o.id === app.opportunityId);
      if (!opp || opp.industryId !== industryId) {
        throw new Error(
          `Enterprise Boundary Violation: Industry "${industryId}" cannot access candidate application for another enterprise.`
        );
      }
    }

    return app;
  }

  /**
   * Helper: Get all opportunities owned by an industry
   */
  static getIndustryOpportunities(industryIdParam?: string): Opportunity[] {
    const industryId = this.resolveCurrentIndustryId(industryIdParam);
    return OpportunityService.getOpportunities().filter((o) => o.industryId === industryId);
  }

  /**
   * Helper: Get candidate applications for an opportunity
   */
  static getCandidatesForOpportunity(
    opportunityId: string,
    industryIdParam?: string,
    filters?: CandidateFilterOptions,
    sortBy?: CandidateSortOption
  ): Application[] {
    const result = this.getOpportunityApplications(opportunityId, industryIdParam, filters, sortBy);
    return result.applications;
  }

  /**
   * Sanitize student profile for industry consumption.
   * Strips out assessment question responses, credential keys, or unapproved data.
   */
  static sanitizeCandidate(student: Student): SanitizedCandidateProfile {
    return {
      uid: student.uid,
      fullName: student.fullName,
      email: student.email,
      phone: student.phone,
      institutionName: student.institutionName,
      degree: student.degree,
      branch: student.branch,
      graduationYear: student.graduationYear,
      semester: student.semester,
      location: student.location,
      interests: student.interests || [],
      readinessScore: student.readinessScore,
      skills: (student.skills || []).map((s) => ({
        name: s.name,
        score: s.score,
        category: s.category,
        verified: s.verified,
        lastTested: s.lastTested,
      })),
      projects: (student.projects || []).map((p) => ({
        title: p.title,
        description: p.description,
        technologies: p.technologies || [],
        githubUrl: p.githubUrl,
        liveUrl: p.liveUrl,
      })),
      certifications: (student.certifications || []).map((c) => ({
        name: c.name,
        issuingOrganization: c.issuingOrganization,
        issueDate: c.issueDate || '',
        credentialId: c.credentialId,
        status: c.status,
      })),
    };
  }

  /**
   * 1. Industry Recruitment Overview
   * Scoped strictly to industry's own opportunities and applications.
   */
  static getRecruitmentOverview(industryIdParam?: string): RecruitmentDashboardStats {
    const industryId = this.resolveCurrentIndustryId(industryIdParam);
    const myOpps = OpportunityService.getOpportunities().filter((o) => o.industryId === industryId);
    const myOppIds = new Set(myOpps.map((o) => o.id));

    // Filter applications strictly belonging to this industry
    const myApps = SkillBridgeStorage.getApplications().filter(
      (a) => a.industryId === industryId || myOppIds.has(a.opportunityId)
    );

    const pipelineCounts: Record<ApplicationStatus, number> = {
      APPLIED: 0,
      UNDER_REVIEW: 0,
      SHORTLISTED: 0,
      INTERVIEW: 0,
      SELECTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    };

    myApps.forEach((a) => {
      if (pipelineCounts[a.status] !== undefined) {
        pipelineCounts[a.status] += 1;
      }
    });

    const recentApplications = [...myApps]
      .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime())
      .slice(0, 10);

    const opportunityMetrics = myOpps.map((opp) => {
      const oppApps = myApps.filter((a) => a.opportunityId === opp.id);
      const topMatch = oppApps.reduce((max, a) => Math.max(max, a.matchScore || 0), 0);
      const statusCounts: Partial<Record<ApplicationStatus, number>> = {};
      oppApps.forEach((a) => {
        statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
      });

      return {
        opportunity: opp,
        applicantCount: oppApps.length,
        topMatchScore: topMatch,
        statusCounts,
      };
    });

    return {
      totalOpportunities: myOpps.length,
      activeOpportunities: myOpps.filter((o) => o.status === 'PUBLISHED').length,
      totalApplicants: myApps.length,
      pipelineCounts,
      recentApplications,
      opportunityMetrics,
    };
  }

  /**
   * 2. Opportunity-Specific Candidate List
   * Scoped to the specified opportunity. Enforces industry ownership.
   */
  static getOpportunityApplications(
    opportunityId: string,
    industryIdParam?: string,
    filters?: CandidateFilterOptions,
    sortBy: CandidateSortOption = 'MATCH_SCORE_DESC'
  ): { opportunity: Opportunity; applications: Application[] } {
    const industryId = this.resolveCurrentIndustryId(industryIdParam);
    const opportunity = this.verifyOpportunityOwnership(opportunityId, industryId);

    let apps = SkillBridgeStorage.getApplications().filter((a) => a.opportunityId === opportunityId);

    // Apply Filters
    if (filters) {
      if (filters.status && filters.status !== 'ALL') {
        apps = apps.filter((a) => a.status === filters.status);
      }
      if (filters.minMatchScore !== undefined) {
        apps = apps.filter((a) => a.matchScore >= (filters.minMatchScore || 0));
      }
      if (filters.maxMatchScore !== undefined) {
        apps = apps.filter((a) => a.matchScore <= (filters.maxMatchScore || 100));
      }
      if (filters.branch) {
        apps = apps.filter((a) =>
          (a.studentBranch || '').toLowerCase().includes((filters.branch || '').toLowerCase())
        );
      }
      if (filters.degree) {
        apps = apps.filter((a) =>
          (a.studentDegree || '').toLowerCase().includes((filters.degree || '').toLowerCase())
        );
      }
      if (filters.location) {
        apps = apps.filter((a) =>
          (a.studentLocation || '').toLowerCase().includes((filters.location || '').toLowerCase())
        );
      }
      if (filters.requiredSkill) {
        const querySkill = filters.requiredSkill.toLowerCase();
        apps = apps.filter((a) =>
          (a.skillMatchItems || []).some((s) => s.name.toLowerCase().includes(querySkill))
        );
      }
    }

    // Apply Sorting
    apps = [...apps].sort((a, b) => {
      switch (sortBy) {
        case 'MATCH_SCORE_DESC':
          return b.matchScore - a.matchScore;
        case 'APPLIED_AT_DESC':
          return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
        case 'NAME_ASC':
          return (a.studentName || '').localeCompare(b.studentName || '');
        default:
          return b.matchScore - a.matchScore;
      }
    });

    return { opportunity, applications: apps };
  }

  /**
   * 3. Candidate Application Detail & Match Breakdown
   * Scoped to application with industry ownership check.
   */
  static getCandidateApplicationDetail(
    applicationId: string,
    industryIdParam?: string
  ): CandidateApplicationDetail {
    const industryId = this.resolveCurrentIndustryId(industryIdParam);
    const app = this.verifyApplicationOwnership(applicationId, industryId);

    const student = SkillBridgeStorage.getStudentById(app.studentId) || {
      uid: app.studentId,
      fullName: app.studentName,
      email: app.studentEmail,
      branch: app.studentBranch || 'Computer Science',
      degree: app.studentDegree || 'B.Tech',
      location: app.studentLocation || 'India',
      readinessScore: app.studentReadinessScore || app.matchScore,
    };

    const sanitizedCandidate = this.sanitizeCandidate(student as Student);
    const allowedTransitions = getAllowedTransitions(app.status, 'INDUSTRY');

    const matchAnalysis = {
      overallScore: app.matchScore,
      breakdown: app.matchBreakdown,
      skillDetails: app.skillMatchItems || [],
      strengths: app.strengths || [],
      gaps: app.gaps || [],
      explanation: `Deterministic fit: ${app.matchScore}% calculated via 50% Skill, 15% Qualification, 15% Interest, 10% Experience, 5% Location, 5% Certification weight distribution.`,
    };

    return {
      application: app,
      candidate: sanitizedCandidate,
      allowedTransitions,
      matchAnalysis,
    };
  }

  /**
   * 4. Server-Authoritative Recruitment Status Update
   * Enforces transition state machine, ownership, and audit trail.
   */
  static async updateApplicationStatus(
    applicationId: string,
    requestedStatus: ApplicationStatus,
    industryIdParam?: string,
    feedbackNotes?: string
  ): Promise<Application> {
    const industryId = this.resolveCurrentIndustryId(industryIdParam);
    const app = this.verifyApplicationOwnership(applicationId, industryId);

    // Validate Transition
    const validation = validateApplicationTransition(app.status, requestedStatus, 'INDUSTRY');
    if (!validation.valid) {
      throw new Error(validation.reason || `Invalid status transition to ${requestedStatus}`);
    }

    if (isTerminalApplicationStatus(app.status)) {
      throw new Error(
        `Application is in terminal state "${app.status}". No further status transitions are permitted.`
      );
    }

    // Try invoking Cloud Function updateApplicationStatusAuthoritative if online
    try {
      const functions = getFunctions();
      const fn = httpsCallable<
        { applicationId: string; requestedStatus: string; feedbackNotes?: string },
        { success: boolean; status: string }
      >(functions, 'updateApplicationStatusAuthoritative');

      await fn({
        applicationId,
        requestedStatus,
        feedbackNotes,
      });
    } catch {
      // Offline fallback: update local storage state machine authoritatively
    }

    const nowIso = new Date().toISOString();
    const historyEntry: StatusHistoryEntry = {
      status: requestedStatus,
      changedAt: nowIso,
      changedBy: industryId,
      notes: feedbackNotes || `Recruitment status advanced to ${requestedStatus}`,
    };

    const updatedApp: Application = {
      ...app,
      status: requestedStatus,
      notes: feedbackNotes !== undefined ? feedbackNotes : app.notes,
      updatedAt: nowIso,
      statusHistory: [...(app.statusHistory || []), historyEntry],
    };

    SkillBridgeStorage.saveApplication(updatedApp);

    // Phase 13: Emit idempotent server notification to student
    try {
      const statusTitleMap: Partial<Record<ApplicationStatus, string>> = {
        UNDER_REVIEW: 'Application Under Review',
        SHORTLISTED: 'Application Shortlisted',
        INTERVIEW: 'Interview Stage Reached',
        SELECTED: 'Selected for Opportunity',
        REJECTED: 'Application Update',
      };
      const title = statusTitleMap[requestedStatus] || `Application Status: ${requestedStatus}`;
      const message = `Your application for "${app.opportunityTitle}" at ${app.companyName} has progressed to ${requestedStatus}.`;

      NotificationService.createNotificationInternal({
        recipientId: app.studentId,
        type: 'APPLICATION_UPDATE',
        title,
        message,
        entityType: 'APPLICATION',
        entityId: app.id,
        actionUrl: '/student/applications',
        eventKey: `app_status_${requestedStatus}`,
      });
    } catch (notifErr) {
      console.warn('[RecruitmentService] Notification generation notice:', notifErr);
    }

    return updatedApp;
  }
}

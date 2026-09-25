import { Application, ApplicationStatus } from '../types/application';
import { Opportunity } from '../types/opportunity';
import { Student } from '../types/user';
import { calculateMatchScore } from '../lib/matchingEngine';
import { OpportunityService } from './opportunityService';
import { SkillBridgeStorage } from './storageService';
import { auth } from '../lib/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';

export const ApplicationService = {
  getApplications(filters?: {
    opportunityId?: string;
    studentId?: string;
    industryId?: string;
    status?: ApplicationStatus;
  }): Application[] {
    let list = SkillBridgeStorage.getApplications();

    if (filters) {
      if (filters.opportunityId) {
        list = list.filter((a) => a.opportunityId === filters.opportunityId);
      }
      if (filters.studentId) {
        list = list.filter((a) => a.studentId === filters.studentId);
      }
      if (filters.industryId) {
        list = list.filter((a) => a.industryId === filters.industryId);
      }
      if (filters.status) {
        list = list.filter((a) => a.status === filters.status);
      }
    }

    return list;
  },

  /**
   * Helper: Check if student has already applied to an opportunity
   */
  hasStudentApplied(studentId: string, opportunityId: string): boolean {
    return SkillBridgeStorage.getApplications().some(
      (a) => a.studentId === studentId && a.opportunityId === opportunityId
    );
  },

  /**
   * Helper: Get existing application for student and opportunity if present
   */
  getStudentApplication(studentId: string, opportunityId: string): Application | undefined {
    return SkillBridgeStorage.getApplications().find(
      (a) => a.studentId === studentId && a.opportunityId === opportunityId
    );
  },

  /**
   * Get applications for the current student
   */
  getMyApplications(studentId?: string): Application[] {
    const activeStudentId = studentId || auth?.currentUser?.uid || SkillBridgeStorage.getCurrentStudent()?.uid;
    if (!activeStudentId) return [];
    return this.getApplications({ studentId: activeStudentId });
  },

  /**
   * Get application by ID with student ownership enforcement
   */
  getApplicationById(applicationId: string, studentId?: string): Application | undefined {
    const app = SkillBridgeStorage.getApplications().find((a) => a.id === applicationId);
    if (!app) return undefined;

    // Student ownership security enforcement: Student may only access their own application
    if (studentId && app.studentId !== studentId) {
      throw new Error('Access denied: You may only view your own applications.');
    }

    return app;
  },

  /**
   * Authoritative submission workflow for student applications (Phase 5 Canonical):
   * 1. Rejects unauthenticated callers / non-students
   * 2. Rejects unpublished, draft, closed, or archived opportunities
   * 3. Rejects expired opportunities (deadline check)
   * 4. Prevents duplicate applications with deterministic key
   * 5. Enforces INITIAL status strictly as 'APPLIED' (client CANNOT supply custom status)
   * 6. Invokes authoritative Cloud Function createApplicationAuthoritative when authenticated
   */
  async createApplication(
    student: Student,
    opportunity: Opportunity,
    options?: { coverLetter?: string; resumeUrl?: string }
  ): Promise<Application> {
    if (!student || !student.uid) {
      throw new Error('Authentication required: Unauthenticated users cannot apply.');
    }

    // 0. Client-supplied status verification: status other than APPLIED is strictly rejected
    if ((options as any)?.status && (options as any).status !== 'APPLIED') {
      throw new Error('Client-supplied status other than APPLIED is rejected.');
    }

    // 1. Role verification: Only students can apply
    const activeRole = SkillBridgeStorage.getActiveRole();
    if (activeRole === 'INDUSTRY' || activeRole === 'INSTITUTION') {
      throw new Error('Permission denied: Only students can apply for opportunities.');
    }

    // 2. Publication status verification (Reject DRAFT, CLOSED, ARCHIVED)
    if (opportunity.status !== 'PUBLISHED') {
      throw new Error(
        `Cannot apply to an opportunity with status "${opportunity.status}". Opportunity must be PUBLISHED.`
      );
    }

    // 3. Deadline verification
    const deadlineStr = opportunity.applicationDeadline || (opportunity as any).deadline;
    if (deadlineStr) {
      const deadlineTime = deadlineStr.length === 10
        ? new Date(`${deadlineStr}T23:59:59.999Z`).getTime()
        : new Date(deadlineStr).getTime();
      if (!isNaN(deadlineTime) && deadlineTime < Date.now()) {
        throw new Error('The application deadline for this opportunity has passed.');
      }
    }

    // 4. Duplicate check with deterministic ID
    const deterministicAppId = `${student.uid}_${opportunity.id}`;
    const existing = SkillBridgeStorage.getApplications().find(
      (a) => a.id === deterministicAppId || (a.studentId === student.uid && a.opportunityId === opportunity.id)
    );
    if (existing) {
      throw new Error('You have already applied to this opportunity.');
    }

    // 5. Try authoritative Cloud Function if user is logged into Firebase
    let cloudAppId: string | undefined;
    if (auth?.currentUser) {
      try {
        const functions = getFunctions();
        const callable = httpsCallable<
          { opportunityId: string; coverLetter?: string; resumeUrl?: string },
          { success: boolean; applicationId: string }
        >(functions, 'createApplicationAuthoritative');
        const result = await callable({
          opportunityId: opportunity.id,
          coverLetter: options?.coverLetter,
          resumeUrl: options?.resumeUrl,
        });
        if (result?.data?.applicationId) {
          cloudAppId = result.data.applicationId;
        }
      } catch (err: any) {
        console.warn('[ApplicationService] Cloud Function invocation notice:', err.message);
        if (err?.code === 'already-exists' || (err?.message && err.message.includes('already applied'))) {
          throw new Error('You have already applied to this opportunity.');
        }
        if (err?.code === 'failed-precondition' && err?.message?.includes('deadline')) {
          throw new Error('The application deadline for this opportunity has passed.');
        }
        if (err?.code === 'failed-precondition' || (err?.message && err.message.includes('PUBLISHED'))) {
          throw new Error('This opportunity is no longer published or accepting applications.');
        }
        if (err?.code === 'permission-denied') {
          throw new Error('Permission denied: Only students can apply for opportunities.');
        }
      }
    }

    // 6. Evaluate deterministic match score authoritatively (50/15/15/10/5/5 weights)
    const match = calculateMatchScore(student, opportunity);

    // 7. Construct canonical application record with strictly LOCKED status: 'APPLIED'
    const newApp: Application = {
      id: cloudAppId || deterministicAppId,
      studentId: student.uid,
      studentName: student.fullName,
      studentEmail: student.email,
      studentBranch: student.branch,
      studentDegree: student.degree,
      studentLocation: student.location,
      studentReadinessScore: student.readinessScore,
      opportunityId: opportunity.id,
      opportunityTitle: opportunity.title,
      opportunityType: opportunity.type,
      industryId: opportunity.industryId,
      companyName: opportunity.companyName,
      matchScore: match.overallScore,
      matchBreakdown: match.breakdown,
      skillMatchItems: match.skillBreakdown,
      strengths: match.strengths,
      gaps: match.gaps,
      status: 'APPLIED', // Locked initial status: client cannot set SELECTED, REJECTED, etc.
      appliedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      coverLetter: options?.coverLetter?.trim() || undefined,
      resumeUrl: options?.resumeUrl?.trim() || student.resumeUrl || undefined,
      statusHistory: [
        {
          status: 'APPLIED',
          changedAt: new Date().toISOString(),
          changedBy: student.uid,
          notes: 'Application submitted',
        },
      ],
    };

    SkillBridgeStorage.saveApplication(newApp);

    // Increment applied count on opportunity
    const opp = OpportunityService.getOpportunityById(opportunity.id);
    if (opp) {
      OpportunityService.updateOpportunity({
        ...opp,
        appliedCount: (opp.appliedCount || 0) + 1,
      });
    }

    return newApp;
  },

  /**
   * Alias for backward compatibility with existing code
   */
  async applyForOpportunityAuthoritative(
    student: Student,
    opportunity: Opportunity,
    options?: { coverLetter?: string; resumeUrl?: string }
  ): Promise<Application> {
    return this.createApplication(student, opportunity, options);
  },

  /**
   * Server-Authoritative Application Withdrawal (Phase 5 Limited Scope)
   * Allows students to withdraw their own application strictly when in 'APPLIED' status (APPLIED -> WITHDRAWN).
   */
  async withdrawApplication(applicationId: string, studentUid?: string): Promise<Application> {
    const apps = SkillBridgeStorage.getApplications();
    const app = apps.find((a) => a.id === applicationId);
    if (!app) {
      throw new Error('Application not found.');
    }

    const callerUid = studentUid || auth?.currentUser?.uid || SkillBridgeStorage.getCurrentStudent()?.uid;
    if (callerUid && app.studentId !== callerUid) {
      throw new Error('Permission denied: You can only withdraw your own applications.');
    }

    // State machine check: Only APPLIED -> WITHDRAWN is allowed
    if (app.status !== 'APPLIED') {
      throw new Error(
        `Only applications with status "APPLIED" can be withdrawn. Current status is "${app.status}".`
      );
    }

    // Call Cloud Function when authenticated
    if (auth?.currentUser) {
      try {
        const functions = getFunctions();
        const callable = httpsCallable<{ applicationId: string }, { success: boolean }>(
          functions,
          'withdrawApplicationAuthoritative'
        );
        await callable({ applicationId });
      } catch (err: any) {
        console.warn('[ApplicationService] Cloud Function withdraw notice:', err.message);
        if (err?.code === 'permission-denied') {
          throw new Error('Permission denied: You can only withdraw your own applications.');
        }
        if (err?.code === 'failed-precondition') {
          throw new Error(err.message || 'Only applications in APPLIED status can be withdrawn.');
        }
      }
    }

    const updatedApp: Application = {
      ...app,
      status: 'WITHDRAWN',
      updatedAt: new Date().toISOString(),
      statusHistory: [
        ...(app.statusHistory || []),
        {
          status: 'WITHDRAWN',
          changedAt: new Date().toISOString(),
          changedBy: callerUid || app.studentId,
          notes: 'Application withdrawn by student',
        },
      ],
    };

    SkillBridgeStorage.saveApplication(updatedApp);
    return updatedApp;
  },

  submitApplication(student: Student, opportunity: Opportunity): Application {
    if (opportunity.status !== 'PUBLISHED') {
      throw new Error(
        `Cannot apply to an opportunity with status "${opportunity.status}". Opportunity must be PUBLISHED.`
      );
    }

    const deterministicAppId = `${student.uid}_${opportunity.id}`;
    const existing = SkillBridgeStorage.getApplications().find(
      (a) => a.id === deterministicAppId || (a.studentId === student.uid && a.opportunityId === opportunity.id)
    );
    if (existing) {
      return existing;
    }

    // Run frozen deterministic matching engine on application submission
    const match = calculateMatchScore(student, opportunity);

    const newApp: Application = {
      id: deterministicAppId,
      studentId: student.uid,
      studentName: student.fullName,
      studentEmail: student.email,
      studentBranch: student.branch,
      studentDegree: student.degree,
      studentLocation: student.location,
      studentReadinessScore: student.readinessScore,
      opportunityId: opportunity.id,
      opportunityTitle: opportunity.title,
      opportunityType: opportunity.type,
      industryId: opportunity.industryId,
      companyName: opportunity.companyName,
      matchScore: match.overallScore,
      matchBreakdown: match.breakdown,
      skillMatchItems: match.skillBreakdown,
      strengths: match.strengths,
      gaps: match.gaps,
      status: 'APPLIED',
      appliedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      statusHistory: [
        {
          status: 'APPLIED',
          changedAt: new Date().toISOString(),
          changedBy: student.uid,
          notes: 'Application submitted',
        },
      ],
    };

    SkillBridgeStorage.saveApplication(newApp);

    const opp = OpportunityService.getOpportunityById(opportunity.id);
    if (opp) {
      OpportunityService.updateOpportunity({
        ...opp,
        appliedCount: (opp.appliedCount || 0) + 1,
      });
    }

    return newApp;
  },

  updateStatus(
    applicationId: string,
    status: ApplicationStatus,
    notes?: string,
    callerRole?: string
  ): Application {
    const apps = SkillBridgeStorage.getApplications();
    const app = apps.find((a) => a.id === applicationId);
    if (!app) throw new Error('Application not found');

    const role = callerRole || SkillBridgeStorage.getActiveRole();
    if (role === 'STUDENT' && status !== 'WITHDRAWN') {
      throw new Error(`Permission denied: Students cannot change application status to ${status}.`);
    }

    const updated: Application = {
      ...app,
      status,
      notes: notes !== undefined ? notes : app.notes,
      updatedAt: new Date().toISOString(),
      statusHistory: [
        ...(app.statusHistory || []),
        {
          status,
          changedAt: new Date().toISOString(),
          changedBy: role || 'SYSTEM',
          notes: notes || `Status updated to ${status}`,
        },
      ],
    };

    SkillBridgeStorage.saveApplication(updated);
    return updated;
  },

  /**
   * Update application with immutability enforcement
   * studentId, opportunityId, and industryId CANNOT be modified.
   */
  updateApplication(
    applicationId: string,
    updates: Partial<Application>,
    callerRole?: string
  ): Application {
    const apps = SkillBridgeStorage.getApplications();
    const app = apps.find((a) => a.id === applicationId);
    if (!app) throw new Error('Application not found');

    // Immutable fields enforcement
    if (updates.studentId !== undefined && updates.studentId !== app.studentId) {
      throw new Error('Immutable field error: studentId cannot be modified.');
    }
    if (updates.opportunityId !== undefined && updates.opportunityId !== app.opportunityId) {
      throw new Error('Immutable field error: opportunityId cannot be modified.');
    }
    if (updates.industryId !== undefined && updates.industryId !== app.industryId) {
      throw new Error('Immutable field error: industryId cannot be modified.');
    }

    const role = callerRole || SkillBridgeStorage.getActiveRole();
    if (role === 'STUDENT' && updates.status && updates.status !== 'WITHDRAWN' && updates.status !== app.status) {
      throw new Error(`Permission denied: Students cannot change status to ${updates.status}.`);
    }

    const updated: Application = {
      ...app,
      ...updates,
      studentId: app.studentId, // strictly enforce immutability
      opportunityId: app.opportunityId,
      industryId: app.industryId,
      updatedAt: new Date().toISOString(),
    };

    SkillBridgeStorage.saveApplication(updated);
    return updated;
  },

  /**
   * Industry partner access to applications with company ownership enforcement
   */
  getIndustryApplications(industryId: string, targetOpportunityId?: string): Application[] {
    const opps = OpportunityService.getOpportunities().filter((o) => o.industryId === industryId);
    const validOppIds = new Set(opps.map((o) => o.id));

    if (targetOpportunityId && !validOppIds.has(targetOpportunityId)) {
      throw new Error('Permission denied: Industry partners cannot view applications for another company’s opportunity.');
    }

    return this.getApplications({ industryId, opportunityId: targetOpportunityId });
  },

  /**
   * Deterministically rank all applicants for an opportunity by match score descending.
   */
  getRankedCandidates(opportunityId: string): Application[] {
    const apps = this.getApplications({ opportunityId });
    return [...apps].sort((a, b) => b.matchScore - a.matchScore);
  },
};

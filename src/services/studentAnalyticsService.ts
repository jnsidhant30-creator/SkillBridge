import { calculateSkillGaps } from '../lib/skillGapEngine';
import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import { Student, UserRole } from '../types/user';
import { Application, ApplicationStatus } from '../types/application';
import { OpportunityType } from '../types/opportunity';
import {
  ReportMetadata,
  StudentAnalyticsPayload,
  StudentApplicationFunnel,
  StudentLearningAnalytics,
  StudentPlacementSummary,
  StudentSkillCategoryBreakdown,
} from '../types/analytics';

export class StudentAnalyticsService {
  /**
   * Enforces self-scoped access: a student can only access their own analytics.
   */
  static verifyStudentAccess(targetStudentId: string, currentUserId?: string, userRole?: UserRole): void {
    if (userRole && userRole !== 'STUDENT' && userRole !== 'INSTITUTION') {
      throw new Error(`Unauthorized: Role "${userRole}" cannot access student personal analytics.`);
    }
    if (userRole === 'STUDENT' && currentUserId && currentUserId !== targetStudentId) {
      throw new Error(`Privacy Violation: Student "${currentUserId}" cannot access private analytics of student "${targetStudentId}".`);
    }
  }

  /**
   * Computes comprehensive descriptive analytics for a single student.
   */
  static getStudentAnalytics(studentIdParam?: string, currentUserId?: string, userRole: UserRole = 'STUDENT'): StudentAnalyticsPayload {
    const activeStudent = SkillBridgeStorage.getCurrentStudent();
    const studentId = studentIdParam || currentUserId || activeStudent?.uid || 's1';

    this.verifyStudentAccess(studentId, currentUserId, userRole);

    const student = SkillBridgeStorage.getStudentById(studentId) || activeStudent;
    if (!student) {
      throw new Error(`Student record not found for ID: ${studentId}`);
    }

    const allSkills = student.skills || [];
    const totalSkills = allSkills.length;
    const verifiedSkills = allSkills.filter((s) => s.verified).length;
    const averageSkillScore =
      totalSkills > 0
        ? Math.round(allSkills.reduce((acc, s) => acc + (s.score || 0), 0) / totalSkills)
        : 0;

    // Assessments
    const allResults = SkillBridgeStorage.getAssessmentResults().filter((r) => r.studentId === studentId);
    const assessmentsCompleted = allResults.length;
    const averageAssessmentScore =
      assessmentsCompleted > 0
        ? Math.round(allResults.reduce((acc, r) => acc + (r.overallScore || r.totalScore || 0), 0) / assessmentsCompleted)
        : 0;

    // Career Preference & Active Target
    const careerPref = SkillBridgeStorage.getStudentCareerPreference(studentId);
    const activeTargetId = careerPref?.selectedTargetIds?.[0];
    const activeTarget = activeTargetId
      ? SkillBridgeStorage.getCareerTargetById(activeTargetId)
      : undefined;

    // Check if there is an active career target or applied opportunity with requirements
    let hasActiveRequirementSource = false;
    let requirementSourceLabel: string | undefined = undefined;
    const categoryBreakdown: StudentSkillCategoryBreakdown = {
      strong: [],
      needsImprovement: [],
      majorGap: [],
    };

    if (activeTarget && activeTarget.requiredSkills && activeTarget.requiredSkills.length > 0) {
      hasActiveRequirementSource = true;
      requirementSourceLabel = `Career Target: ${activeTarget.title}`;
      const mappedRequired = activeTarget.requiredSkills.map((s) => ({
        name: s.skillName,
        score: s.requiredScore,
      }));
      const gapAnalysis = calculateSkillGaps(student.skills || [], mappedRequired);
      const studentSkillMap = new Map((student.skills || []).map((s) => [s.name.toLowerCase().trim(), s]));
      
      gapAnalysis.skills.forEach((item) => {
        const matchingSkill = studentSkillMap.get(item.skillName.toLowerCase().trim());
        const entry = {
          name: item.skillName,
          score: item.studentScore,
          verified: !!matchingSkill?.verified,
        };
        if (item.classification === 'Strong') {
          categoryBreakdown.strong.push(entry);
        } else if (item.classification === 'Needs Improvement') {
          categoryBreakdown.needsImprovement.push(entry);
        } else if (item.classification === 'Major Gap') {
          categoryBreakdown.majorGap.push(entry);
        }
      });
    }

    // Learning Analytics
    const studentLearningProgress = SkillBridgeStorage.getStudentLearningProgress(studentId);
    const allResources = SkillBridgeStorage.getLearningResources();
    const resMap = new Map(allResources.map((r) => [r.id, r]));

    const learningCompleted = studentLearningProgress.filter((p) => p.status === 'COMPLETED').length;
    const learningInProgress = studentLearningProgress.filter((p) => p.status === 'IN_PROGRESS').length;
    const learningNotStarted = studentLearningProgress.filter((p) => p.status === 'NOT_STARTED').length;
    const totalTimeSpentMinutes = studentLearningProgress.reduce((acc, p) => {
      const hours = resMap.get(p.resourceId)?.estimatedHours || 1;
      return acc + (p.status === 'COMPLETED' ? hours * 60 : 0);
    }, 0);

    const completedSkillsMap: Record<string, number> = {};
    studentLearningProgress
      .filter((p) => p.status === 'COMPLETED')
      .forEach((p) => {
        const skill = resMap.get(p.resourceId)?.skillName || 'General';
        completedSkillsMap[skill] = (completedSkillsMap[skill] || 0) + 1;
      });

    const completedBySkill = Object.entries(completedSkillsMap).map(([skill, count]) => ({
      skill,
      count,
    }));

    const learning: StudentLearningAnalytics = {
      totalEnrolled: studentLearningProgress.length,
      completed: learningCompleted,
      inProgress: learningInProgress,
      notStarted: learningNotStarted,
      totalTimeSpentMinutes,
      completedBySkill,
      statusDistribution: [
        { status: 'COMPLETED', count: learningCompleted },
        { status: 'IN_PROGRESS', count: learningInProgress },
        { status: 'NOT_STARTED', count: learningNotStarted },
      ],
    };

    // Applications Analytics
    const studentApps = SkillBridgeStorage.getApplications().filter((a) => a.studentId === studentId);
    const appStatusCounts: Record<ApplicationStatus, number> = {
      APPLIED: 0,
      UNDER_REVIEW: 0,
      SHORTLISTED: 0,
      INTERVIEW: 0,
      SELECTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
    };
    const oppTypeCounts: Record<OpportunityType, number> = {
      INTERNSHIP: 0,
      JOB: 0,
    };

    studentApps.forEach((app) => {
      if (appStatusCounts[app.status] !== undefined) {
        appStatusCounts[app.status] += 1;
      }
      if (app.opportunityType && oppTypeCounts[app.opportunityType] !== undefined) {
        oppTypeCounts[app.opportunityType] += 1;
      }
    });

    const totalSubmitted = studentApps.length;
    const selectedCount = appStatusCounts.SELECTED || 0;
    const selectionRate = totalSubmitted > 0 ? Number(((selectedCount / totalSubmitted) * 100).toFixed(1)) : 0;
    const activeApplications = studentApps.filter(
      (a) => a.status === 'APPLIED' || a.status === 'UNDER_REVIEW' || a.status === 'SHORTLISTED' || a.status === 'INTERVIEW'
    ).length;

    const applications: StudentApplicationFunnel = {
      totalSubmitted,
      statusCounts: appStatusCounts,
      selectionRate,
      opportunityTypeCounts: oppTypeCounts,
    };

    // Interviews
    const studentInterviews = SkillBridgeStorage.getInterviewsByStudent(studentId);
    const interviews = {
      total: studentInterviews.length,
      scheduled: studentInterviews.filter((i) => i.status === 'SCHEDULED').length,
      completed: studentInterviews.filter((i) => i.status === 'COMPLETED').length,
      cancelled: studentInterviews.filter((i) => i.status === 'CANCELLED').length,
    };

    // Placements
    const studentPlacements = SkillBridgeStorage.getPlacementsByStudent(studentId);
    const placementSummary: StudentPlacementSummary = {
      totalOffers: studentPlacements.length,
      accepted: studentPlacements.filter((p) => p.status === 'ACCEPTED').length,
      declined: studentPlacements.filter((p) => p.status === 'DECLINED').length,
      joined: studentPlacements.filter((p) => p.status === 'JOINED').length,
      completed: studentPlacements.filter((p) => p.status === 'COMPLETED').length,
      cancelled: studentPlacements.filter((p) => p.status === 'CANCELLED').length,
      offers: studentPlacements.map((p) => ({
        id: p.id,
        companyName: p.companyName || 'Enterprise Partner',
        roleTitle: p.opportunityTitle || 'Placement Position',
        placementType: p.placementType,
        status: p.status,
        offerDate: p.offerDate || new Date().toISOString(),
        joiningDate: p.joiningDate,
        packageOrStipend: p.packageOrStipend,
      })),
    };

    return {
      studentId: student.uid,
      studentName: student.fullName,
      generatedAt: new Date().toISOString(),
      metrics: {
        totalSkills,
        verifiedSkills,
        averageSkillScore,
        assessmentsCompleted,
        averageAssessmentScore,
        learningResourcesCompleted: learningCompleted,
        activeApplications,
        scheduledInterviews: interviews.scheduled,
        selectedApplications: selectedCount,
        placementOffersCount: studentPlacements.length,
      },
      skills: {
        distribution: allSkills.map((s) => ({ skill: s.name, score: s.score, verified: !!s.verified })),
        categoryBreakdown,
        hasActiveRequirementSource,
        requirementSourceLabel,
      },
      learning,
      applications,
      interviews,
      placements: placementSummary,
      careerTarget: activeTarget
        ? {
            id: activeTarget.id,
            title: activeTarget.title,
            readinessScore: student.readinessScore || 0,
            targetDeadline: undefined,
          }
        : undefined,
    };
  }

  /**
   * Generates formatted Report metadata for student reports.
   */
  static generateReport(
    reportType: 'SKILL_DEVELOPMENT' | 'CAREER_PREPARATION' | 'APPLICATION_SUMMARY',
    studentIdParam?: string,
    currentUserId?: string,
    userRole: UserRole = 'STUDENT'
  ): ReportMetadata {
    const analytics = this.getStudentAnalytics(studentIdParam, currentUserId, userRole);
    const nowIso = new Date().toISOString();

    if (reportType === 'SKILL_DEVELOPMENT') {
      const headers = ['Skill Name', 'Current Score (%)', 'Verification Status', 'Skill Category (vs Target)'];
      const rows: (string | number)[][] = analytics.skills.distribution.map((s) => {
        let cat = 'Not Evaluated (No Target)';
        if (analytics.skills.hasActiveRequirementSource) {
          if (analytics.skills.categoryBreakdown.strong.some((k) => k.name.toLowerCase() === s.skill.toLowerCase())) {
            cat = 'Strong';
          } else if (
            analytics.skills.categoryBreakdown.needsImprovement.some(
              (k) => k.name.toLowerCase() === s.skill.toLowerCase()
            )
          ) {
            cat = 'Needs Improvement';
          } else if (
            analytics.skills.categoryBreakdown.majorGap.some((k) => k.name.toLowerCase() === s.skill.toLowerCase())
          ) {
            cat = 'Major Gap';
          }
        }
        return [s.skill, s.score, s.verified ? 'VERIFIED' : 'SELF_DECLARED', cat];
      });

      return {
        reportId: `REP-SKILL-${analytics.studentId}-${Date.now()}`,
        title: 'Student Skill Development Report',
        scope: `Personal Student Record: ${analytics.studentName}`,
        entityName: analytics.studentName,
        userRole: 'STUDENT',
        generatedAt: nowIso,
        dateRange: 'All-Time Record',
        appliedFilters: { studentId: analytics.studentId },
        dataHeaders: headers,
        dataRows: rows,
        summaryNotes: `Total Skills: ${analytics.metrics.totalSkills} | Verified: ${analytics.metrics.verifiedSkills} | Average Score: ${analytics.metrics.averageSkillScore}% | Assessments Taken: ${analytics.metrics.assessmentsCompleted}`,
      };
    }

    if (reportType === 'CAREER_PREPARATION') {
      const headers = ['Learning Module / Skill', 'Category / Type', 'Status', 'Time Spent (Mins)'];
      const progress = SkillBridgeStorage.getStudentLearningProgress(analytics.studentId);
      const allResources = SkillBridgeStorage.getLearningResources();
      const resMap = new Map(allResources.map((r) => [r.id, r]));
      const rows: (string | number)[][] = progress.map((p) => {
        const res = resMap.get(p.resourceId);
        const hours = res?.estimatedHours || 1;
        return [
          res?.title || 'Learning Resource',
          res?.skillName || 'General',
          p.status,
          p.status === 'COMPLETED' ? hours * 60 : 0,
        ];
      });

      return {
        reportId: `REP-CAREER-${analytics.studentId}-${Date.now()}`,
        title: 'Career Preparation & Learning Progress Report',
        scope: `Personal Student Record: ${analytics.studentName}`,
        entityName: analytics.studentName,
        userRole: 'STUDENT',
        generatedAt: nowIso,
        dateRange: 'All-Time Record',
        appliedFilters: { studentId: analytics.studentId },
        dataHeaders: headers,
        dataRows: rows,
        summaryNotes: `Target: ${analytics.careerTarget?.title || 'None Selected'} | Completed Modules: ${analytics.learning.completed} | Enrolled: ${analytics.learning.totalEnrolled} | Total Study Time: ${analytics.learning.totalTimeSpentMinutes} mins`,
      };
    }

    // APPLICATION_SUMMARY
    const headers = ['Opportunity Title', 'Company', 'Opportunity Type', 'Application Status', 'Match Score (%)', 'Applied Date'];
    const apps = SkillBridgeStorage.getApplications().filter((a) => a.studentId === analytics.studentId);
    const rows: (string | number)[][] = apps.map((a) => [
      a.opportunityTitle,
      a.companyName,
      a.opportunityType || 'JOB',
      a.status,
      a.matchScore,
      a.appliedAt ? new Date(a.appliedAt).toLocaleDateString() : 'N/A',
    ]);

    return {
      reportId: `REP-APP-${analytics.studentId}-${Date.now()}`,
      title: 'Opportunity Applications & Recruitment Summary',
      scope: `Personal Student Record: ${analytics.studentName}`,
      entityName: analytics.studentName,
      userRole: 'STUDENT',
      generatedAt: nowIso,
      dateRange: 'All-Time Record',
      appliedFilters: { studentId: analytics.studentId },
      dataHeaders: headers,
      dataRows: rows,
      summaryNotes: `Total Submitted: ${analytics.applications.totalSubmitted} | Selection Rate: ${analytics.applications.selectionRate}% | Active: ${analytics.metrics.activeApplications} | Placement Offers: ${analytics.placements.totalOffers}`,
    };
  }

  /**
   * Converts Report metadata to downloadable CSV string.
   */
  static exportReportToCSV(report: ReportMetadata): string {
    const escapeCsv = (val: any) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const lines: string[] = [
      `# ${report.title}`,
      `# Scope: ${report.scope}`,
      `# Generated At: ${report.generatedAt}`,
      `# Date Range: ${report.dateRange}`,
      `# Summary: ${report.summaryNotes || 'N/A'}`,
      '',
      report.dataHeaders.map(escapeCsv).join(','),
      ...report.dataRows.map((row) => row.map(escapeCsv).join(',')),
    ];

    return lines.join('\n');
  }
}

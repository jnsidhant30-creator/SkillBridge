import { describe, it, expect, beforeEach } from 'vitest';
import {
  canTransitionPlacementStatus,
  canTransitionInterviewStatus,
  getAllowedPlacementTransitions,
  getAllowedInterviewTransitions,
  isTerminalPlacementStatus,
  isTerminalInterviewStatus,
  assertPlacementPermission,
  assertInterviewPermission,
} from '../../lib/placementStatus';
import { PlacementService } from '../placementService';
import { InterviewService } from '../interviewService';
import { SkillBridgeStorage } from '../storageService';
import { ApplicationService } from '../applicationService';
import { OpportunityService } from '../opportunityService';
import { RecruitmentService } from '../recruitmentService';

describe('Phase 12: Recruitment & Placement Management State Machine and Authoritative Logic', () => {
  beforeEach(() => {
    // Reset test storage environment if needed
  });

  describe('Placement Status Transitions (Deterministic State Machine)', () => {
    it('allows valid placement transitions: OFFERED -> ACCEPTED -> JOINED -> COMPLETED', () => {
      expect(canTransitionPlacementStatus('OFFERED', 'ACCEPTED', 'STUDENT')).toBe(true);
      expect(canTransitionPlacementStatus('ACCEPTED', 'JOINED', 'INDUSTRY')).toBe(true);
      expect(canTransitionPlacementStatus('JOINED', 'COMPLETED', 'INDUSTRY')).toBe(true);
    });

    it('allows student to decline an offer: OFFERED -> DECLINED', () => {
      expect(canTransitionPlacementStatus('OFFERED', 'DECLINED', 'STUDENT')).toBe(true);
    });

    it('enforces role boundaries: student cannot mark placement as JOINED or COMPLETED', () => {
      expect(canTransitionPlacementStatus('ACCEPTED', 'JOINED', 'STUDENT')).toBe(false);
      expect(canTransitionPlacementStatus('JOINED', 'COMPLETED', 'STUDENT')).toBe(false);
    });

    it('forbids student from accepting an offer once DECLINED or CANCELLED', () => {
      expect(canTransitionPlacementStatus('DECLINED', 'ACCEPTED', 'STUDENT')).toBe(false);
      expect(canTransitionPlacementStatus('CANCELLED', 'ACCEPTED', 'STUDENT')).toBe(false);
    });

    it('recognizes terminal placement statuses correctly', () => {
      expect(isTerminalPlacementStatus('COMPLETED')).toBe(true);
      expect(isTerminalPlacementStatus('DECLINED')).toBe(true);
      expect(isTerminalPlacementStatus('CANCELLED')).toBe(true);
      expect(isTerminalPlacementStatus('OFFERED')).toBe(false);
      expect(isTerminalPlacementStatus('ACCEPTED')).toBe(false);
      expect(isTerminalPlacementStatus('JOINED')).toBe(false);
    });

    it('returns empty allowed transitions for terminal placement statuses', () => {
      expect(getAllowedPlacementTransitions('COMPLETED', 'INDUSTRY')).toEqual([]);
      expect(getAllowedPlacementTransitions('DECLINED', 'STUDENT')).toEqual([]);
    });
  });

  describe('Interview Status Transitions', () => {
    it('allows SCHEDULED -> COMPLETED or SCHEDULED -> CANCELLED', () => {
      expect(canTransitionInterviewStatus('SCHEDULED', 'COMPLETED', 'INDUSTRY')).toBe(true);
      expect(canTransitionInterviewStatus('SCHEDULED', 'CANCELLED', 'INDUSTRY')).toBe(true);
      expect(canTransitionInterviewStatus('SCHEDULED', 'RESCHEDULED', 'INDUSTRY')).toBe(true);
    });

    it('forbids invalid transitions once COMPLETED or CANCELLED', () => {
      expect(canTransitionInterviewStatus('COMPLETED', 'SCHEDULED', 'INDUSTRY')).toBe(false);
      expect(canTransitionInterviewStatus('CANCELLED', 'COMPLETED', 'INDUSTRY')).toBe(false);
    });

    it('identifies terminal interview statuses', () => {
      expect(isTerminalInterviewStatus('COMPLETED')).toBe(true);
      expect(isTerminalInterviewStatus('CANCELLED')).toBe(true);
      expect(isTerminalInterviewStatus('SCHEDULED')).toBe(false);
    });
  });

  describe('PlacementService Authorization & Security Rules', () => {
    it('enforces that students cannot create placement offers', () => {
      expect(() => {
        assertPlacementPermission('CREATE_OFFER', 'STUDENT');
      }).toThrow();
    });

    it('allows industry recruiters to create placement offers', () => {
      expect(() => {
        assertPlacementPermission('CREATE_OFFER', 'INDUSTRY');
      }).not.toThrow();
    });

    it('allows students to respond to offers', () => {
      expect(() => {
        assertPlacementPermission('RESPOND_OFFER', 'STUDENT');
      }).not.toThrow();
    });

    it('forbids students from confirming fulfillment (JOINED/COMPLETED)', () => {
      expect(() => {
        assertPlacementPermission('CONFIRM_FULFILLMENT', 'STUDENT');
      }).toThrow();
    });
  });

  describe('End-to-End Placement Lifecycle Service Execution', () => {
    it('creates and manages an offer for an applied student', async () => {
      const student = SkillBridgeStorage.getCurrentStudent() || SkillBridgeStorage.getStudents()[0];
      const opps = OpportunityService.getOpportunities();
      const opp = {
        ...opps[0],
        status: 'PUBLISHED' as const,
        applicationDeadline: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
      };
      SkillBridgeStorage.saveOpportunity(opp);

      // Clean application state
      const apps = SkillBridgeStorage.getApplications().filter(
        (a) => !(a.studentId === student.uid && a.opportunityId === opp.id)
      );
      SkillBridgeStorage.saveApplications(apps);

      // Submit application with existing valid entities
      const application = await ApplicationService.createApplication(student, opp);
      expect(application.status).toBe('APPLIED');

      // Recruiter advances application through the deterministic funnel:
      // APPLIED -> UNDER_REVIEW -> SHORTLISTED -> INTERVIEW -> SELECTED
      await RecruitmentService.updateApplicationStatus(
        application.id,
        'UNDER_REVIEW',
        opp.industryId,
        'Application under review'
      );
      await RecruitmentService.updateApplicationStatus(
        application.id,
        'SHORTLISTED',
        opp.industryId,
        'Shortlisted for technical interviews'
      );
      await RecruitmentService.updateApplicationStatus(
        application.id,
        'INTERVIEW',
        opp.industryId,
        'Technical rounds completed'
      );
      await RecruitmentService.updateApplicationStatus(
        application.id,
        'SELECTED',
        opp.industryId,
        'Exceptional skills verification portfolio'
      );

      // Industry issues formal placement offer
      const placement = await PlacementService.createPlacementOffer(
        {
          applicationId: application.id,
          placementType: 'FULL_TIME',
          offerDate: new Date().toISOString(),
          joiningDate: new Date(Date.now() + 30 * 86400000).toISOString(),
          packageOrStipend: '₹16,00,000 / year',
          terms: 'Subject to degree graduation certificate clearance',
        },
        'INDUSTRY'
      );

      expect(placement.status).toBe('OFFERED');
      expect(placement.studentId).toBe(student.uid);
      expect(placement.opportunityId).toBe(opp.id);

      // Student accepts the offer
      const acceptedPlacement = PlacementService.respondToOffer(
        placement.id,
        'ACCEPTED',
        student.uid,
        'STUDENT'
      );
      expect(acceptedPlacement.status).toBe('ACCEPTED');

      // Industry confirms candidate joined
      const joinedPlacement = PlacementService.updatePlacementStatus(
        placement.id,
        'JOINED',
        'INDUSTRY'
      );
      expect(joinedPlacement.status).toBe('JOINED');

      // Industry marks placement completed
      const completedPlacement = PlacementService.updatePlacementStatus(
        placement.id,
        'COMPLETED',
        'INDUSTRY'
      );
      expect(completedPlacement.status).toBe('COMPLETED');
    });

    it('creates and manages interview scheduling lifecycle', async () => {
      const student = SkillBridgeStorage.getCurrentStudent() || SkillBridgeStorage.getStudents()[0];
      const opps = OpportunityService.getOpportunities();
      const opp = {
        ...opps[0],
        status: 'PUBLISHED' as const,
        applicationDeadline: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
      };
      SkillBridgeStorage.saveOpportunity(opp);

      const apps = SkillBridgeStorage.getApplications().filter(
        (a) => a.studentId === student.uid && a.opportunityId === opp.id
      );
      const application = apps[0] || (await ApplicationService.createApplication(student, opp));

      const interview = await InterviewService.createInterview(
        {
          applicationId: application.id,
          mode: 'ONLINE',
          scheduledAt: new Date(Date.now() + 86400000).toISOString(),
          meetingUrl: 'https://meet.google.com/test-room',
          notes: 'Candidate has strong data structures score',
        },
        'INDUSTRY'
      );

      expect(interview.status).toBe('SCHEDULED');
      expect(interview.meetingUrl).toBe('https://meet.google.com/test-room');

      // Check student view hides recruiter notes
      const studentInterviews = InterviewService.getStudentInterviews(student.uid);
      const retrieved = studentInterviews.find((i) => i.id === interview.id);
      expect(retrieved).toBeDefined();
      expect(retrieved?.notes).toBeUndefined(); // Recruiter notes are stripped for student role

      // Recruiter completes interview
      const updated = InterviewService.updateInterview(
        { interviewId: interview.id, status: 'COMPLETED' },
        'INDUSTRY'
      );
      expect(updated.status).toBe('COMPLETED');
    });
  });
});

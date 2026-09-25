import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MentorshipService } from '../mentorshipService';
import { FacultyCollaborationService } from '../facultyCollaborationService';
import { SkillBridgeStorage } from '../storageService';

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  doc: vi.fn(),
  setDoc: vi.fn().mockResolvedValue(undefined),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false }),
  collection: vi.fn(),
  query: vi.fn(),
  getDocs: vi.fn().mockResolvedValue({ empty: true, docs: [] })
}));

describe('Phase 10: Industry Mentorship & Faculty Collaboration', () => {
  beforeEach(() => {
    SkillBridgeStorage.clear();
  });

  describe('Mentorship Request Flow & Rules', () => {
    it('discovers only eligible mentors (isMentor === true)', () => {
      const mentors = MentorshipService.getEligibleMentors();
      expect(mentors.length).toBeGreaterThan(0);
      mentors.forEach((m) => {
        expect(m.isMentor).toBe(true);
      });
      const nonMentor = mentors.find((m) => m.userId === 'ind-nexatech');
      expect(nonMentor).toBeUndefined();
    });

    it('allows a student to create a mentorship request with derived studentId and PENDING status', async () => {
      const req = await MentorshipService.createMentorshipRequest(
        {
          industryId: 'ind-devforge',
          message: 'Interested in frontend architecture and open source tooling.',
          sharedSkills: ['React', 'Firebase'],
        },
        {
          authUid: 'stu-siddhant-jain',
          role: 'STUDENT',
        }
      );

      expect(req.id).toBeDefined();
      expect(req.studentId).toBe('stu-siddhant-jain');
      expect(req.industryId).toBe('ind-devforge');
      expect(req.status).toBe('PENDING');
      expect(req.sharedSkills).toContain('React');
    });

    it('rejects duplicate active request between same student and mentor', async () => {
      await MentorshipService.createMentorshipRequest(
        { industryId: 'ind-devforge', message: 'First request' },
        { authUid: 'stu-siddhant-jain', role: 'STUDENT' }
      );

      await expect(
        MentorshipService.createMentorshipRequest(
          { industryId: 'ind-devforge', message: 'Second duplicate request' },
          { authUid: 'stu-siddhant-jain', role: 'STUDENT' }
        )
      ).rejects.toThrow(/already exists/i);
    });

    it('rejects request to ineligible mentor', async () => {
      await expect(
        MentorshipService.createMentorshipRequest(
          { industryId: 'ind-nexatech' },
          { authUid: 'stu-siddhant-jain', role: 'STUDENT' }
        )
      ).rejects.toThrow(/not eligible to mentor/i);
    });

    it('rejects non-student callers from initiating mentorship request', async () => {
      await expect(
        MentorshipService.createMentorshipRequest(
          { industryId: 'ind-cloudscale' },
          { authUid: 'inst-nitk', role: 'INSTITUTION' }
        )
      ).rejects.toThrow(/Only users with the STUDENT role/i);
    });

    it('allows targeted industry mentor to accept request and transitions to ACCEPTED', async () => {
      const req = await MentorshipService.createMentorshipRequest(
        { industryId: 'ind-cloudscale', message: 'Cloud scaling query' },
        { authUid: 'stu-siddhant-jain', role: 'STUDENT' }
      );

      const accepted = await MentorshipService.updateMentorshipRequestAuthoritative(
        req.id,
        'ACCEPTED',
        { authUid: 'ind-cloudscale', role: 'INDUSTRY' }
      );

      expect(accepted.status).toBe('ACCEPTED');
      expect(accepted.acceptedAt).toBeDefined();
    });

    it('prevents student from accepting their own request', async () => {
      const req = await MentorshipService.createMentorshipRequest(
        { industryId: 'ind-cloudscale' },
        { authUid: 'stu-siddhant-jain', role: 'STUDENT' }
      );

      await expect(
        MentorshipService.updateMentorshipRequestAuthoritative(req.id, 'ACCEPTED', {
          authUid: 'stu-siddhant-jain',
          role: 'STUDENT',
        })
      ).rejects.toThrow(/Requesters cannot accept or decline/i);
    });

    it('allows student to cancel their own pending request', async () => {
      const req = await MentorshipService.createMentorshipRequest(
        { industryId: 'ind-cloudscale' },
        { authUid: 'stu-siddhant-jain', role: 'STUDENT' }
      );

      const cancelled = await MentorshipService.updateMentorshipRequestAuthoritative(
        req.id,
        'CANCELLED',
        { authUid: 'stu-siddhant-jain', role: 'STUDENT' }
      );

      expect(cancelled.status).toBe('CANCELLED');
    });

    it('sanitizes student profile for mentor visibility without exposing private fields', () => {
      const sanitized = MentorshipService.getMentorVisibleStudent('stu-siddhant-jain');
      expect(sanitized).not.toBeNull();
      expect(sanitized?.fullName).toBe('Siddhant Jain');
      expect(sanitized?.degree).toBe('B.Tech');
      expect(sanitized?.skills.length).toBeGreaterThan(0);
      expect((sanitized as any)?.email).toBeUndefined();
      expect((sanitized as any)?.phone).toBeUndefined();
      expect((sanitized as any)?.assessmentAnswers).toBeUndefined();
    });
  });

  describe('Faculty Collaboration Service', () => {
    it('allows institution to create and retrieve faculty collaborations', async () => {
      const collab = await FacultyCollaborationService.createCollaboration(
        {
          title: 'Distributed Systems Curriculum Overhaul',
          description: 'Joint initiative to align syllabus with modern cloud microservices.',
          collaborationType: 'CURRICULUM',
          industryId: 'ind-cloudscale',
          skills: ['Distributed Systems', 'Cloud Architecture'],
          status: 'ACTIVE',
        },
        {
          authUid: 'inst-nitk',
          role: 'INSTITUTION',
          institutionId: 'inst-nitk',
        }
      );

      expect(collab.id).toBeDefined();
      expect(collab.institutionId).toBe('inst-nitk');
      expect(collab.status).toBe('ACTIVE');

      const list = FacultyCollaborationService.getCollaborations({
        authUid: 'inst-nitk',
        role: 'INSTITUTION',
        institutionId: 'inst-nitk',
      });
      expect(list.some((c) => c.id === collab.id)).toBe(true);
    });

    it('rejects students from creating faculty collaborations', async () => {
      await expect(
        FacultyCollaborationService.createCollaboration(
          {
            title: 'Unauthorized student collab',
            collaborationType: 'RESEARCH',
          },
          {
            authUid: 'stu-siddhant-jain',
            role: 'STUDENT',
          }
        )
      ).rejects.toThrow(/Only users with the INSTITUTION role/i);
    });

    it('restricts industry view to only associated collaborations', async () => {
      await FacultyCollaborationService.createCollaboration(
        {
          title: 'CloudScale Only Initiative',
          collaborationType: 'WORKSHOP',
          industryId: 'ind-cloudscale',
        },
        {
          authUid: 'inst-nitk',
          role: 'INSTITUTION',
          institutionId: 'inst-nitk',
        }
      );

      const industryCollabs = FacultyCollaborationService.getCollaborations({
        authUid: 'ind-cloudscale',
        role: 'INDUSTRY',
      });
      expect(industryCollabs.every((c) => c.industryId === 'ind-cloudscale')).toBe(true);
    });
  });
});

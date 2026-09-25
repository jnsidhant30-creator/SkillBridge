import { describe, it, expect } from 'vitest';
import { validateApplicationTransition } from '../applicationStatus';
import { validateMentorshipTransition } from '../mentorshipStatus';
import { validateInterviewTransition } from '../interviewStatus';
import { calculateCareerFit, CareerTarget } from '../careerFitEngine';
import { Student } from '../../types/user';
import { Certification } from '../../types/certification';

describe('Deterministic Engines', () => {
  describe('Application Status Transitions', () => {
    it('prevents students from modifying authoritative application status', () => {
      const res = validateApplicationTransition('APPLIED', 'UNDER_REVIEW', 'STUDENT');
      expect(res.valid).toBe(false);
      expect(res.reason).toContain('forbidden');
    });

    it('allows industry partners to advance candidates along valid pipelines', () => {
      const res1 = validateApplicationTransition('APPLIED', 'UNDER_REVIEW', 'INDUSTRY');
      expect(res1.valid).toBe(true);

      const res2 = validateApplicationTransition('UNDER_REVIEW', 'SHORTLISTED', 'INDUSTRY');
      expect(res2.valid).toBe(true);

      const res3 = validateApplicationTransition('SHORTLISTED', 'INTERVIEW', 'INDUSTRY');
      expect(res3.valid).toBe(true);

      const res4 = validateApplicationTransition('INTERVIEW', 'SELECTED', 'INDUSTRY');
      expect(res4.valid).toBe(true);
    });

    it('blocks illegal status jumps', () => {
      const res = validateApplicationTransition('APPLIED', 'SELECTED', 'INDUSTRY');
      expect(res.valid).toBe(false);
    });
  });

  describe('Mentorship Status Transitions', () => {
    it('prevents student requester from accepting their own request', () => {
      const res = validateMentorshipTransition('PENDING', 'ACCEPTED', 'STUDENT', true, false);
      expect(res.valid).toBe(false);
    });

    it('allows targeted industry mentor to accept a request', () => {
      const res = validateMentorshipTransition('PENDING', 'ACCEPTED', 'INDUSTRY', false, true);
      expect(res.valid).toBe(true);
    });

    it('prevents non-targeted industry from accepting', () => {
      const res = validateMentorshipTransition('PENDING', 'ACCEPTED', 'INDUSTRY', false, false);
      expect(res.valid).toBe(false);
    });

    it('allows student requester to cancel pending request', () => {
      const res = validateMentorshipTransition('PENDING', 'CANCELLED', 'STUDENT', true, false);
      expect(res.valid).toBe(true);
    });

    it('allows mentor to complete accepted mentorship', () => {
      const res = validateMentorshipTransition('ACCEPTED', 'COMPLETED', 'INDUSTRY', false, true);
      expect(res.valid).toBe(true);
    });
  });

  describe('Interview Status Transitions', () => {
    it('blocks students from concluding interviews', () => {
      const res = validateInterviewTransition('SCHEDULED', 'COMPLETED', 'STUDENT');
      expect(res.valid).toBe(false);
    });

    it('allows recruiter to conclude interviews with feedback', () => {
      const res = validateInterviewTransition('SCHEDULED', 'COMPLETED', 'INDUSTRY');
      expect(res.valid).toBe(true);
    });
  });

  describe('Career Fit Engine', () => {
    const mockStudent: Student = {
      uid: 'student-1',
      fullName: 'Alice Walker',
      email: 'alice@example.com',
      interests: ['Cloud Architecture', 'Web Engineering'],
      readinessScore: 82,
      profileCompletion: 95,
      skills: [
        { name: 'TypeScript', score: 85, verified: true },
        { name: 'React', score: 80, verified: true },
        { name: 'Node.js', score: 75, verified: true },
      ],
      projects: [{ title: 'Skill Engine', description: 'Engine', technologies: ['React'], liveUrl: '' }],
      experience: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const mockCertifications: Certification[] = [
      {
        id: 'c1',
        studentId: 'student-1',
        name: 'Full Stack Web Developer',
        issuingOrganization: 'Meta',
        status: 'VERIFIED',
        createdAt: '',
        updatedAt: '',
      },
    ];

    const targetRole: CareerTarget = {
      id: 'target-fullstack',
      title: 'Senior Frontend Engineer',
      industryDomain: 'Cloud & SaaS',
      requiredSkills: [
        { name: 'React', targetScore: 80, mandatory: true },
        { name: 'TypeScript', targetScore: 80, mandatory: true },
        { name: 'GraphQL', targetScore: 70, mandatory: false },
      ],
      targetCertifications: ['Full Stack Web Developer'],
    };

    it('computes deterministic career fit index with transparent metrics', () => {
      const analysis = calculateCareerFit(mockStudent, targetRole, mockCertifications);
      expect(analysis.fitIndex).toBeGreaterThan(60);
      expect(analysis.missingSkills).toContain('GraphQL');
      expect(analysis.matchedSkills.length).toBe(3);
      expect(analysis.certificationAlignmentScore).toBe(100);
    });
  });
});

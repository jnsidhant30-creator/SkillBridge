import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import {
  validateApplicationTransition,
  getAllowedTransitions,
  isTerminalApplicationStatus,
} from '../../lib/applicationStatus';
import { calculateMatchScore } from '../../lib/matchingEngine';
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
import { RecruitmentService } from '../recruitmentService';
import { Application, ApplicationStatus } from '../../types/application';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';

class LocalStorageMock {
  private store: Record<string, string> = {};
  clear() {
    this.store = {};
  }
  getItem(key: string) {
    return this.store[key] || null;
  }
  setItem(key: string, value: string) {
    this.store[key] = String(value);
  }
  removeItem(key: string) {
    delete this.store[key];
  }
}

describe('Phase 6: Industry Candidate Matching & Recruitment Workflow', () => {
  beforeAll(() => {
    if (typeof globalThis.localStorage === 'undefined' || !globalThis.localStorage.setItem) {
      globalThis.localStorage = new LocalStorageMock() as any;
    }
  });

  beforeEach(() => {
    SkillBridgeStorage.clearStorage();
  });

  // ==========================================
  // SECTION 1: MATCHING ENGINE & EXPLAINABILITY
  // ==========================================
  describe('Matching Engine (50/15/15/10/5/5 Formula & Explainability)', () => {
    const mockStudent: Student = {
      uid: 'student-test-01',
      fullName: 'Priya Sharma',
      email: 'priya@test.edu',
      institutionId: 'inst-01',
      institutionName: 'National Institute of Technology',
      branch: 'Computer Science',
      degree: 'B.Tech',
      graduationYear: 2026,
      readinessScore: 88,
      location: 'Bangalore',
      interests: ['Cloud Computing', 'Distributed Systems'],
      skills: [
        { name: 'TypeScript', score: 85, verified: true },
        { name: 'Node.js', score: 80, verified: true },
        { name: 'React', score: 90, verified: true },
      ],
      profileCompletion: 90,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      certifications: [
        {
          id: 'cert-1',
          studentId: 'student-test-01',
          name: 'AWS Certified Cloud Practitioner',
          issuingOrganization: 'Amazon Web Services',
          issueDate: '2024-01-15',
          status: 'VERIFIED',
          createdAt: '2024-01-15',
          updatedAt: '2024-01-15',
        },
      ],
    };

    const mockOpportunity: Opportunity = {
      id: 'opp-cloud-01',
      title: 'Full Stack Cloud Intern',
      companyName: 'CloudScale Systems',
      industryId: 'ind-cloudscale',
      description: 'Design distributed web services on AWS and Node.js',
      type: 'INTERNSHIP',
      location: 'Bangalore',
      workplaceType: 'HYBRID',
      stipend: '₹45,000/month',
      openingsCount: 3,
      status: 'PUBLISHED',
      deadline: '2026-12-31',
      requiredSkills: [
        { name: 'TypeScript', score: 75, weight: 1 },
        { name: 'Node.js', score: 70, weight: 1 },
        { name: 'Docker', score: 65, weight: 1 },
      ],
      preferredInterests: ['Cloud Computing'],
      eligibility: {
        minDegree: 'B.Tech',
        branches: ['Computer Science'],
        locationRequirement: 'Bangalore',
      },
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      appliedCount: 0,
    };

    it('1. verifies the 50/15/15/10/5/5 deterministic score calculation breakdown', () => {
      const match = calculateMatchScore(mockStudent, mockOpportunity);

      // Verify the formula weights sum to at most 100
      expect(match.breakdown.skillScore).toBeLessThanOrEqual(50);
      expect(match.breakdown.qualificationScore).toBeLessThanOrEqual(15);
      expect(match.breakdown.interestScore).toBeLessThanOrEqual(15);
      expect(match.breakdown.experienceScore).toBeLessThanOrEqual(10);
      expect(match.breakdown.locationScore).toBeLessThanOrEqual(5);
      expect(match.breakdown.certificationScore).toBeLessThanOrEqual(5);

      const calculatedSum = Number(
        (
          match.breakdown.skillScore +
          match.breakdown.qualificationScore +
          match.breakdown.interestScore +
          match.breakdown.experienceScore +
          match.breakdown.locationScore +
          match.breakdown.certificationScore
        ).toFixed(2)
      );

      expect(match.overallScore).toBe(calculatedSum);
    });

    it('2. detects skill gaps when student level is below required benchmark', () => {
      const match = calculateMatchScore(mockStudent, mockOpportunity);

      // Student lacks Docker (score 0 vs required 65)
      const dockerMatch = match.skillBreakdown.find((s) => s.name === 'Docker');
      expect(dockerMatch).toBeDefined();
      expect(dockerMatch?.studentScore).toBe(0);
      expect(dockerMatch?.gap).toBe(65);
      expect(dockerMatch?.status).toBe('Major Gap');

      // Gaps array should list Docker
      expect(match.gaps).toContain('Docker');
    });

    it('3. detects strengths when candidate meets or exceeds required skill benchmark', () => {
      const match = calculateMatchScore(mockStudent, mockOpportunity);

      // Student has TypeScript (85 >= 75) and Node.js (80 >= 70)
      const tsMatch = match.skillBreakdown.find((s) => s.name === 'TypeScript');
      expect(tsMatch).toBeDefined();
      expect(tsMatch?.studentScore).toBe(85);
      expect(tsMatch?.gap).toBe(0);
      expect(tsMatch?.status).toBe('Strong Match');

      // Strengths array should list meeting requirements
      expect(match.strengths).toContain('TypeScript');
      expect(match.strengths).toContain('Node.js');
    });

    it('4. correctly handles missing required skills with zero contribution and explicit gap', () => {
      const opportunityWithMissingSkill: Opportunity = {
        ...mockOpportunity,
        requiredSkills: [
          { name: 'Kubernetes', score: 80, weight: 1 },
          { name: 'Rust', score: 80, weight: 1 },
        ],
      };

      const match = calculateMatchScore(mockStudent, opportunityWithMissingSkill);

      // Student possesses neither Kubernetes nor Rust
      expect(match.breakdown.skillScore).toBe(0);
      expect(match.gaps).toContain('Kubernetes');
      expect(match.gaps).toContain('Rust');
    });

    it('5. deterministic calculations are pure and reproducible across invocations', () => {
      const run1 = calculateMatchScore(mockStudent, mockOpportunity);
      const run2 = calculateMatchScore(mockStudent, mockOpportunity);

      expect(run1.overallScore).toBe(run2.overallScore);
      expect(run1.breakdown).toEqual(run2.breakdown);
      expect(run1.strengths).toEqual(run2.strengths);
      expect(run1.gaps).toEqual(run2.gaps);
    });

    it('6. produces zero or baseline score when candidate has 0 skills and unmatched qualifications', () => {
      const emptyStudent: Student = {
        ...mockStudent,
        skills: [],
        interests: ['Non-existent Hobby'],
        certifications: [],
        degree: 'B.Com',
        branch: 'Accounting',
        location: 'Remote Island',
      };

      const oppWithCertReq: Opportunity = {
        ...mockOpportunity,
        eligibility: {
          ...mockOpportunity.eligibility,
          requiredCertifications: ['AWS Certified Solutions Architect - Professional'],
        },
      };

      const match = calculateMatchScore(emptyStudent, oppWithCertReq);
      expect(match.breakdown.skillScore).toBe(0);
      expect(match.breakdown.qualificationScore).toBe(0);
      expect(match.breakdown.interestScore).toBe(0);
      expect(match.breakdown.locationScore).toBe(0);
      expect(match.breakdown.certificationScore).toBe(0);
      expect(match.overallScore).toBeLessThanOrEqual(10); // at most baseline experience
    });
  });

  // ==========================================
  // SECTION 2: INDUSTRY OWNERSHIP & ISOLATION
  // ==========================================
  describe('Industry Ownership & RBAC Isolation', () => {
    it('7. Industry can view applications for its own opportunities', () => {
      const myIndustryId = 'ind-cloudscale';
      const myOpps = RecruitmentService.getIndustryOpportunities(myIndustryId);
      expect(myOpps.length).toBeGreaterThan(0);

      const targetOppId = myOpps[0].id;
      const candidates = RecruitmentService.getCandidatesForOpportunity(targetOppId, myIndustryId);
      expect(Array.isArray(candidates)).toBe(true);
      expect(candidates.length).toBeGreaterThan(0);
    });

    it('8. Industry CANNOT access another industry’s opportunity applications', () => {
      const attackerIndustryId = 'ind-competitor-999';
      const targetOppId = 'opp-backend-intern'; // Belongs to ind-cloudscale

      expect(() => {
        RecruitmentService.getCandidatesForOpportunity(targetOppId, attackerIndustryId);
      }).toThrow(/Enterprise Boundary Violation/);
    });

    it('9. Industry cannot view application detail belonging to another company', () => {
      const attackerIndustryId = 'ind-competitor-999';
      const defaultApps = SkillBridgeStorage.getApplications();
      const targetAppId = defaultApps[0].id; // Belongs to ind-cloudscale

      expect(() => {
        RecruitmentService.getCandidateApplicationDetail(targetAppId, attackerIndustryId);
      }).toThrow(/Enterprise Boundary Violation/);
    });

    it('10. Institution cannot invoke industry recruitment status mutations', () => {
      // Role-based state machine validator rejects INSTITUTION role
      const validation = validateApplicationTransition('APPLIED', 'UNDER_REVIEW', 'INSTITUTION');
      expect(validation.valid).toBe(false);
      expect(validation.reason).toMatch(/Institution users cannot advance recruitment stages/);
    });

    it('11. Student cannot advance recruitment stages (can only withdraw from non-terminal)', () => {
      // Student cannot shortlist themselves
      const validationShortlist = validateApplicationTransition('APPLIED', 'SHORTLISTED', 'STUDENT');
      expect(validationShortlist.valid).toBe(false);

      // Student cannot interview themselves
      const validationInterview = validateApplicationTransition('UNDER_REVIEW', 'INTERVIEW', 'STUDENT');
      expect(validationInterview.valid).toBe(false);

      // Student CAN withdraw from APPLIED
      const validationWithdraw = validateApplicationTransition('APPLIED', 'WITHDRAWN', 'STUDENT');
      expect(validationWithdraw.valid).toBe(true);
    });
  });

  // ==========================================
  // SECTION 3: RECRUITMENT WORKFLOW & STATE MACHINE
  // ==========================================
  describe('Recruitment Workflow & State Machine Enforcement', () => {
    it('12. enforces strictly allowed status transitions for Industry', () => {
      // APPLIED -> UNDER_REVIEW (allowed)
      expect(validateApplicationTransition('APPLIED', 'UNDER_REVIEW', 'INDUSTRY').valid).toBe(true);

      // UNDER_REVIEW -> SHORTLISTED (allowed)
      expect(validateApplicationTransition('UNDER_REVIEW', 'SHORTLISTED', 'INDUSTRY').valid).toBe(true);

      // SHORTLISTED -> INTERVIEW (allowed)
      expect(validateApplicationTransition('SHORTLISTED', 'INTERVIEW', 'INDUSTRY').valid).toBe(true);

      // INTERVIEW -> SELECTED (allowed)
      expect(validateApplicationTransition('INTERVIEW', 'SELECTED', 'INDUSTRY').valid).toBe(true);

      // Any active state can transition to REJECTED
      expect(validateApplicationTransition('APPLIED', 'REJECTED', 'INDUSTRY').valid).toBe(true);
      expect(validateApplicationTransition('UNDER_REVIEW', 'REJECTED', 'INDUSTRY').valid).toBe(true);
      expect(validateApplicationTransition('SHORTLISTED', 'REJECTED', 'INDUSTRY').valid).toBe(true);
      expect(validateApplicationTransition('INTERVIEW', 'REJECTED', 'INDUSTRY').valid).toBe(true);
    });

    it('13. rejects disallowed illegal status transition jumps', () => {
      // APPLIED -> SELECTED directly is illegal
      const directHire = validateApplicationTransition('APPLIED', 'SELECTED', 'INDUSTRY');
      expect(directHire.valid).toBe(false);

      // APPLIED -> INTERVIEW directly is illegal
      const directInterview = validateApplicationTransition('APPLIED', 'INTERVIEW', 'INDUSTRY');
      expect(directInterview.valid).toBe(false);

      // UNDER_REVIEW -> SELECTED directly is illegal
      const reviewToHire = validateApplicationTransition('UNDER_REVIEW', 'SELECTED', 'INDUSTRY');
      expect(reviewToHire.valid).toBe(false);
    });

    it('14. enforces terminal state protection: terminal states cannot transition to any other status', () => {
      expect(isTerminalApplicationStatus('SELECTED')).toBe(true);
      expect(isTerminalApplicationStatus('REJECTED')).toBe(true);
      expect(isTerminalApplicationStatus('WITHDRAWN')).toBe(true);
      expect(isTerminalApplicationStatus('APPLIED')).toBe(false);
      expect(isTerminalApplicationStatus('INTERVIEW')).toBe(false);

      // Attempt transition from SELECTED
      const fromSelected = validateApplicationTransition('SELECTED', 'INTERVIEW', 'INDUSTRY');
      expect(fromSelected.valid).toBe(false);
      expect(fromSelected.reason).toMatch(/terminal state/);

      // Attempt transition from REJECTED
      const fromRejected = validateApplicationTransition('REJECTED', 'SHORTLISTED', 'INDUSTRY');
      expect(fromRejected.valid).toBe(false);
      expect(fromRejected.reason).toMatch(/terminal state/);

      // Attempt transition from WITHDRAWN
      const fromWithdrawn = validateApplicationTransition('WITHDRAWN', 'APPLIED', 'INDUSTRY');
      expect(fromWithdrawn.valid).toBe(false);
      expect(fromWithdrawn.reason).toMatch(/terminal state/);
    });

    it('15. multiple sequential status updates produce a complete audit statusHistory trail', async () => {
      const myIndustryId = 'ind-cloudscale';
      const apps = SkillBridgeStorage.getApplications();
      const testApp = apps[0];
      testApp.status = 'APPLIED';
      testApp.statusHistory = [
        {
          status: 'APPLIED',
          changedAt: testApp.appliedAt,
          changedBy: testApp.studentId,
          notes: 'Application submitted',
        },
      ];
      SkillBridgeStorage.saveApplications(apps);

      // Step 1: APPLIED -> UNDER_REVIEW
      await RecruitmentService.updateApplicationStatus(
        testApp.id,
        'UNDER_REVIEW',
        myIndustryId,
        'Application under preliminary technical screening'
      );

      // Step 2: UNDER_REVIEW -> SHORTLISTED
      await RecruitmentService.updateApplicationStatus(
        testApp.id,
        'SHORTLISTED',
        myIndustryId,
        'High match score; advancing to shortlisted pool'
      );

      // Step 3: SHORTLISTED -> INTERVIEW
      const finalApp = await RecruitmentService.updateApplicationStatus(
        testApp.id,
        'INTERVIEW',
        myIndustryId,
        'Technical round 1 scheduled'
      );

      expect(finalApp.status).toBe('INTERVIEW');
      const history = finalApp.statusHistory || [];
      expect(history.length).toBe(4);
      expect(history[1].status).toBe('UNDER_REVIEW');
      expect(history[2].status).toBe('SHORTLISTED');
      expect(history[3].status).toBe('INTERVIEW');
      expect(history[3].notes).toBe('Technical round 1 scheduled');
    });

    it('16. match scores and breakdowns remain strictly immutable across status transitions', async () => {
      const myIndustryId = 'ind-cloudscale';
      const apps = SkillBridgeStorage.getApplications();
      const originalApp = apps[0];
      originalApp.status = 'APPLIED';
      SkillBridgeStorage.saveApplications(apps);

      const originalScore = originalApp.matchScore;
      const originalBreakdown = { ...originalApp.matchBreakdown };

      // Update to UNDER_REVIEW
      const updatedApp = await RecruitmentService.updateApplicationStatus(
        originalApp.id,
        'UNDER_REVIEW',
        myIndustryId,
        'Score immutability test'
      );

      // Scores MUST NOT change
      expect(updatedApp.matchScore).toBe(originalScore);
      expect(updatedApp.matchBreakdown).toEqual(originalBreakdown);
    });

    it('17. industry recruiter notes and feedback are stored correctly', async () => {
      const myIndustryId = 'ind-cloudscale';
      const apps = SkillBridgeStorage.getApplications();
      const targetApp = apps[0];
      targetApp.status = 'UNDER_REVIEW';
      SkillBridgeStorage.saveApplications(apps);

      const customFeedback = 'Demonstrated deep proficiency in async generators and AWS IAM.';

      const updated = await RecruitmentService.updateApplicationStatus(
        targetApp.id,
        'SHORTLISTED',
        myIndustryId,
        customFeedback
      );

      expect(updated.notes).toBe(customFeedback);
    });

    it('18. getAllowedTransitions returns empty array for terminal states and correct transitions for active states', () => {
      expect(getAllowedTransitions('SELECTED', 'INDUSTRY')).toEqual([]);
      expect(getAllowedTransitions('REJECTED', 'INDUSTRY')).toEqual([]);
      expect(getAllowedTransitions('WITHDRAWN', 'INDUSTRY')).toEqual([]);

      const fromApplied = getAllowedTransitions('APPLIED', 'INDUSTRY');
      expect(fromApplied).toContain('UNDER_REVIEW');
      expect(fromApplied).toContain('REJECTED');
      expect(fromApplied).not.toContain('SELECTED');

      const fromInterview = getAllowedTransitions('INTERVIEW', 'INDUSTRY');
      expect(fromInterview).toContain('SELECTED');
      expect(fromInterview).toContain('REJECTED');
    });
  });
});

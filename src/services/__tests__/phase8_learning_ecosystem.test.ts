import { describe, it, expect, beforeEach } from 'vitest';
import { LearningService } from '../learningService';
import { SkillBridgeStorage } from '../storageService';
import { OpportunityService } from '../opportunityService';
import { Student } from '../../types/user';
import { Opportunity } from '../../types/opportunity';
import { calculateMatchScore } from '../../lib/matchingEngine';
import { canonicalLearningResources } from '../../data/learningResourcesData';

describe('SkillBridge Phase 8: Learning & Skill Development Ecosystem', () => {
  const mockStudentA: Student = {
    uid: 'stu-alpha-001',
    fullName: 'Alpha Student',
    email: 'alpha@test.edu',
    institutionId: 'inst-nitk',
    institutionName: 'NITK',
    registrationNumber: '21BCSE001',
    department: 'CSE',
    degree: 'B.Tech',
    branch: 'Computer Science',
    graduationYear: 2026,
    skills: [
      { name: 'Python', score: 45, category: 'Core Language', verified: false },
      { name: 'React', score: 85, category: 'Frontend', verified: true },
      { name: 'SQL', score: 50, category: 'Databases', verified: false },
      { name: 'Docker', score: 30, category: 'DevOps', verified: false },
    ],
  } as any;

  const mockStudentB: Student = {
    uid: 'stu-beta-002',
    fullName: 'Beta Student',
    email: 'beta@test.edu',
    institutionId: 'inst-nitk',
    institutionName: 'NITK',
    registrationNumber: '21BCSE002',
    department: 'CSE',
    degree: 'B.Tech',
    branch: 'Computer Science',
    graduationYear: 2026,
    skills: [
      { name: 'Python', score: 90, category: 'Core Language', verified: true },
    ],
  } as any;

  const mockOpportunity: Opportunity = {
    id: 'opp-learning-test-1',
    companyName: 'Test Systems Corp',
    title: 'Full Stack Engineering Intern',
    description: 'Requires Python, SQL, and specialized skills.',
    location: 'Bangalore, India',
    industryId: 'ind-test-corp',
    workplaceType: 'REMOTE',
    stipend: '₹40,000 / month',
    duration: '6 Months',
    status: 'PUBLISHED',
    requiredSkills: [
      { name: 'Python', score: 80 }, // Gap: 80 - 45 = 35 -> Major Gap (HIGH)
      { name: 'SQL', score: 60 },    // Gap: 60 - 50 = 10 -> Needs Improvement (MEDIUM)
      { name: 'React', score: 70 },  // Gap: 70 - 85 = -15 -> Strong (Excluded)
      { name: 'Rust', score: 75 },   // Gap: 75 - 0 = 75 -> Major Gap (HIGH, no resource in collection)
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as any;

  beforeEach(() => {
    SkillBridgeStorage.clear();
    SkillBridgeStorage.saveOpportunity(mockOpportunity);
  });

  // =========================================================================
  // 1. learningResources Collection & Authorization
  // =========================================================================
  describe('1. learningResources Collection & Access Control', () => {
    it('1. students can read active resources', () => {
      const active = LearningService.getActiveLearningResources();
      expect(active.length).toBeGreaterThan(0);
      expect(active.every((r) => r.isActive === true)).toBe(true);
    });

    it('2. students cannot read inactive resources (inactive filtered from student queries)', () => {
      const allStored = SkillBridgeStorage.getLearningResources();
      const inactiveStored = allStored.find((r) => r.isActive === false);
      expect(inactiveStored).toBeDefined();

      const studentVisible = LearningService.getActiveLearningResources();
      const foundInactive = studentVisible.find((r) => r.id === inactiveStored?.id);
      expect(foundInactive).toBeUndefined();
    });

    it('3. students cannot write or create learning resources', () => {
      expect(() =>
        LearningService.createLearningResource('STUDENT', {
          title: 'Unauthorized Student Course',
          skillName: 'Python',
          resourceType: 'COURSE',
          url: 'https://example.com/bogus',
          isActive: true,
        })
      ).toThrow(/Unauthorized/);
    });

    it('4. industry cannot write or create learning resources', () => {
      expect(() =>
        LearningService.createLearningResource('INDUSTRY', {
          title: 'Unauthorized Industry Course',
          skillName: 'Python',
          resourceType: 'COURSE',
          url: 'https://example.com/bogus',
          isActive: true,
        })
      ).toThrow(/Unauthorized/);
    });

    it('5. institution can create verified learning resource', () => {
      const newRes = LearningService.createLearningResource('INSTITUTION', {
        title: 'Advanced Distributed Systems with Akka',
        description: 'Official academic guide for actors and reactive clusters.',
        skillName: 'Distributed Systems',
        provider: 'NITK Academic Computing Cell',
        resourceType: 'TUTORIAL',
        url: 'https://nitk.ac.in/cs/distributed-systems',
        difficulty: 'ADVANCED',
        estimatedHours: 20,
        isActive: true,
      });

      expect(newRes.id).toBeDefined();
      expect(newRes.title).toBe('Advanced Distributed Systems with Akka');

      const retrieved = LearningService.getLearningResourceById(newRes.id);
      expect(retrieved).toBeDefined();
      expect(retrieved?.skillName).toBe('Distributed Systems');
    });

    it('6. institution can deactivate learning resource', () => {
      const activeList = LearningService.getActiveLearningResources();
      const target = activeList[0];

      const deactivated = LearningService.deactivateLearningResource('INSTITUTION', target.id);
      expect(deactivated.isActive).toBe(false);

      const studentVisibleAfter = LearningService.getActiveLearningResources();
      expect(studentVisibleAfter.some((r) => r.id === target.id)).toBe(false);
    });
  });

  // =========================================================================
  // 2. Recommendation Logic
  // =========================================================================
  describe('2. Deterministic Recommendation Logic & Skill-Gap Integration', () => {
    it('7. recommendations originate strictly from actual skill gaps against requirement source', () => {
      const result = LearningService.getRecommendedResources(mockStudentA, {
        type: 'OPPORTUNITY',
        id: mockOpportunity.id,
        title: mockOpportunity.title,
      });

      expect(result.recommendations.length).toBeGreaterThan(0);
      const pythonRec = result.recommendations.find((r) => r.skill === 'Python');
      expect(pythonRec).toBeDefined();
      expect(pythonRec?.gapPoints).toBe(35); // 80 required - 45 student = 35 gap
      expect(pythonRec?.gapSeverity).toBe('Major Gap');
      expect(pythonRec?.priority).toBe('HIGH');
    });

    it('8. recommendations are deterministically sorted: HIGH then MEDIUM then gap size', () => {
      const result = LearningService.getRecommendedResources(mockStudentA, {
        type: 'OPPORTUNITY',
        id: mockOpportunity.id,
        title: mockOpportunity.title,
      });

      const priorities = result.recommendations.map((r) => r.priority);
      // Ensure all HIGH priorities come before MEDIUM priorities
      let seenMedium = false;
      for (const p of priorities) {
        if (p === 'MEDIUM') {
          seenMedium = true;
        } else if (p === 'HIGH' && seenMedium) {
          throw new Error('Sort order violated: HIGH priority appeared after MEDIUM priority');
        }
      }

      // Check gap sizes within same priority are descending
      const highs = result.recommendations.filter((r) => r.priority === 'HIGH');
      for (let i = 0; i < highs.length - 1; i++) {
        expect(highs[i].gapPoints).toBeGreaterThanOrEqual(highs[i + 1].gapPoints);
      }
    });

    it('9. skills with Strong classification do not generate recommendations', () => {
      const result = LearningService.getRecommendedResources(mockStudentA, {
        type: 'OPPORTUNITY',
        id: mockOpportunity.id,
        title: mockOpportunity.title,
      });

      // Student has score 85 in React, requirement is 70 -> Gap is -15 (Strong)
      const reactRec = result.recommendations.find((r) => r.skill === 'React');
      expect(reactRec).toBeUndefined();
    });

    it('10. missing resource for a gap returns notice and does NOT fabricate fake URLs', () => {
      const result = LearningService.getRecommendedResources(mockStudentA, {
        type: 'OPPORTUNITY',
        id: mockOpportunity.id,
        title: mockOpportunity.title,
      });

      // Opportunity requires 'Rust' (score 75), student has 0. But no resource exists for Rust in collection.
      const rustRec = result.recommendations.find((r) => r.skill === 'Rust');
      expect(rustRec).toBeDefined();
      expect(rustRec?.gapSeverity).toBe('Major Gap');
      expect(rustRec?.resource).toBeUndefined(); // MUST NOT fabricate a fake URL
    });

    it('11. no requirement source returns prompt to select source', () => {
      const result = LearningService.getRecommendedResources(mockStudentA, undefined);
      expect(result.recommendations.length).toBe(0);
      expect(result.notice).toContain('Select an opportunity or career target');
    });

    it('12. recommendation identifies correct requirement source', () => {
      const source = {
        type: 'OPPORTUNITY' as const,
        id: mockOpportunity.id,
        title: mockOpportunity.title,
      };
      const result = LearningService.getRecommendedResources(mockStudentA, source);
      expect(result.requirementSource).toEqual(source);
      expect(result.recommendations[0].source.title).toBe(mockOpportunity.title);
    });
  });

  // =========================================================================
  // 3. learningProgress Collection & Transitions
  // =========================================================================
  describe('3. learningProgress Collection & State Transitions', () => {
    const testResourceId = 'res-python-official';

    it('13. student creates progress with status=IN_PROGRESS', () => {
      const progress = LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );

      expect(progress.id).toBe(`${mockStudentA.uid}_${testResourceId}`);
      expect(progress.studentId).toBe(mockStudentA.uid);
      expect(progress.resourceId).toBe(testResourceId);
      expect(progress.status).toBe('IN_PROGRESS');
      expect(progress.startedAt).toBeDefined();
    });

    it('14. student cannot create progress for another student', () => {
      expect(() =>
        LearningService.startLearningResource(
          mockStudentA.uid,
          mockStudentB.uid,
          testResourceId
        )
      ).toThrow(/Unauthorized/);
    });

    it('15. deterministic ID prevents duplicate progress records', () => {
      const first = LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );
      const second = LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );

      expect(first.id).toBe(second.id);
      const allProg = SkillBridgeStorage.getStudentLearningProgress(mockStudentA.uid);
      const matches = allProg.filter((p) => p.resourceId === testResourceId);
      expect(matches.length).toBe(1);
    });

    it('16. student transitions IN_PROGRESS -> COMPLETED and records completedAt timestamp', () => {
      LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );

      const { progress, evidence } = LearningService.completeLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );

      expect(progress.status).toBe('COMPLETED');
      expect(progress.completedAt).toBeDefined();
      expect(evidence.isVerifiedSkill).toBe(false);
      expect(evidence.resourceId).toBe(testResourceId);
    });

    it('17. cannot complete a resource that has not been started (invalid transition)', () => {
      const freshResourceId = 'res-docker-started';
      expect(() =>
        LearningService.completeLearningResource(
          mockStudentA.uid,
          mockStudentA.uid,
          freshResourceId
        )
      ).toThrow(/Invalid state transition/);
    });

    it('18. cannot transition COMPLETED -> IN_PROGRESS', () => {
      LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );
      LearningService.completeLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );

      expect(() =>
        LearningService.startLearningResource(
          mockStudentA.uid,
          mockStudentA.uid,
          testResourceId
        )
      ).toThrow(/Invalid state transition/);
    });

    it('19. student cannot read another student\'s progress records', () => {
      LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        testResourceId
      );
      LearningService.startLearningResource(
        mockStudentB.uid,
        mockStudentB.uid,
        'res-react-dev'
      );

      const progA = LearningService.getMyLearningProgress(mockStudentA.uid);
      expect(progA.every((p) => p.studentId === mockStudentA.uid)).toBe(true);
      expect(progA.some((p) => p.studentId === mockStudentB.uid)).toBe(false);
    });

    it('20. student cannot complete another student\'s progress', () => {
      LearningService.startLearningResource(
        mockStudentB.uid,
        mockStudentB.uid,
        testResourceId
      );

      expect(() =>
        LearningService.completeLearningResource(
          mockStudentA.uid, // Student A tries to complete Student B's progress
          mockStudentB.uid,
          testResourceId
        )
      ).toThrow(/Unauthorized/);
    });
  });

  // =========================================================================
  // 4. Non-Interference & Evidence-Only Invariants
  // =========================================================================
  describe('4. Non-Interference Invariants (Completion = Evidence Only)', () => {
    it('21. completing resource DOES NOT change student skill score or verified status', () => {
      const initialPythonSkill = mockStudentA.skills.find((s) => s.name === 'Python');
      const initialScore = initialPythonSkill?.score;
      const initialVerified = initialPythonSkill?.verified;

      // Start and complete Python official resource
      LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        'res-python-official'
      );
      LearningService.completeLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        'res-python-official'
      );

      // Student profile in storage/memory must remain untouched
      const pythonSkillAfter = mockStudentA.skills.find((s) => s.name === 'Python');
      expect(pythonSkillAfter?.score).toBe(initialScore);
      expect(pythonSkillAfter?.verified).toBe(initialVerified);
    });

    it('22. completing resource DOES NOT create a verified certification', () => {
      const initialCerts = SkillBridgeStorage.getCertifications().filter(
        (c) => c.studentId === mockStudentA.uid
      );

      LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        'res-sql-postgres'
      );
      LearningService.completeLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        'res-sql-postgres'
      );

      const certsAfter = SkillBridgeStorage.getCertifications().filter(
        (c) => c.studentId === mockStudentA.uid
      );
      expect(certsAfter.length).toBe(initialCerts.length);
    });

    it('23. completing resource DOES NOT change matching score', () => {
      const initialMatch = calculateMatchScore(mockStudentA, mockOpportunity);

      // Start and complete resource
      LearningService.startLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        'res-python-official'
      );
      LearningService.completeLearningResource(
        mockStudentA.uid,
        mockStudentA.uid,
        'res-python-official'
      );

      const matchAfter = calculateMatchScore(mockStudentA, mockOpportunity);
      expect(matchAfter.overallScore).toBe(initialMatch.overallScore);
      expect(matchAfter.breakdown.skillScore).toBe(initialMatch.breakdown.skillScore);
    });
  });

  // =========================================================================
  // 5. Search & Filter
  // =========================================================================
  describe('5. Search & Filtering Capabilities', () => {
    it('24. filter by skill name returns matching resources (case-insensitive & trimmed)', () => {
      const pythonRes = LearningService.getActiveLearningResources({
        skill: '  python  ',
      });
      expect(pythonRes.length).toBeGreaterThan(0);
      expect(pythonRes.every((r) => r.skillName.toLowerCase() === 'python')).toBe(true);
    });

    it('25. filter by resourceType returns matching resources', () => {
      const tutorials = LearningService.getActiveLearningResources({
        resourceType: 'TUTORIAL',
      });
      expect(tutorials.length).toBeGreaterThan(0);
      expect(tutorials.every((r) => r.resourceType === 'TUTORIAL')).toBe(true);
    });

    it('26. search by keyword matches title, skill, or provider', () => {
      const searchTitle = LearningService.getActiveLearningResources({
        search: 'Handbook',
      });
      expect(searchTitle.some((r) => r.title.includes('Handbook'))).toBe(true);

      const searchProvider = LearningService.getActiveLearningResources({
        search: 'Oracle',
      });
      expect(searchProvider.some((r) => r.provider?.includes('Oracle'))).toBe(true);
    });
  });
});

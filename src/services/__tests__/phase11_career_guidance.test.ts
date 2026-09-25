/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CareerEngine } from '../../lib/careerEngine';
import { CareerService } from '../careerService';
import { SkillBridgeStorage } from '../storageService';
import { CareerTarget } from '../../types/career';
import { Student } from '../../types/user';
import { LearningResource } from '../../types/learning';
import { Opportunity } from '../../types/opportunity';

describe('Phase 11: Career Guidance & Opportunity Discovery', () => {
  let sampleStudent: Student;
  let sampleTarget: CareerTarget;
  let sampleResources: LearningResource[];
  let sampleOpportunities: Opportunity[];

  beforeEach(() => {
    SkillBridgeStorage.clear();

    sampleStudent = {
      uid: 'stu-test-01',
      fullName: 'Ananya Sharma',
      email: 'ananya@example.com',
      interests: ['Backend Engineering', 'Cloud Architecture'],
      skills: [
        { name: 'Java', score: 85, verified: true },
        { name: 'SQL', score: 65, verified: true },
        { name: 'REST API', score: 50, verified: false },
        // Docker missing
      ],
      readinessScore: 78,
      profileCompletion: 85,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
    };

    sampleTarget = {
      id: 'career-backend-test',
      title: 'Backend Software Engineer',
      description: 'Server-side scalable services and APIs.',
      requiredSkills: [
        { skillName: 'Java', requiredScore: 80 },
        { skillName: 'SQL', requiredScore: 70 },
        { skillName: 'REST API', requiredScore: 70 },
        { skillName: 'Docker', requiredScore: 60 },
      ],
      qualification: 'B.Tech in Computer Science',
      preferredInterests: ['Backend Engineering', 'Distributed Systems'],
      isActive: true,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-03-01T00:00:00Z',
    };

    sampleResources = [
      {
        id: 'res-sql-doc',
        title: 'PostgreSQL Tutorial',
        description: 'Official relational queries and indexing guide.',
        skillName: 'SQL',
        provider: 'PostgreSQL Global Development Group',
        resourceType: 'DOCUMENTATION',
        url: 'https://www.postgresql.org/docs/',
        difficulty: 'BEGINNER',
        estimatedHours: 10,
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-03-01T00:00:00Z',
      },
      {
        id: 'res-docker-doc',
        title: 'Docker Get Started Guide',
        description: 'Official containerization walkthrough.',
        skillName: 'Docker',
        provider: 'Docker Inc.',
        resourceType: 'DOCUMENTATION',
        url: 'https://docs.docker.com/get-started/',
        difficulty: 'BEGINNER',
        estimatedHours: 8,
        isActive: true,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-03-01T00:00:00Z',
      },
    ];

    sampleOpportunities = [
      {
        id: 'opp-backend-intern-1',
        industryId: 'ind-test',
        companyName: 'Test Tech Corp',
        title: 'Backend Engineering Intern',
        description: 'Java microservices and SQL database maintenance.',
        type: 'INTERNSHIP',
        location: 'Bangalore, India',
        workplaceType: 'HYBRID',
        requiredSkills: [
          { name: 'Java', score: 80 },
          { name: 'SQL', score: 70 },
        ],
        eligibility: { minDegree: 'B.Tech' },
        deadline: '2026-12-31',
        status: 'PUBLISHED',
        openingsCount: 2,
        appliedCount: 5,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-03-01T00:00:00Z',
      },
      {
        id: 'opp-draft-opp',
        industryId: 'ind-test',
        companyName: 'Test Tech Corp',
        title: 'Unpublished Position',
        description: 'Should not appear in published discovery.',
        type: 'JOB',
        location: 'Remote',
        requiredSkills: [{ name: 'Java', score: 80 }],
        eligibility: {},
        deadline: '2026-12-31',
        status: 'DRAFT',
        openingsCount: 1,
        appliedCount: 0,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-03-01T00:00:00Z',
      },
    ];
  });

  describe('Career Engine Determinism & Gap Classification', () => {
    it('1. Normalizes skill names case-insensitively and trims whitespace', () => {
      const studentWithVariedCase: Student = {
        ...sampleStudent,
        skills: [{ name: '  jAvA  ', score: 85 }],
      };
      const targetWithVariedCase: CareerTarget = {
        ...sampleTarget,
        requiredSkills: [{ skillName: ' JAVA ', requiredScore: 80 }],
      };

      const result = CareerEngine.analyzeCareerFit(
        studentWithVariedCase,
        targetWithVariedCase,
        sampleResources,
        sampleOpportunities
      );

      expect(result.gapResult.stats.strongCount).toBe(1);
      expect(result.gapResult.skills[0].classification).toBe('Strong');
      expect(result.gapResult.skills[0].gap).toBe(0);
    });

    it('2. Classifies Strong skills when studentScore >= requiredScore', () => {
      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      const javaSkill = result.gapResult.skills.find((s) => s.skillName === 'Java');
      expect(javaSkill).toBeDefined();
      expect(javaSkill?.classification).toBe('Strong');
      expect(javaSkill?.gap).toBe(0);
      expect(javaSkill?.studentScore).toBe(85);
      expect(javaSkill?.requiredScore).toBe(80);
    });

    it('3. Classifies Needs Improvement when 1–15 points below requirement', () => {
      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      // SQL: student has 65, required is 70 => gap is 5 points
      const sqlSkill = result.gapResult.skills.find((s) => s.skillName === 'SQL');
      expect(sqlSkill).toBeDefined();
      expect(sqlSkill?.classification).toBe('Needs Improvement');
      expect(sqlSkill?.gap).toBe(5);
    });

    it('4. Classifies Major Gap when >15 points below requirement', () => {
      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      // REST API: student has 50, required is 70 => gap is 20 points (>15)
      const restSkill = result.gapResult.skills.find((s) => s.skillName === 'REST API');
      expect(restSkill).toBeDefined();
      expect(restSkill?.classification).toBe('Major Gap');
      expect(restSkill?.gap).toBe(20);
    });

    it('5. Scores missing skills as 0 and classifies them accurately', () => {
      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      // Docker: not in student skills => studentScore is 0, required is 60 => gap is 60 points
      const dockerSkill = result.gapResult.skills.find((s) => s.skillName === 'Docker');
      expect(dockerSkill).toBeDefined();
      expect(dockerSkill?.studentScore).toBe(0);
      expect(dockerSkill?.gap).toBe(60);
      expect(dockerSkill?.classification).toBe('Major Gap');
    });

    it('6. Safely handles required score <= 0 as Strong with 0 gap', () => {
      const targetZeroReq: CareerTarget = {
        ...sampleTarget,
        requiredSkills: [{ skillName: 'Git', requiredScore: 0 }],
      };

      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        targetZeroReq,
        sampleResources,
        sampleOpportunities
      );

      expect(result.gapResult.skills[0].classification).toBe('Strong');
      expect(result.gapResult.skills[0].gap).toBe(0);
    });

    it('7. Handles empty requirements safely without divide-by-zero or crash', () => {
      const emptyTarget: CareerTarget = {
        ...sampleTarget,
        requiredSkills: [],
      };

      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        emptyTarget,
        sampleResources,
        sampleOpportunities
      );

      expect(result.readinessSummary.totalRequiredSkills).toBe(0);
      expect(result.readinessSummary.skillCoveragePercentage).toBe(100.0);
      expect(result.gapResult.skills.length).toBe(0);
    });

    it('8. Deduplicates student skills by taking highest score', () => {
      const studentWithDups: Student = {
        ...sampleStudent,
        skills: [
          { name: 'Java', score: 60 },
          { name: 'Java', score: 90 },
        ],
      };

      const result = CareerEngine.analyzeCareerFit(
        studentWithDups,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      const javaSkill = result.gapResult.skills.find((s) => s.skillName === 'Java');
      expect(javaSkill?.studentScore).toBe(90);
      expect(javaSkill?.classification).toBe('Strong');
    });
  });

  describe('Recommendation & Opportunity Integration', () => {
    it('9. Prioritizes Major Gaps as HIGH priority and Needs Improvement as MEDIUM', () => {
      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      const recommendations = result.recommendations.recommendations;
      expect(recommendations.length).toBe(3); // SQL, REST API, Docker (Java is Strong, excluded)

      const highPriority = recommendations.filter((r) => r.priority === 'HIGH');
      const mediumPriority = recommendations.filter((r) => r.priority === 'MEDIUM');

      expect(highPriority.length).toBe(2); // REST API (gap 20) and Docker (gap 60)
      expect(mediumPriority.length).toBe(1); // SQL (gap 5)
    });

    it('10. Curates only authentic learning resources without inventing missing ones', () => {
      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      const sqlGroup = result.recommendedResources.find((r) => r.skillName === 'SQL');
      expect(sqlGroup?.resources.length).toBe(1);
      expect(sqlGroup?.resources[0].id).toBe('res-sql-doc');

      // REST API has no available learning resource in sampleResources
      const restGroup = result.recommendedResources.find((r) => r.skillName === 'REST API');
      expect(restGroup?.resources.length).toBe(0);
    });

    it('11. Discovers only PUBLISHED opportunities matching the career target and applies 50/15/15/10/5/5 engine', () => {
      const result = CareerEngine.analyzeCareerFit(
        sampleStudent,
        sampleTarget,
        sampleResources,
        sampleOpportunities
      );

      // Only opp-backend-intern-1 is PUBLISHED and shares Java/SQL skills with the target
      expect(result.matchingOpportunities.length).toBe(1);
      expect(result.matchingOpportunities[0].opportunity.id).toBe('opp-backend-intern-1');
      expect(result.matchingOpportunities[0].matchResult.overallScore).toBeGreaterThan(0);
      expect(result.matchingOpportunities[0].matchResult.breakdown).toBeDefined();
    });
  });

  describe('Career Preference Multi-Target Exploration & Security', () => {
    it('12. Allows student to select and toggle multiple career targets', async () => {
      const pref1 = await CareerService.toggleCareerTargetPreference(
        sampleStudent.uid,
        'career-backend-test',
        { authUid: sampleStudent.uid, role: 'STUDENT' }
      );
      expect(pref1.selectedTargetIds).toContain('career-backend-test');

      const pref2 = await CareerService.toggleCareerTargetPreference(
        sampleStudent.uid,
        'career-cloud-devops',
        { authUid: sampleStudent.uid, role: 'STUDENT' }
      );
      expect(pref2.selectedTargetIds).toContain('career-backend-test');
      expect(pref2.selectedTargetIds).toContain('career-cloud-devops');

      // Toggling again removes the target
      const pref3 = await CareerService.toggleCareerTargetPreference(
        sampleStudent.uid,
        'career-backend-test',
        { authUid: sampleStudent.uid, role: 'STUDENT' }
      );
      expect(pref3.selectedTargetIds).not.toContain('career-backend-test');
      expect(pref3.selectedTargetIds).toContain('career-cloud-devops');
    });

    it('13. Blocks student from modifying another student career preferences', async () => {
      await expect(
        CareerService.toggleCareerTargetPreference(
          'stu-victim-02',
          'career-backend-test',
          { authUid: sampleStudent.uid, role: 'STUDENT' }
        )
      ).rejects.toThrow(/Unauthorized/);
    });

    it('14. Blocks student from reading another student career preferences', () => {
      expect(() =>
        CareerService.getStudentPreferences('stu-victim-02', {
          authUid: sampleStudent.uid,
          role: 'STUDENT',
        })
      ).toThrow(/Unauthorized/);
    });

    it('15. Selecting career target does NOT mutate student profile skills', async () => {
      const initialSkillsCount = sampleStudent.skills.length;
      await CareerService.toggleCareerTargetPreference(
        sampleStudent.uid,
        'career-backend-test',
        { authUid: sampleStudent.uid, role: 'STUDENT' }
      );

      // Student profile skills remain unchanged
      expect(sampleStudent.skills.length).toBe(initialSkillsCount);
      expect(sampleStudent.skills.some((s: { name: string }) => s.name === 'Docker')).toBe(false);
    });
  });
});

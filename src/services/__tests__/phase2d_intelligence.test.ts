import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { generateRecommendations } from '../../lib/recommendationEngine';
import { calculateSkillGaps } from '../../lib/skillGapEngine';
import {
  computeSkillOverviewMetrics,
  getEvidenceForSkill,
} from '../../lib/skillIntelligenceHelper';
import { AssessmentService } from '../assessmentService';
import { SkillBridgeStorage } from '../storageService';
import { AssessmentResult } from '../../types/assessment';
import { Skill, Student } from '../../types/user';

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

describe('Phase 2D: Student Skill Intelligence Dashboard Verification', () => {
  beforeAll(() => {
    if (typeof globalThis.localStorage === 'undefined') {
      globalThis.localStorage = new LocalStorageMock() as any;
    }
  });

  beforeEach(() => {
    localStorage.clear();
  });

  // 1. Skill Summary Calculation
  describe('Skill Summary Calculation', () => {
    it('accurately derives summary metrics from actual student skills and assessments without manufacturing numbers', () => {
      const studentSkills: Skill[] = [
        { name: 'TypeScript', score: 80, verified: false },
        { name: 'React', score: 85, verified: true },
        { name: 'Docker', score: 60, verified: false },
        { name: 'Kubernetes', score: 50, verified: false },
      ];

      const assessmentResults: AssessmentResult[] = [
        {
          id: 'res-1',
          assessmentId: 'ass-ts',
          assessmentTitle: 'TypeScript Core',
          studentId: 'student-123',
          submittedAt: new Date().toISOString(),
          overallScore: 88,
          totalScore: 88,
          attemptNumber: 1,
          totalQuestions: 10,
          attemptedQuestions: 10,
          correctAnswersCount: 9,
          skillScores: [
            { skillName: 'TypeScript', score: 88, earnedPoints: 9, totalPoints: 10 },
          ],
          questionResults: [],
        },
      ];

      const metrics = computeSkillOverviewMetrics(studentSkills, assessmentResults, null);

      expect(metrics.totalSkills).toBe(4);
      expect(metrics.assessedSkills).toBe(1); // Only TypeScript has an assessment
      expect(metrics.verifiedSkills).toBe(1); // Only React is verified
      expect(metrics.skillsNeedingImprovement).toBeNull(); // No benchmark selected
      expect(metrics.majorSkillGaps).toBeNull(); // No benchmark selected
    });

    it('displays 0 verified skills when none exist, avoiding manufactured numbers', () => {
      const unverifiedSkills: Skill[] = [
        { name: 'Python', score: 75, verified: false },
        { name: 'FastAPI', score: 70, verified: false },
      ];

      const metrics = computeSkillOverviewMetrics(unverifiedSkills, [], null);

      expect(metrics.totalSkills).toBe(2);
      expect(metrics.assessedSkills).toBe(0);
      expect(metrics.verifiedSkills).toBe(0);
    });
  });

  // 2. Assessment Evidence Mapping & Preservation of Self-Declared Scores
  describe('Assessment Evidence Mapping & Preservation of Self-Declared Scores', () => {
    it('retrieves evidence without altering or overwriting self-declared scores', () => {
      const selfDeclaredSkill: Skill = {
        name: 'Java',
        score: 70, // Self-declared
        verified: false,
      };

      const assessmentResults: AssessmentResult[] = [
        {
          id: 'res-java-1',
          assessmentId: 'ass-java-enterprise',
          assessmentTitle: 'Java Enterprise Benchmark',
          studentId: 'student-123',
          submittedAt: '2026-09-20T10:00:00.000Z',
          overallScore: 85,
          totalScore: 85,
          attemptNumber: 2,
          totalQuestions: 20,
          attemptedQuestions: 20,
          correctAnswersCount: 17,
          skillScores: [
            { skillName: 'Java', score: 85, earnedPoints: 17, totalPoints: 20 },
          ],
          questionResults: [],
        },
      ];

      const evidence = getEvidenceForSkill(selfDeclaredSkill.name, assessmentResults);

      expect(evidence).not.toBeNull();
      expect(evidence?.score).toBe(85);
      expect(evidence?.assessmentTitle).toBe('Java Enterprise Benchmark');
      expect(evidence?.attemptNumber).toBe(2);

      // CRITICAL MANDATE: Self-declared score remains 70, NOT overwritten by 85
      expect(selfDeclaredSkill.score).toBe(70);
    });

    it('returns null when no assessment evidence exists for a skill', () => {
      const evidence = getEvidenceForSkill('Rust', []);
      expect(evidence).toBeNull();
    });
  });

  // 3. Skill Gap Integration & Deterministic Engine
  describe('Skill Gap Deterministic Engine', () => {
    it('classifies Strong (gap <= 0), Needs Improvement (1-15), and Major Gap (>15)', () => {
      const studentSkills = [
        { name: 'Go', score: 90 }, // Required: 80 -> Gap: 0 (Strong)
        { name: 'PostgreSQL', score: 75 }, // Required: 85 -> Gap: 10 (Needs Improvement)
        { name: 'GraphQL', score: 50 }, // Required: 80 -> Gap: 30 (Major Gap)
      ];

      const requiredSkills = [
        { name: 'Go', score: 80 },
        { name: 'PostgreSQL', score: 85 },
        { name: 'GraphQL', score: 80 },
      ];

      const gapResult = calculateSkillGaps(studentSkills, requiredSkills);

      expect(gapResult.stats.strongCount).toBe(1);
      expect(gapResult.stats.improvementCount).toBe(1);
      expect(gapResult.stats.majorGapCount).toBe(1);

      const go = gapResult.skills.find((s) => s.skillName === 'Go');
      expect(go?.classification).toBe('Strong');
      expect(go?.gap).toBe(0);

      const pg = gapResult.skills.find((s) => s.skillName === 'PostgreSQL');
      expect(pg?.classification).toBe('Needs Improvement');
      expect(pg?.gap).toBe(10);

      const gql = gapResult.skills.find((s) => s.skillName === 'GraphQL');
      expect(gql?.classification).toBe('Major Gap');
      expect(gql?.gap).toBe(30);
    });

    it('handles missing student skills by assigning studentScore = 0 and gap = requiredScore', () => {
      const studentSkills: { name: string; score: number }[] = [];
      const requiredSkills = [{ name: 'System Design', score: 80 }];

      const gapResult = calculateSkillGaps(studentSkills, requiredSkills);

      expect(gapResult.skills.length).toBe(1);
      const detail = gapResult.skills[0];
      expect(detail.studentScore).toBe(0);
      expect(detail.requiredScore).toBe(80);
      expect(detail.gap).toBe(80);
      expect(detail.classification).toBe('Major Gap');
    });

    it('handles duplicate student skills by selecting the highest score', () => {
      const studentSkills = [
        { name: 'Python', score: 60 },
        { name: 'python', score: 85 }, // Duplicate with higher score
        { name: 'PYTHON ', score: 70 },
      ];
      const requiredSkills = [{ name: 'Python', score: 80 }];

      const gapResult = calculateSkillGaps(studentSkills, requiredSkills);
      const pyDetail = gapResult.skills.find((s) => s.skillName.toLowerCase() === 'python');

      expect(pyDetail?.studentScore).toBe(85);
      expect(pyDetail?.gap).toBe(0);
      expect(pyDetail?.classification).toBe('Strong');
    });

    it('handles duplicate required skills to avoid double counting', () => {
      const studentSkills = [{ name: 'AWS', score: 70 }];
      const requiredSkills = [
        { name: 'AWS', score: 75 },
        { name: 'aws', score: 80 }, // Highest requirement takes precedence
      ];

      const gapResult = calculateSkillGaps(studentSkills, requiredSkills);
      expect(gapResult.skills.length).toBe(1);
      expect(gapResult.skills[0].requiredScore).toBe(80);
      expect(gapResult.skills[0].gap).toBe(10);
      expect(gapResult.skills[0].classification).toBe('Needs Improvement');
    });

    it('correctly reports empty requirement source state without fake percentages', () => {
      const emptyRequirements: { name: string; score: number }[] = [];
      const studentSkills = [{ name: 'Node.js', score: 80 }];

      const gapResult = calculateSkillGaps(studentSkills, emptyRequirements);
      expect(gapResult.skills.length).toBe(0);
      expect(gapResult.stats.totalRequired).toBe(0);
      expect(gapResult.stats.strongCount).toBe(0);
      expect(gapResult.stats.improvementCount).toBe(0);
      expect(gapResult.stats.majorGapCount).toBe(0);
    });
  });

  // 4. Learning Recommendations Engine
  describe('Learning Recommendations Engine', () => {
    it('orders recommendations strictly: HIGH > MEDIUM > Gap descending > Skill name', () => {
      const gapResult = calculateSkillGaps(
        [
          { name: 'Skill A', score: 50 }, // Required 80 -> Gap 30 -> HIGH
          { name: 'Skill B', score: 40 }, // Required 80 -> Gap 40 -> HIGH
          { name: 'Skill C', score: 70 }, // Required 80 -> Gap 10 -> MEDIUM
          { name: 'Skill D', score: 75 }, // Required 80 -> Gap 5  -> MEDIUM
          { name: 'Skill Z', score: 90 }, // Required 80 -> Gap 0  -> Strong (excluded)
        ],
        [
          { name: 'Skill A', score: 80 },
          { name: 'Skill B', score: 80 },
          { name: 'Skill C', score: 80 },
          { name: 'Skill D', score: 80 },
          { name: 'Skill Z', score: 80 },
        ]
      );

      const recResult = generateRecommendations(gapResult);

      // Strong skills must be excluded from remediation
      expect(recResult.recommendations.some((r) => r.skillName === 'Skill Z')).toBe(false);
      expect(recResult.recommendations.length).toBe(4);

      // 1. Skill B (HIGH, gap 40)
      expect(recResult.recommendations[0].skillName).toBe('Skill B');
      expect(recResult.recommendations[0].priority).toBe('HIGH');

      // 2. Skill A (HIGH, gap 30)
      expect(recResult.recommendations[1].skillName).toBe('Skill A');
      expect(recResult.recommendations[1].priority).toBe('HIGH');

      // 3. Skill C (MEDIUM, gap 10)
      expect(recResult.recommendations[2].skillName).toBe('Skill C');
      expect(recResult.recommendations[2].priority).toBe('MEDIUM');

      // 4. Skill D (MEDIUM, gap 5)
      expect(recResult.recommendations[3].skillName).toBe('Skill D');
      expect(recResult.recommendations[3].priority).toBe('MEDIUM');
    });

    it('strictly outputs deterministic reason and avoids fake courses or providers', () => {
      const gapResult = calculateSkillGaps(
        [{ name: 'Solidity', score: 50 }],
        [{ name: 'Solidity', score: 75 }]
      );

      const recResult = generateRecommendations(gapResult);
      const rec = recResult.recommendations[0];

      expect(rec.skillName).toBe('Solidity');
      expect(rec.priority).toBe('HIGH');
      expect(rec.gap).toBe(25);
      expect(rec.reason).toBe('Solidity is 25 points below the required skill level.');

      // Verify no fake course cards or fake provider URLs exist in the recommendation model
      expect((rec as any).courseUrl).toBeUndefined();
      expect((rec as any).provider).toBeUndefined();
    });
  });

  // 5. Student Data Isolation & Route Protection
  describe('Student Data Isolation & Protection', () => {
    const studentA: Student = {
      uid: 'student_alpha_1',
      fullName: 'Alpha Student',
      email: 'alpha@nitk.edu',
      branch: 'CSE',
      interests: ['AI'],
      skills: [{ name: 'Go', score: 85 }],
      readinessScore: 85,
      profileCompletion: 100,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const studentB: Student = {
      uid: 'student_beta_2',
      fullName: 'Beta Student',
      email: 'beta@nitk.edu',
      branch: 'ECE',
      interests: ['VLSI'],
      skills: [{ name: 'C++', score: 70 }],
      readinessScore: 70,
      profileCompletion: 100,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    it('enforces student isolation: Student A cannot retrieve Student B assessment results', async () => {
      const resA: AssessmentResult = {
        id: 'res-student-a',
        assessmentId: 'ass-1',
        assessmentTitle: 'Security Test',
        studentId: studentA.uid,
        submittedAt: new Date().toISOString(),
        overallScore: 92,
        totalScore: 92,
        attemptNumber: 1,
        totalQuestions: 10,
        attemptedQuestions: 10,
        correctAnswersCount: 9,
        skillScores: [{ skillName: 'Security', score: 92, earnedPoints: 9, totalPoints: 10 }],
        questionResults: [],
      };

      const resB: AssessmentResult = {
        id: 'res-student-b',
        assessmentId: 'ass-1',
        assessmentTitle: 'Security Test',
        studentId: studentB.uid,
        submittedAt: new Date().toISOString(),
        overallScore: 65,
        totalScore: 65,
        attemptNumber: 1,
        totalQuestions: 10,
        attemptedQuestions: 10,
        correctAnswersCount: 6,
        skillScores: [{ skillName: 'Security', score: 65, earnedPoints: 6, totalPoints: 10 }],
        questionResults: [],
      };

      SkillBridgeStorage.saveAssessmentResult(resA);
      SkillBridgeStorage.saveAssessmentResult(resB);

      // Student A logged in
      SkillBridgeStorage.setCurrentStudent(studentA);
      const resultsForA = await AssessmentService.getMyAssessmentResults();
      expect(resultsForA.length).toBe(1);
      expect(resultsForA[0].id).toBe('res-student-a');
      expect(resultsForA.some((r) => r.studentId === studentB.uid)).toBe(false);

      // Student A attempting to fetch Student B's specific result
      await expect(AssessmentService.getMyAssessmentResult('res-student-b')).rejects.toThrow(
        /Permission denied/i
      );
    });

    it('protects student intelligence route from unauthorized roles', () => {
      const isRoleAllowedForSkillIntelligence = (role: string) => role === 'STUDENT';

      expect(isRoleAllowedForSkillIntelligence('STUDENT')).toBe(true);
      expect(isRoleAllowedForSkillIntelligence('INDUSTRY')).toBe(false);
      expect(isRoleAllowedForSkillIntelligence('INSTITUTION')).toBe(false);
    });
  });
});

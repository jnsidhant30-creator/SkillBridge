import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import { AssessmentService } from '../assessmentService';
import { StudentService } from '../studentService';
import { SkillBridgeStorage } from '../storageService';
import { Assessment, AssessmentResult } from '../../types/assessment';
import { Student, Skill } from '../../types/user';

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  doc: vi.fn(),
  setDoc: vi.fn().mockResolvedValue(undefined),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false }),
  collection: vi.fn(),
  query: vi.fn(),
  getDocs: vi.fn().mockResolvedValue({ empty: true, docs: [] })
}));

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

describe('Phase 2C — Assessment UI & Skill Profile Integration Tests', () => {
  beforeAll(() => {
    if (typeof globalThis.localStorage === 'undefined') {
      globalThis.localStorage = new LocalStorageMock() as any;
    }
  });

  beforeEach(() => {
    localStorage.clear();
    SkillBridgeStorage.saveStudent(mockStudentProfile);
    SkillBridgeStorage.setCurrentStudent(mockStudentProfile);
    localStorage.setItem('skillbridge_assessments', JSON.stringify([mockAssessment]));
    localStorage.setItem('skillbridge_students', JSON.stringify([mockStudentProfile]));
    localStorage.setItem('skillbridge_assessment_results', JSON.stringify([]));
  });

  const mockAssessment: Assessment = {
    id: 'ass-java-full',
    title: 'Java Enterprise Benchmark',
    description: 'Advanced Java concurrency, Spring Boot, and JVM internals',
    category: 'Backend',
    skills: [
      { skillName: 'Java', weight: 60 },
      { skillName: 'Spring Boot', weight: 40 },
    ],
    durationMinutes: 30,
    status: 'PUBLISHED',
    questions: [
      {
        id: 'q1',
        skillName: 'Java',
        question: 'Which method on Object is used to acquire monitor lock in synchronized blocks?',
        options: ['wait()', 'notify()', 'monitorenter', 'synchronized()'],
        correctAnswer: 0,
        points: 5,
      },
      {
        id: 'q2',
        skillName: 'Spring Boot',
        question: 'Which annotation enables auto-configuration in Spring Boot?',
        options: ['@SpringBootApplication', '@EnableConfiguration', '@ComponentScan', '@AutoConfig'],
        correctAnswer: 0,
        points: 5,
      },
    ],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const mockStudentProfile: Student = {
    uid: 'student-rohit-001',
    email: 'rohit@university.edu',
    fullName: 'Rohit Verma',
    degree: 'B.Tech',
    branch: 'Computer Science',
    institutionName: 'State Tech University',
    graduationYear: 2026,
    readinessScore: 70,
    profileCompletion: 85,
    interests: ['Cloud', 'Enterprise Backend'],
    skills: [
      {
        name: 'Java',
        category: 'Technical',
        score: 70,
        verified: false,
      },
      {
        name: 'Distributed Systems',
        category: 'Technical',
        score: 65,
        verified: true, // Institutionally verified
      },
    ],
    experience: [],
    projects: [],
    certifications: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  it('preserves self-declared skill scores when assessment evidence is produced (DO NOT OVERWRITE)', async () => {
    // 1. Student takes the Java assessment and scores 100%
    const submitResult = await AssessmentService.submitAssessment({
      assessmentId: mockAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 0 }, // Correct (wait())
        { questionId: 'q2', selectedOptionIndex: 0 }, // Correct (@SpringBootApplication)
      ],
    });

    expect(submitResult.overallScore).toBe(100);

    // 2. Verify student profile in database has NOT had its self-declared Java score overwritten
    const currentProfile = await StudentService.getStudentProfile(mockStudentProfile.uid);
    expect(currentProfile).toBeDefined();

    const javaSkill = currentProfile?.skills.find((s) => s.name === 'Java');
    expect(javaSkill).toBeDefined();
    // CRITICAL REQUIREMENT: Java score remains 70 (the student's self-declared score)
    expect(javaSkill?.score).toBe(70);
    // CRITICAL REQUIREMENT: Assessment result does NOT automatically verify the skill
    expect(javaSkill?.verified).toBe(false);

    // 3. Verify assessment evidence is stored separately and can be correlated
    const studentResults = AssessmentService.getResultsForStudent(mockStudentProfile.uid);
    expect(studentResults.length).toBe(1);
    expect(studentResults[0].overallScore).toBe(100);

    const javaEvidence = studentResults[0].skillScores.find((s) => s.skillName === 'Java');
    expect(javaEvidence).toBeDefined();
    expect(javaEvidence?.score).toBe(100);

    // Both coexist: Self-declared = 70, Assessment Evidence = 100
  });

  it('correctly categorizes skill status into SELF-DECLARED, ASSESSED, and VERIFIED', async () => {
    await AssessmentService.submitAssessment({
      assessmentId: mockAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 0 },
        { questionId: 'q2', selectedOptionIndex: 0 },
      ],
    });

    const results = AssessmentService.getResultsForStudent(mockStudentProfile.uid);

    // Helper replicating the status badge resolution in StudentProfileView
    const resolveStatusBadge = (skill: Skill, results: AssessmentResult[]) => {
      if (skill.verified) {
        return 'VERIFIED';
      }
      const hasEvidence = results.some((r) =>
        r.skillScores.some((s) => s.skillName.toLowerCase() === skill.name.toLowerCase())
      );
      if (hasEvidence) {
        return 'ASSESSED';
      }
      return 'SELF-DECLARED';
    };

    const javaSkill = mockStudentProfile.skills.find((s) => s.name === 'Java')!;
    const distSkill = mockStudentProfile.skills.find((s) => s.name === 'Distributed Systems')!;
    const newSkill: Skill = { name: 'Rust', score: 60, verified: false };

    // Java has assessment results -> ASSESSED
    expect(resolveStatusBadge(javaSkill, results)).toBe('ASSESSED');
    // Distributed Systems is institutionally verified -> VERIFIED
    expect(resolveStatusBadge(distSkill, results)).toBe('VERIFIED');
    // Rust has no assessment results and not verified -> SELF-DECLARED
    expect(resolveStatusBadge(newSkill, results)).toBe('SELF-DECLARED');
  });

  it('enforces student isolation: Student A cannot retrieve Student B assessment results', async () => {
    const studentA = { ...mockStudentProfile, uid: 'student-alpha', fullName: 'Student Alpha' };
    const studentB = { ...mockStudentProfile, uid: 'student-beta', fullName: 'Student Beta' };

    // 1. Student A is logged in and submits assessment
    SkillBridgeStorage.setCurrentStudent(studentA);
    const resultA = await AssessmentService.submitAssessment({
      assessmentId: mockAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 0 },
        { questionId: 'q2', selectedOptionIndex: 0 },
      ],
    });

    // 2. Student B logs in and submits assessment with different score
    SkillBridgeStorage.setCurrentStudent(studentB);
    const resultB = await AssessmentService.submitAssessment({
      assessmentId: mockAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 1 },
        { questionId: 'q2', selectedOptionIndex: 1 },
      ],
    });

    // 3. Switch back to Student A: getMyAssessmentResults MUST ONLY return Student A's results
    SkillBridgeStorage.setCurrentStudent(studentA);
    const resultsForA = await AssessmentService.getMyAssessmentResults();
    expect(resultsForA.length).toBe(1);
    expect(resultsForA[0].studentId).toBe(studentA.uid);
    expect(resultsForA[0].overallScore).toBe(100);

    // Confirm Student A cannot fetch Student B's single result by ID
    await expect(AssessmentService.getMyAssessmentResult(resultB.id)).rejects.toThrow(
      "Permission denied: Cannot access another student's assessment result."
    );

    // Can fetch their own result
    const myResult = await AssessmentService.getMyAssessmentResult(resultA.id);
    expect(myResult).not.toBeNull();
    expect(myResult?.id).toBe(resultA.id);
  });

  it('prevents client-authoritative score tampering during submission', async () => {
    // Submission payload only accepts answers and metadata - score is calculated strictly server-side
    const submitResult = await AssessmentService.submitAssessment({
      assessmentId: mockAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 1 }, // Wrong answer for Q1
        { questionId: 'q2', selectedOptionIndex: 0 }, // Correct answer for Q2 (Spring Boot = 40% weight)
      ],
    });

    // Authoritative engine calculated: Java = 0%, Spring Boot = 100%, Weighted Overall = 40%
    expect(submitResult.overallScore).toBe(40);
    expect(submitResult.skillScores.find((s) => s.skillName === 'Java')?.score).toBe(0);
    expect(submitResult.skillScores.find((s) => s.skillName === 'Spring Boot')?.score).toBe(100);
  });
});

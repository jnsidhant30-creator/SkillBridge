import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import { AssessmentService } from '../assessmentService';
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
import { Assessment } from '../../types/assessment';
import { Student } from '../../types/user';

// In-memory mock for localStorage in Node/Vitest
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

describe('AssessmentService Phase 2B Tests', () => {
  beforeAll(() => {
    if (typeof globalThis.localStorage === 'undefined') {
      globalThis.localStorage = new LocalStorageMock() as any;
    }
  });
  const mockStudent: Student = {
    uid: 'test-student-456',
    email: 'student456@nitk.edu.in',
    fullName: 'Ananya Sharma',
    degree: 'B.Tech',
    branch: 'Computer Science',
    institutionName: 'NIT Karnataka',
    graduationYear: 2027,
    readinessScore: 65,
    profileCompletion: 80,
    interests: ['AI', 'Backend'],
    skills: [
      {
        name: 'Python',
        category: 'Technical',
        score: 75,
        verified: false,
      },
    ],
    experience: [],
    projects: [],
    certifications: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const mockPublishedAssessment: Assessment = {
    id: 'test-ass-pub',
    title: 'Python Core & Async',
    description: 'Testing Python core and async principles',
    category: 'Backend',
    skills: [
      { skillName: 'Python', weight: 100 },
    ],
    durationMinutes: 15,
    status: 'PUBLISHED',
    questions: [
      {
        id: 'q1',
        skillName: 'Python',
        question: 'Which keyword defines a coroutine in Python 3.5+?',
        options: ['def async', 'async def', 'coroutine def', 'await def'],
        correctAnswer: 1,
        points: 5,
      },
      {
        id: 'q2',
        skillName: 'Python',
        question: 'What is the default return value of a function without a return statement?',
        options: ['null', '0', 'None', 'undefined'],
        correctAnswer: 2,
        points: 5,
      },
    ],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const mockDraftAssessment: Assessment = {
    id: 'test-ass-draft',
    title: 'Draft Assessment',
    description: 'Not published yet',
    category: 'Draft',
    skills: [{ skillName: 'Python', weight: 100 }],
    durationMinutes: 10,
    status: 'DRAFT',
    questions: [
      {
        id: 'dq1',
        skillName: 'Python',
        question: 'Draft question?',
        options: ['A', 'B'],
        correctAnswer: 0,
        points: 5,
      },
    ],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  beforeEach(() => {
    localStorage.clear();
    // Seed student into storage
    SkillBridgeStorage.saveStudent(mockStudent);
    SkillBridgeStorage.setCurrentStudent(mockStudent);

    // Seed assessments into storage
    const currentAssessments = SkillBridgeStorage.getAssessments();
    const updated = [
      mockPublishedAssessment,
      mockDraftAssessment,
      ...currentAssessments.filter(
        (a) => a.id !== mockPublishedAssessment.id && a.id !== mockDraftAssessment.id
      ),
    ];
    localStorage.setItem('skillbridge_assessments', JSON.stringify(updated));
    localStorage.setItem('skillbridge_assessment_results', JSON.stringify([]));
  });

  it('retrieves published assessments without leaking answer keys to client', async () => {
    const published = await AssessmentService.getPublishedAssessments();
    expect(published.length).toBeGreaterThanOrEqual(1);

    const target = published.find((a) => a.id === mockPublishedAssessment.id);
    expect(target).toBeDefined();
    expect(target?.status).toBe('PUBLISHED');

    // CRITICAL: Answer keys MUST NOT exist in client assessment objects
    target?.questions.forEach((q) => {
      expect((q as any).correctAnswer).toBeUndefined();
      expect((q as any).correctOptionIndex).toBeUndefined();
    });

    // Drafts must NOT be included in published list
    const draftFound = published.find((a) => a.id === mockDraftAssessment.id);
    expect(draftFound).toBeUndefined();
  });

  it('retrieves single published assessment with answer keys stripped', async () => {
    const assessment = await AssessmentService.getPublishedAssessment(mockPublishedAssessment.id);
    expect(assessment).not.toBeNull();
    expect(assessment?.id).toBe(mockPublishedAssessment.id);

    assessment?.questions.forEach((q) => {
      expect((q as any).correctAnswer).toBeUndefined();
      expect((q as any).correctOptionIndex).toBeUndefined();
    });
  });

  it('returns null when querying draft or archived assessment through getPublishedAssessment', async () => {
    const draftResult = await AssessmentService.getPublishedAssessment(mockDraftAssessment.id);
    expect(draftResult).toBeNull();
  });

  it('submits assessment answers and deterministically scores results', async () => {
    const submission = {
      assessmentId: mockPublishedAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 1 }, // Correct (5 pts)
        { questionId: 'q2', selectedOptionIndex: 0 }, // Incorrect (0 pts)
      ],
    };

    const result = await AssessmentService.submitAssessment(submission);

    expect(result).toBeDefined();
    expect(result.studentId).toBe(mockStudent.uid);
    expect(result.assessmentId).toBe(mockPublishedAssessment.id);
    expect(result.attemptNumber).toBe(1);
    expect(result.overallScore).toBe(50); // 5 of 10 points = 50%
    expect(result.correctAnswersCount).toBe(1);
    expect(result.attemptedQuestions).toBe(2);
    expect(result.totalQuestions).toBe(2);

    // Post-submission feedback includes question-level results
    expect(result.questionResults).toHaveLength(2);
    expect(result.questionResults[0].isCorrect).toBe(true);
    expect(result.questionResults[1].isCorrect).toBe(false);
  });

  it('correctly increments attemptNumber across subsequent attempts', async () => {
    const submission1 = {
      assessmentId: mockPublishedAssessment.id,
      answers: [{ questionId: 'q1', selectedOptionIndex: 1 }],
    };

    const result1 = await AssessmentService.submitAssessment(submission1);
    expect(result1.attemptNumber).toBe(1);

    const submission2 = {
      assessmentId: mockPublishedAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 1 },
        { questionId: 'q2', selectedOptionIndex: 2 },
      ],
    };

    const result2 = await AssessmentService.submitAssessment(submission2);
    expect(result2.attemptNumber).toBe(2);
    expect(result2.overallScore).toBe(100);
  });

  it('strictly does NOT mark student skills as verified: true after assessment submission', async () => {
    const submission = {
      assessmentId: mockPublishedAssessment.id,
      answers: [
        { questionId: 'q1', selectedOptionIndex: 1 },
        { questionId: 'q2', selectedOptionIndex: 2 },
      ],
    };

    await AssessmentService.submitAssessment(submission);

    const studentAfter = SkillBridgeStorage.getCurrentStudent();
    expect(studentAfter).toBeDefined();

    // Student skills must NOT have verified automatically set to true
    studentAfter?.skills.forEach((s) => {
      expect(s.verified).toBe(false);
    });
  });

  it('rejects submissions for draft or archived assessments', async () => {
    const submission = {
      assessmentId: mockDraftAssessment.id,
      answers: [{ questionId: 'dq1', selectedOptionIndex: 0 }],
    };

    await expect(AssessmentService.submitAssessment(submission)).rejects.toThrow(
      'Cannot submit answers for an unpublished or archived assessment.'
    );
  });

  it('returns only the authenticated student results and enforces isolation', async () => {
    // Submit 1 result for current student
    await AssessmentService.submitAssessment({
      assessmentId: mockPublishedAssessment.id,
      answers: [{ questionId: 'q1', selectedOptionIndex: 1 }],
    });

    // Manually inject a result belonging to another student
    const foreignResult = {
      id: 'res-other-student',
      assessmentId: mockPublishedAssessment.id,
      assessmentTitle: 'Other Test',
      studentId: 'foreign-student-999',
      studentName: 'Foreign User',
      overallScore: 90,
      totalScore: 90,
      skillScores: [],
      questionResults: [],
      attemptNumber: 1,
      totalQuestions: 1,
      attemptedQuestions: 1,
      correctAnswersCount: 1,
      submittedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    SkillBridgeStorage.saveAssessmentResult(foreignResult);

    // getMyAssessmentResults must ONLY return results for mockStudent.uid
    const myResults = await AssessmentService.getMyAssessmentResults();
    expect(myResults.every((r) => r.studentId === mockStudent.uid)).toBe(true);
    expect(myResults.some((r) => r.id === 'res-other-student')).toBe(false);

    // getMyAssessmentResult must reject access to foreign student's result
    await expect(
      AssessmentService.getMyAssessmentResult('res-other-student')
    ).rejects.toThrow("Permission denied: Cannot access another student's assessment result.");
  });
});

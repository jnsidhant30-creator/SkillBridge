import { describe, expect, it } from 'vitest';
import {
  calculateAssessmentResult,
  evaluateAssessment,
  stripAnswerKeys,
} from '../assessmentEngine';
import { Assessment } from '../../types/assessment';

const mockAssessment: Assessment = {
  id: 'ass-1',
  title: 'Java Fundamentals',
  description: 'Core concepts, OOP, Collections',
  category: 'Backend',
  skills: [
    { skillName: 'Java', weight: 60 },
    { skillName: 'OOP', weight: 40 },
  ],
  skillIds: ['skill-java', 'skill-oop'],
  skillsCovered: ['Java', 'OOP'],
  durationMinutes: 30,
  passingScore: 70,
  status: 'PUBLISHED',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  questions: [
    {
      id: 'q1',
      skillId: 'skill-java',
      skillName: 'Java',
      question: 'Which collection does not allow duplicates?',
      options: ['List', 'Set', 'Map', 'Vector'],
      correctAnswer: 1,
      correctOptionIndex: 1,
      points: 5,
    },
    {
      id: 'q2',
      skillId: 'skill-java',
      skillName: 'Java',
      question: 'Which keyword prevents inheritance?',
      options: ['static', 'final', 'const', 'abstract'],
      correctAnswer: 1,
      correctOptionIndex: 1,
      points: 5,
    },
    {
      id: 'q3',
      skillId: 'skill-oop',
      skillName: 'OOP',
      question: 'What principle is achieved by private fields with getters/setters?',
      options: ['Polymorphism', 'Encapsulation', 'Inheritance', 'Abstraction'],
      correctAnswer: 1,
      correctOptionIndex: 1,
      points: 10,
    },
  ],
};

describe('AssessmentEngine (Pure Deterministic Engine)', () => {
  it('grades 100% when all answers are correct', () => {
    const result = evaluateAssessment(
      mockAssessment,
      [
        { questionId: 'q1', selectedOptionIndex: 1 },
        { questionId: 'q2', selectedOptionIndex: 1 },
        { questionId: 'q3', selectedOptionIndex: 1 },
      ],
      'stu-1',
      'Siddhant Jain'
    );
    expect(result.overallScore).toBe(100);
    expect(result.totalScore).toBe(100);
    expect(result.correctAnswersCount).toBe(3);
    expect(result.skillScores.find((s) => s.skillName === 'Java')?.score).toBe(100);
    expect(result.skillScores.find((s) => s.skillName === 'OOP')?.score).toBe(100);
  });

  it('grades partial score with skill weights deterministically', () => {
    // Java (60% weight): 1 of 2 correct (5/10 pts = 50%) -> 50 * 0.6 = 30
    // OOP (40% weight): 1 of 1 correct (10/10 pts = 100%) -> 100 * 0.4 = 40
    // Weighted overallScore = 70%
    const result = evaluateAssessment(
      mockAssessment,
      [
        { questionId: 'q1', selectedOptionIndex: 1 }, // correct (5 pts)
        { questionId: 'q2', selectedOptionIndex: 0 }, // wrong (0 pts)
        { questionId: 'q3', selectedOptionIndex: 1 }, // correct (10 pts)
      ],
      'stu-1'
    );
    expect(result.overallScore).toBe(70);
    expect(result.correctAnswersCount).toBe(2);
    expect(result.attemptedQuestions).toBe(3);
    expect(result.skillScores.find((s) => s.skillName === 'Java')?.score).toBe(50);
    expect(result.skillScores.find((s) => s.skillName === 'OOP')?.score).toBe(100);
  });

  it('handles unweighted fallback when skill weights are missing or zero', () => {
    const unweightedAssessment: Assessment = {
      ...mockAssessment,
      skills: [
        { skillName: 'Java', weight: 0 },
        { skillName: 'OOP', weight: 0 },
      ],
    };

    // 5 earned out of 20 total points = 25%
    const result = evaluateAssessment(
      unweightedAssessment,
      [
        { questionId: 'q1', selectedOptionIndex: 1 },
        { questionId: 'q2', selectedOptionIndex: 0 },
        { questionId: 'q3', selectedOptionIndex: 0 },
      ],
      'stu-1'
    );
    expect(result.overallScore).toBe(25);
    expect(result.correctAnswersCount).toBe(1);
  });

  it('handles 0% score when all answers are incorrect or unattempted', () => {
    const result = evaluateAssessment(
      mockAssessment,
      [
        { questionId: 'q1', selectedOptionIndex: 0 },
        { questionId: 'q2', selectedOptionIndex: 3 },
      ],
      'stu-1'
    );
    expect(result.overallScore).toBe(0);
    expect(result.correctAnswersCount).toBe(0);
    expect(result.attemptedQuestions).toBe(2);
  });

  it('safely handles empty questions array without dividing by zero', () => {
    const emptyAssessment: Assessment = {
      ...mockAssessment,
      questions: [],
    };

    const result = evaluateAssessment(emptyAssessment, [], 'stu-1');
    expect(result.overallScore).toBe(0);
    expect(result.totalQuestions).toBe(0);
    expect(result.skillScores).toEqual([]);
    expect(result.questionResults).toEqual([]);
  });

  it('safely handles malformed answers or missing fields', () => {
    const result = evaluateAssessment(
      mockAssessment,
      [
        { questionId: 'non-existent', selectedOptionIndex: 1 },
        { questionId: 'q1', selectedOptionIndex: -1 }, // invalid option
        { questionId: 'q2', selectedOptionIndex: 99 }, // out of bounds
      ],
      'stu-1'
    );
    expect(result.overallScore).toBe(0);
    expect(result.correctAnswersCount).toBe(0);
    expect(result.attemptedQuestions).toBe(0);
  });

  it('deduplicates submissions for the same question using the latest answer', () => {
    const result = evaluateAssessment(
      mockAssessment,
      [
        { questionId: 'q1', selectedOptionIndex: 0 }, // first wrong
        { questionId: 'q1', selectedOptionIndex: 1 }, // updated correct
      ],
      'stu-1'
    );
    const q1Result = result.questionResults.find((qr) => qr.questionId === 'q1');
    expect(q1Result?.isCorrect).toBe(true);
    expect(q1Result?.selectedAnswer).toBe(1);
  });

  it('clamps scores strictly within 0 and 100', () => {
    const result = evaluateAssessment(
      mockAssessment,
      [{ questionId: 'q1', selectedOptionIndex: 1 }],
      'stu-1'
    );
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
  });

  it('stripAnswerKeys strips correctAnswer and correctOptionIndex from questions', () => {
    const clientSafe = stripAnswerKeys(mockAssessment);
    expect(clientSafe.id).toBe(mockAssessment.id);
    expect(clientSafe.questions.length).toBe(mockAssessment.questions.length);

    clientSafe.questions.forEach((q) => {
      expect((q as any).correctAnswer).toBeUndefined();
      expect((q as any).correctOptionIndex).toBeUndefined();
      expect(q.id).toBeDefined();
      expect(q.question).toBeDefined();
      expect(q.options).toBeDefined();
      expect(q.skillName).toBeDefined();
      expect(q.points).toBeGreaterThanOrEqual(1);
    });
  });

  it('backwards compatibility alias calculateAssessmentResult functions identically', () => {
    const res = calculateAssessmentResult(
      mockAssessment,
      [{ questionId: 'q1', selectedOptionIndex: 1 }],
      'stu-1'
    );
    expect(res.studentId).toBe('stu-1');
    expect(res.totalScore).toBeDefined();
    expect(res.questionResults.length).toBe(3);
  });
});

export type AssessmentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface AssessmentSkillWeight {
  skillName: string;
  weight: number;
}

export interface AssessmentQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number; // 0-based index of correct option
  correctOptionIndex?: number; // backwards compatibility alias
  skillId?: string;
  skillName: string;
  points: number;
  explanation?: string;
}

/**
 * Client-safe question payload.
 * Students must NEVER receive correctAnswer or correctOptionIndex before submission.
 */
export interface ClientAssessmentQuestion {
  id: string;
  question: string;
  options: string[];
  skillName: string;
  points: number;
}

export interface Assessment {
  id: string;
  title: string;
  description: string;
  instructions?: string;
  category?: string;
  skills: AssessmentSkillWeight[];
  skillIds?: string[];
  skillsCovered?: string[];
  questions: AssessmentQuestion[];
  durationMinutes: number;
  passingScore?: number;
  status: AssessmentStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Client-safe assessment payload stripped of all answer keys.
 */
export type ClientAssessment = Omit<Assessment, 'questions'> & {
  questions: ClientAssessmentQuestion[];
};

export interface QuestionResult {
  questionId: string;
  skillName: string;
  selectedAnswer: number;
  isCorrect: boolean;
  pointsEarned: number;
  pointsPossible: number;
}

export interface SkillScoreSummary {
  skillName: string;
  score: number; // 0 - 100
  earnedPoints: number;
  totalPoints: number;
  weight?: number;
  skillId?: string;
}

export type SkillScoreRecord = SkillScoreSummary;

export interface AssessmentResult {
  id: string;
  assessmentId: string;
  assessmentTitle?: string;
  studentId: string;
  studentName?: string;
  submittedAt: string;
  overallScore: number; // 0 - 100
  totalScore: number; // alias for backwards compatibility
  skillScores: SkillScoreSummary[];
  questionResults: QuestionResult[];
  attemptNumber: number;
  totalQuestions: number;
  attemptedQuestions: number;
  correctAnswersCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AnswerSubmission {
  questionId: string;
  selectedOptionIndex: number;
  selectedAnswer?: number;
}

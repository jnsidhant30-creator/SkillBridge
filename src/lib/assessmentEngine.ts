import {
  AnswerSubmission,
  Assessment,
  AssessmentResult,
  ClientAssessment,
  ClientAssessmentQuestion,
  QuestionResult,
  SkillScoreSummary,
} from '../types/assessment';

/**
 * PURE UTILITY: Strips answer keys from an Assessment to create a client-safe payload.
 * Students must NEVER receive correctAnswer or correctOptionIndex before submission.
 */
export function stripAnswerKeys(assessment: Assessment): ClientAssessment {
  const safeQuestions: ClientAssessmentQuestion[] = (assessment.questions || []).map((q) => ({
    id: q.id,
    question: q.question,
    options: [...(q.options || [])],
    skillName: q.skillName,
    points: Math.max(0, Number(q.points) || 1),
  }));

  return {
    id: assessment.id,
    title: assessment.title,
    description: assessment.description,
    instructions: assessment.instructions,
    category: assessment.category,
    skills: assessment.skills ? assessment.skills.map((s) => ({ ...s })) : [],
    skillIds: assessment.skillIds ? [...assessment.skillIds] : undefined,
    skillsCovered: assessment.skillsCovered ? [...assessment.skillsCovered] : undefined,
    durationMinutes: assessment.durationMinutes,
    passingScore: assessment.passingScore,
    status: assessment.status,
    createdAt: assessment.createdAt,
    updatedAt: assessment.updatedAt,
    questions: safeQuestions,
  };
}

/**
 * PURE ENGINE: Evaluates a candidate's submitted answers against the authoritative assessment.
 * Fully deterministic, zero side-effects, zero network/Firebase/AI dependencies.
 */
export function evaluateAssessment(
  assessment: Assessment,
  submissions: AnswerSubmission[],
  studentId: string,
  studentName?: string,
  attemptNumber: number = 1
): AssessmentResult {
  const safeQuestions = assessment.questions || [];
  const safeSubmissions = submissions || [];

  // Map submissions by questionId (last submission wins if duplicates provided)
  const submissionMap = new Map<string, number>();
  for (const sub of safeSubmissions) {
    if (sub && typeof sub.questionId === 'string') {
      const optionIndex = sub.selectedAnswer !== undefined ? sub.selectedAnswer : sub.selectedOptionIndex;
      if (typeof optionIndex === 'number' && !Number.isNaN(optionIndex)) {
        submissionMap.set(sub.questionId, optionIndex);
      }
    }
  }

  // Track per-skill points
  const skillPointsMap = new Map<
    string,
    { skillName: string; earned: number; total: number }
  >();

  const questionResults: QuestionResult[] = [];
  let totalEarnedPoints = 0;
  let totalPossiblePoints = 0;
  let correctCount = 0;
  let attemptedCount = 0;

  for (const q of safeQuestions) {
    const pointsPossible = Math.max(0, Number(q.points) || 1);
    totalPossiblePoints += pointsPossible;

    // Normalize skill name
    const skillName = (q.skillName || 'General').trim();
    if (!skillPointsMap.has(skillName)) {
      skillPointsMap.set(skillName, { skillName, earned: 0, total: 0 });
    }
    skillPointsMap.get(skillName)!.total += pointsPossible;

    const authoritativeAnswer =
      q.correctAnswer !== undefined
        ? q.correctAnswer
        : q.correctOptionIndex !== undefined
        ? q.correctOptionIndex
        : -1;

    const selectedAnswer = submissionMap.has(q.id) ? submissionMap.get(q.id)! : -1;
    const isAttempted = selectedAnswer >= 0 && selectedAnswer < (q.options?.length || 0);

    if (isAttempted) {
      attemptedCount++;
    }

    const isCorrect = isAttempted && selectedAnswer === authoritativeAnswer;
    const pointsEarned = isCorrect ? pointsPossible : 0;

    if (isCorrect) {
      correctCount++;
      totalEarnedPoints += pointsEarned;
      skillPointsMap.get(skillName)!.earned += pointsEarned;
    }

    questionResults.push({
      questionId: q.id,
      skillName,
      selectedAnswer,
      isCorrect,
      pointsEarned,
      pointsPossible,
    });
  }

  // Calculate skill-level score summaries
  // Map any weights from assessment.skills
  const weightMap = new Map<string, number>();
  if (Array.isArray(assessment.skills)) {
    for (const sw of assessment.skills) {
      if (sw && sw.skillName && typeof sw.weight === 'number' && sw.weight > 0) {
        weightMap.set(sw.skillName.trim().toLowerCase(), sw.weight);
      }
    }
  }

  const skillScores: SkillScoreSummary[] = Array.from(skillPointsMap.values()).map((data) => {
    const rawScore = data.total > 0 ? (data.earned / data.total) * 100 : 0;
    const score = Number(Math.min(100, Math.max(0, rawScore)).toFixed(2));
    const weight = weightMap.get(data.skillName.toLowerCase());

    return {
      skillName: data.skillName,
      score,
      earnedPoints: data.earned,
      totalPoints: data.total,
      weight,
      skillId: data.skillName.toLowerCase().replace(/\s+/g, '-'),
    };
  });

  // Calculate overall score (weighted if valid skill weights exist and sum > 0)
  let overallScore = 0;
  let totalValidWeight = 0;
  let weightedScoreSum = 0;

  for (const s of skillScores) {
    if (s.weight && s.weight > 0) {
      totalValidWeight += s.weight;
      weightedScoreSum += s.score * s.weight;
    }
  }

  if (totalValidWeight > 0) {
    overallScore = Number((weightedScoreSum / totalValidWeight).toFixed(2));
  } else if (totalPossiblePoints > 0) {
    overallScore = Number(((totalEarnedPoints / totalPossiblePoints) * 100).toFixed(2));
  } else {
    overallScore = 0;
  }

  // Clamp overall score strictly between 0 and 100
  overallScore = Math.min(100, Math.max(0, overallScore));

  const nowIso = new Date().toISOString();
  const resultId = `res_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  return {
    id: resultId,
    assessmentId: assessment.id,
    assessmentTitle: assessment.title,
    studentId,
    studentName,
    submittedAt: nowIso,
    overallScore,
    totalScore: overallScore, // alias for backwards compatibility
    skillScores,
    questionResults,
    attemptNumber: Math.max(1, attemptNumber),
    totalQuestions: safeQuestions.length,
    attemptedQuestions: attemptedCount,
    correctAnswersCount: correctCount,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Backwards compatibility alias for calculateAssessmentResult
 */
export function calculateAssessmentResult(
  assessment: Assessment,
  submissions: AnswerSubmission[],
  studentId: string,
  studentName?: string
): AssessmentResult {
  return evaluateAssessment(assessment, submissions, studentId, studentName, 1);
}

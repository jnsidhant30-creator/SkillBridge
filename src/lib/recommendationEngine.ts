import {
  LearningRecommendation,
  LearningRecommendationResult,
  RecommendationPriority,
  SkillGapResult,
} from '../types/matching';

/**
 * Deterministic Engine to generate learning priorities from skill gaps.
 */
export function generateRecommendations(
  gapResult: SkillGapResult
): LearningRecommendationResult {
  const priorityWeight: Record<RecommendationPriority, number> = {
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
  };

  // Filter out Strong skills - they don't need remediation
  const actionableGaps = (gapResult.skills || []).filter(
    (s) => s.classification !== 'Strong'
  );

  const recommendations: LearningRecommendation[] = actionableGaps.map(
    (gap) => {
      const priority: RecommendationPriority =
        gap.classification === 'Major Gap' ? 'HIGH' : 'MEDIUM';

      return {
        skillName: gap.skillName,
        classification: gap.classification,
        priority,
        studentScore: gap.studentScore,
        requiredScore: gap.requiredScore,
        gap: gap.gap,
        reason: `${gap.skillName} is ${gap.gap} point${
          gap.gap === 1 ? '' : 's'
        } below the required skill level.`,
      };
    }
  );

  // Deterministic Sorting:
  // 1. Priority (HIGH > MEDIUM)
  // 2. Larger Gap First
  // 3. Alphabetical tie-breaker
  recommendations.sort((a, b) => {
    if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
      return priorityWeight[b.priority] - priorityWeight[a.priority];
    }
    if (b.gap !== a.gap) {
      return b.gap - a.gap;
    }
    return a.skillName.localeCompare(b.skillName);
  });

  return {
    recommendations,
    totalRecommendations: recommendations.length,
    highPriorityCount: recommendations.filter((r) => r.priority === 'HIGH').length,
    mediumPriorityCount: recommendations.filter((r) => r.priority === 'MEDIUM')
      .length,
  };
}

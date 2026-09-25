import {
  SkillGapClassification,
  SkillGapDetail,
  SkillGapResult,
} from '../types/matching';

const normalize = (name: string): string => name.trim().toLowerCase();

/**
 * Classifies a gap based on frozen business rules:
 * - gap <= 0: Strong
 * - gap <= 15: Needs Improvement
 * - gap > 15: Major Gap
 */
const classify = (gap: number): SkillGapClassification => {
  if (gap <= 0) return 'Strong';
  if (gap <= 15) return 'Needs Improvement';
  return 'Major Gap';
};

/**
 * Deterministic Engine to calculate gaps between student skills and requirements.
 */
export function calculateSkillGaps(
  studentSkills: { name: string; score: number }[],
  requiredSkills: { name: string; score: number }[]
): SkillGapResult {
  // Map student skills by normalized name, keeping the highest score for duplicates
  const studentMap: Record<string, number> = (studentSkills || []).reduce(
    (acc, skill) => {
      const key = normalize(skill.name);
      acc[key] = Math.max(acc[key] || 0, skill.score);
      return acc;
    },
    {} as Record<string, number>
  );

  // Deduplicate requirements by normalized name, keeping the highest required score
  const uniqueRequirements: Record<string, { name: string; score: number }> = (
    requiredSkills || []
  ).reduce((acc, skill) => {
    const key = normalize(skill.name);
    if (!acc[key] || skill.score > acc[key].score) {
      acc[key] = { name: skill.name.trim(), score: skill.score };
    }
    return acc;
  }, {} as Record<string, { name: string; score: number }>);

  const allDetails: SkillGapDetail[] = Object.values(uniqueRequirements).map(
    (req) => {
      const normName = normalize(req.name);
      const studentScore = studentMap[normName] || 0;

      // Handle invalid / non-positive required scores safely
      const effectiveRequired = req.score <= 0 ? 0 : req.score;

      // Never return negative gaps
      const gap = Math.max(effectiveRequired - studentScore, 0);

      return {
        skillName: req.name,
        studentScore,
        requiredScore: effectiveRequired,
        gap,
        classification: classify(gap),
      };
    }
  );

  const strongSkills = allDetails.filter((d) => d.classification === 'Strong');
  const improvementSkills = allDetails.filter(
    (d) => d.classification === 'Needs Improvement'
  );
  const majorGapSkills = allDetails.filter(
    (d) => d.classification === 'Major Gap'
  );

  return {
    skills: allDetails,
    strongSkills,
    improvementSkills,
    majorGapSkills,
    stats: {
      totalRequired: allDetails.length,
      strongCount: strongSkills.length,
      improvementCount: improvementSkills.length,
      majorGapCount: majorGapSkills.length,
    },
  };
}

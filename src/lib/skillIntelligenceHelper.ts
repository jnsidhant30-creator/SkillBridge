import { AssessmentResult } from '../types/assessment';
import { SkillGapResult } from '../types/matching';
import { Skill } from '../types/user';

export interface SkillEvidenceItem {
  score: number;
  assessmentTitle: string;
  date: string;
  attemptNumber: number;
  resultId: string;
}

export interface SkillOverviewMetrics {
  totalSkills: number;
  assessedSkills: number;
  verifiedSkills: number;
  skillsNeedingImprovement: number | null;
  majorSkillGaps: number | null;
  strongSkillsCount: number | null;
}

/**
 * Computes deterministic skill overview metrics from actual student data.
 * Does NOT manufacture or fabricate any numbers.
 */
export function computeSkillOverviewMetrics(
  skills: Skill[] = [],
  assessmentResults: AssessmentResult[] = [],
  gapResult?: SkillGapResult | null
): SkillOverviewMetrics {
  const totalSkills = Array.isArray(skills) ? skills.length : 0;

  // Find unique skills that have assessment evidence
  const assessedSkillsCount = (skills || []).filter((skill) => {
    const norm = (skill.name || '').trim().toLowerCase();
    if (!norm) return false;
    return (assessmentResults || []).some((res) =>
      res.skillScores?.some(
        (s) => (s.skillName || '').trim().toLowerCase() === norm
      )
    );
  }).length;

  const verifiedSkills = (skills || []).filter((s) => Boolean(s.verified)).length;

  return {
    totalSkills,
    assessedSkills: assessedSkillsCount,
    verifiedSkills,
    skillsNeedingImprovement: gapResult ? gapResult.stats.improvementCount : null,
    majorSkillGaps: gapResult ? gapResult.stats.majorGapCount : null,
    strongSkillsCount: gapResult ? gapResult.stats.strongCount : null,
  };
}

/**
 * Helper to match authoritative assessment evidence for a specific skill.
 * NOTE: Preserves the existing business rule:
 * Self-declared scores are never silently overwritten by assessment scores.
 */
export function getEvidenceForSkill(
  skillName: string,
  assessmentResults: AssessmentResult[] = []
): SkillEvidenceItem | null {
  const norm = (skillName || '').trim().toLowerCase();
  if (!norm) return null;

  // Search through assessment results (newest first)
  for (const res of assessmentResults) {
    const match = res.skillScores?.find(
      (s) => (s.skillName || '').trim().toLowerCase() === norm
    );
    if (match) {
      return {
        score: match.score,
        assessmentTitle: res.assessmentTitle || 'Assessment Test',
        date: res.submittedAt,
        attemptNumber: res.attemptNumber || 1,
        resultId: res.id,
      };
    }
  }

  return null;
}

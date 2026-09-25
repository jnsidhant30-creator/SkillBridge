import { Certification } from '../types/certification';
import { Student } from '../types/user';

export interface CareerTarget {
  id: string;
  title: string;
  industryDomain: string;
  requiredSkills: { name: string; targetScore: number; mandatory: boolean }[];
  targetCertifications?: string[];
  recommendedDegreeLevel?: string;
}

export interface CareerFitAnalysis {
  careerTargetId: string;
  careerTitle: string;
  fitIndex: number; // 0 - 100
  readinessCategory: 'Ready Now' | 'Near Ready' | 'Needs Upskilling';
  skillFulfillmentRatio: number;
  matchedSkills: { name: string; studentScore: number; targetScore: number; gap: number }[];
  missingSkills: string[];
  certificationAlignmentScore: number; // 0 - 100
  recommendations: string[];
}

const normalize = (str: string): string => str.trim().toLowerCase();

/**
 * Pure deterministic Career Fit Engine.
 * Analyzes career alignment using student verified skills, certifications, and portfolio competencies.
 */
export function calculateCareerFit(
  student: Student,
  target: CareerTarget,
  certifications?: Certification[]
): CareerFitAnalysis {
  const studentSkillMap: Record<string, number> = {};
  (student.skills || []).forEach((s) => {
    studentSkillMap[normalize(s.name)] = s.score || 0;
  });

  const matchedSkills: { name: string; studentScore: number; targetScore: number; gap: number }[] = [];
  const missingSkills: string[] = [];

  let totalWeightedRatio = 0;
  let totalWeight = 0;

  target.requiredSkills.forEach((req) => {
    const weight = req.mandatory ? 2.0 : 1.0;
    totalWeight += weight;

    const currentScore = studentSkillMap[normalize(req.name)] || 0;
    const targetScore = req.targetScore || 70;
    const gap = Math.max(targetScore - currentScore, 0);

    matchedSkills.push({
      name: req.name,
      studentScore: currentScore,
      targetScore,
      gap,
    });

    if (currentScore === 0) {
      missingSkills.push(req.name);
    }

    const ratio = Math.min(currentScore / targetScore, 1.0);
    totalWeightedRatio += ratio * weight;
  });

  const skillFulfillmentRatio = totalWeight > 0 ? totalWeightedRatio / totalWeight : 1.0;
  const rawSkillScore = Math.round(skillFulfillmentRatio * 75); // 75% max from skills

  // Certification bonus (15%)
  const certList = certifications || [];
  const studentCertNames = certList
    .filter((c) => c.status === 'VERIFIED')
    .map((c) => normalize(c.name));

  let matchedCerts = 0;
  (target.targetCertifications || []).forEach((tc) => {
    if (studentCertNames.some((sc) => sc.includes(normalize(tc)) || normalize(tc).includes(sc))) {
      matchedCerts++;
    }
  });

  const certScore = target.targetCertifications && target.targetCertifications.length > 0
    ? Math.round((matchedCerts / target.targetCertifications.length) * 15)
    : 10;

  // Experience / Project bonus (10%)
  const expBonus = Math.min((student.projects || []).length * 3 + (student.experience || []).length * 5, 10);

  const fitIndex = Math.min(Math.max(rawSkillScore + certScore + expBonus, 0), 100);

  let readinessCategory: 'Ready Now' | 'Near Ready' | 'Needs Upskilling' = 'Needs Upskilling';
  if (fitIndex >= 80) readinessCategory = 'Ready Now';
  else if (fitIndex >= 60) readinessCategory = 'Near Ready';

  const recommendations: string[] = [];
  if (missingSkills.length > 0) {
    recommendations.push(`Begin structured coursework in prerequisite skills: ${missingSkills.slice(0, 3).join(', ')}.`);
  }
  const largeGaps = matchedSkills.filter((s) => s.gap > 20);
  if (largeGaps.length > 0) {
    recommendations.push(`Target benchmark skill assessments for ${largeGaps.map((g) => g.name).slice(0, 2).join(' and ')}.`);
  }
  if (certScore < 10 && (target.targetCertifications || []).length > 0) {
    recommendations.push(`Pursue industry accreditations matching ${target.targetCertifications![0]}.`);
  }

  return {
    careerTargetId: target.id,
    careerTitle: target.title,
    fitIndex,
    readinessCategory,
    skillFulfillmentRatio: Number(skillFulfillmentRatio.toFixed(2)),
    matchedSkills,
    missingSkills,
    certificationAlignmentScore: Math.round((certScore / 15) * 100),
    recommendations,
  };
}

import {
  MatchBreakdown,
  OpportunityMatchResult,
  SkillMatchItem,
} from '../types/matching';
import { Opportunity } from '../types/opportunity';
import { Student } from '../types/user';
import { calculateSkillGaps } from './skillGapEngine';

const normalize = (str: string): string => (str || '').trim().toLowerCase();

/**
 * Deterministic Matching Engine (50/15/15/10/5/5 Weight System)
 * Pure, side-effect free, 100% deterministic and explainable.
 * 
 * LOCKED RULES:
 * 1. Skill Match (50% max):
 *    ratio = min(studentScore, requiredScore) / requiredScore
 *    empty required skills => skillScore = 0
 * 2. Qualification (15% max):
 *    degree match = 15
 *    no qualification requirement = 15
 *    mismatch = 0
 * 3. Interest (15% max):
 *    overlap = 15
 *    no preferred interests = 15
 *    no overlap = 0
 * 4. Experience (10% max):
 *    meets minimum = 10
 *    no requirement = 10
 *    below minimum = 0
 * 5. Location (5% max):
 *    match = 5
 *    no requirement = 5
 *    mismatch = 0
 * 6. Certification (5% max):
 *    required certifications matched = 5
 *    no required certifications = 5
 *    missing required certification = 0
 * 7. Final Score: 0 - 100, rounded to 2 decimal places.
 */
export function calculateMatchScore(
  student: Student,
  opportunity: Opportunity
): OpportunityMatchResult {
  // ----------------------------------------------------
  // 1. Skill Score (Max 50 points)
  // ----------------------------------------------------
  const studentSkillMap: Record<string, number> = {};
  (student.skills || []).forEach((s) => {
    const key = normalize(s.name);
    studentSkillMap[key] = Math.max(studentSkillMap[key] || 0, s.score || 0);
  });

  const reqSkills = opportunity.requiredSkills || [];
  let totalSkillFulfillmentRatio = 0;
  const skillBreakdown: SkillMatchItem[] = [];
  const strengths: string[] = [];
  const gaps: string[] = [];

  let skillScoreRaw = 0;

  if (reqSkills.length === 0) {
    // Rule: If required skills are empty: skillScore = 0
    skillScoreRaw = 0;
  } else {
    reqSkills.forEach((req) => {
      const normKey = normalize(req.name);
      const studentScore = studentSkillMap[normKey] || 0;
      const reqScore = req.score <= 0 ? 0 : req.score;
      const gap = Math.max(reqScore - studentScore, 0);

      let status: 'Strong Match' | 'Needs Improvement' | 'Major Gap' = 'Major Gap';
      if (studentScore >= reqScore || reqScore === 0) {
        status = 'Strong Match';
        strengths.push(req.name);
      } else if (gap <= 15) {
        status = 'Needs Improvement';
      } else {
        status = 'Major Gap';
        gaps.push(req.name);
      }

      // Fulfillment ratio for this skill (capped at 1.0)
      const ratio = reqScore === 0 ? 1.0 : Math.min(studentScore / reqScore, 1.0);
      const contribution = (ratio / reqSkills.length) * 50;

      totalSkillFulfillmentRatio += ratio;

      const weightedContribution = Number(contribution.toFixed(2));
      skillBreakdown.push({
        name: req.name,
        requiredSkill: req.name,
        studentScore,
        requiredScore: reqScore,
        gap,
        status,
        classification: status === 'Strong Match' ? 'Strong' : status,
        contribution: weightedContribution,
        weightedContribution,
      });
    });

    skillScoreRaw = (totalSkillFulfillmentRatio / reqSkills.length) * 50;
  }

  const skillScore = Number(Math.min(Math.max(skillScoreRaw, 0), 50).toFixed(2));

  // ----------------------------------------------------
  // 2. Qualification Score (Max 15 points)
  // ----------------------------------------------------
  let qualificationScore = 0;
  const elig = opportunity.eligibility || {};
  const hasDegreeReq = !!elig.minDegree && elig.minDegree.trim().length > 0;
  const hasBranchReq = !!elig.branches && elig.branches.length > 0;

  if (!hasDegreeReq && !hasBranchReq) {
    // Rule: no qualification requirement = 15
    qualificationScore = 15;
  } else {
    let degreeMatched = true;
    let branchMatched = true;

    if (hasDegreeReq) {
      if (!student.degree) {
        degreeMatched = false;
      } else {
        const sDeg = normalize(student.degree);
        const reqDeg = normalize(elig.minDegree || '');
        degreeMatched = sDeg.includes(reqDeg) || reqDeg.includes(sDeg);
      }
    }

    if (hasBranchReq) {
      if (!student.branch) {
        branchMatched = false;
      } else {
        const sBranch = normalize(student.branch);
        branchMatched = (elig.branches || []).some((b) => {
          const normB = normalize(b);
          return sBranch.includes(normB) || normB.includes(sBranch);
        });
      }
    }

    // Rule: degree match = 15, mismatch = 0
    qualificationScore = degreeMatched && branchMatched ? 15 : 0;
  }

  // ----------------------------------------------------
  // 3. Interest Score (Max 15 points)
  // ----------------------------------------------------
  let interestScore = 0;
  const preferredInterests = opportunity.preferredInterests || [];

  if (preferredInterests.length === 0) {
    // Rule: no preferred interests = 15
    interestScore = 15;
  } else {
    const studentInterests = (student.interests || []).map(normalize);
    const hasOverlap = preferredInterests.some((pi) => {
      const normPi = normalize(pi);
      return studentInterests.some((si) => si.includes(normPi) || normPi.includes(si));
    });
    // Rule: overlap = 15, no overlap = 0
    interestScore = hasOverlap ? 15 : 0;
  }

  // ----------------------------------------------------
  // 4. Experience Score (Max 10 points)
  // ----------------------------------------------------
  let experienceScore = 0;
  const minExp = elig.minExperienceYears;
  const hasExpReq = minExp !== undefined && minExp !== null && minExp > 0;

  if (!hasExpReq) {
    // Rule: no requirement = 10
    experienceScore = 10;
  } else {
    // Calculate student total experience years
    let totalYears = 0;
    (student.experience || []).forEach((exp) => {
      const dur = (exp.duration || '').toLowerCase();
      const yrMatch = dur.match(/(\d+(?:\.\d+)?)\s*year/);
      const moMatch = dur.match(/(\d+(?:\.\d+)?)\s*month/);
      if (yrMatch) {
        totalYears += parseFloat(yrMatch[1]);
      } else if (moMatch) {
        totalYears += parseFloat(moMatch[1]) / 12;
      } else {
        // Assume at least 0.25 years (3 months) for each listed relevant industry role
        totalYears += 0.25;
      }
    });

    // Rule: meets minimum = 10, below minimum = 0
    experienceScore = totalYears >= (minExp || 0) ? 10 : 0;
  }

  // ----------------------------------------------------
  // 5. Location Score (Max 5 points)
  // ----------------------------------------------------
  let locationScore = 0;
  const isRemote =
    opportunity.workplaceType === 'REMOTE' ||
    normalize(opportunity.location).includes('remote') ||
    !opportunity.location ||
    normalize(opportunity.location) === 'any';

  if (isRemote) {
    // Rule: no requirement = 5
    locationScore = 5;
  } else {
    const sLoc = normalize(student.location || '');
    const oLoc = normalize(opportunity.location || '');
    const locReq = normalize(elig.locationRequirement || '');

    const matchesCity = sLoc.length > 0 && (sLoc.includes(oLoc) || oLoc.includes(sLoc));
    const matchesReq = locReq.length > 0 && sLoc.length > 0 && (sLoc.includes(locReq) || locReq.includes(sLoc));

    // Rule: match = 5, mismatch = 0
    locationScore = matchesCity || matchesReq ? 5 : 0;
  }

  // ----------------------------------------------------
  // 6. Certification Score (Max 5 points)
  // ----------------------------------------------------
  let certificationScore = 0;
  const reqCerts = elig.requiredCertifications || [];
  const minCerts = elig.minCerts || 0;
  const hasCertReq = reqCerts.length > 0 || minCerts > 0;

  if (!hasCertReq) {
    // Rule: no required certifications = 5
    certificationScore = 5;
  } else {
    // Semantics: Only VERIFIED certifications count for matching
    // SELF_DECLARED, PENDING_VERIFICATION, REJECTED, EXPIRED do NOT count
    const verifiedCerts = (student.certifications || []).filter(
      (c) => c.status === 'VERIFIED'
    );

    let allMatched = true;
    if (reqCerts.length > 0) {
      allMatched = reqCerts.every((rc) => {
        const normRc = normalize(rc);
        return verifiedCerts.some((vc) => {
          const normVc = normalize(vc.name);
          return normVc.includes(normRc) || normRc.includes(normVc);
        });
      });
    }

    if (minCerts > 0 && verifiedCerts.length < minCerts) {
      allMatched = false;
    }

    // Rule: required certifications matched = 5, missing = 0
    certificationScore = allMatched ? 5 : 0;
  }

  // ----------------------------------------------------
  // 7. Overall Calculation & Rounding
  // ----------------------------------------------------
  const rawOverall =
    skillScore +
    qualificationScore +
    interestScore +
    experienceScore +
    locationScore +
    certificationScore;

  const overallScore = Number(Math.min(Math.max(rawOverall, 0), 100).toFixed(2));

  const breakdown: MatchBreakdown = {
    skillScore,
    qualificationScore,
    interestScore,
    experienceScore,
    locationScore,
    certificationScore,
    skill: skillScore,
    qualification: qualificationScore,
    interest: interestScore,
    experience: experienceScore,
    location: locationScore,
    certification: certificationScore,
  };

  // Reuse existing deterministic skill gap engine
  const skillGaps = calculateSkillGaps(
    student.skills || [],
    reqSkills.map((r) => ({ name: r.name, score: r.score }))
  );

  // Generate factual, deterministic explanation
  const strengthText =
    strengths.length > 0
      ? `Strong alignment in ${strengths.slice(0, 3).join(', ')}.`
      : 'Basic criteria satisfied.';
  const gapText =
    gaps.length > 0
      ? `Identified gaps in ${gaps.slice(0, 3).join(', ')}.`
      : 'Meets or exceeds all required skill thresholds.';

  const explanation = `${overallScore}% Match. ${strengthText} ${gapText}`;

  return {
    overallScore,
    breakdown,
    skillBreakdown,
    skillDetails: skillBreakdown,
    strengths,
    gaps,
    explanation,
    skillGaps,
    calculatedAt: new Date().toISOString(),
    opportunityId: opportunity.id,
    studentId: student.uid,
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { calculateSkillGaps } from './skillGapEngine';
import { generateRecommendations } from './recommendationEngine';
import { calculateMatchScore } from './matchingEngine';
import {
  CareerTarget,
  CareerAnalysisResult,
  CareerReadinessSummary,
} from '../types/career';
import { Student } from '../types/user';
import { LearningResource } from '../types/learning';
import { Opportunity } from '../types/opportunity';

const normalize = (str: string): string => (str || '').trim().toLowerCase();

/**
 * Pure, deterministic, framework-independent Career Guidance Engine.
 * 
 * Locked Principles:
 * 1. Reuses calculateSkillGaps from skillGapEngine.ts for all gap determinations.
 * 2. Reuses generateRecommendations from recommendationEngine.ts for learning priorities.
 * 3. Reuses calculateMatchScore from matchingEngine.ts for opportunity suitability.
 * 4. Deterministic Skill Coverage Formula:
 *    skillCoveragePercentage = totalRequired > 0 
 *      ? Math.round((strongCount / totalRequired) * 1000) / 10 
 *      : 100.0
 * 5. Opportunity Relevance Filtering:
 *    An opportunity is relevant to a Career Target if:
 *    - Opportunity status === 'PUBLISHED'
 *    - AND either:
 *        a) Titles overlap (normalized title substring or token match)
 *        b) OR at least one required skill overlaps between Career Target and Opportunity
 */
export class CareerEngine {
  /**
   * Evaluates student profile against a career target.
   * Pure and deterministic: does not mutate student or career target.
   */
  static analyzeCareerFit(
    student: Student,
    target: CareerTarget,
    allLearningResources: LearningResource[] = [],
    allOpportunities: Opportunity[] = []
  ): CareerAnalysisResult {
    // 1. Prepare required skills for existing calculateSkillGaps
    // Maps { skillName, requiredScore } -> { name, score }
    const mappedRequired = (target.requiredSkills || []).map((r) => ({
      name: r.skillName,
      score: r.requiredScore,
    }));

    // 2. Delegate to existing Skill Gap Engine
    const gapResult = calculateSkillGaps(student.skills || [], mappedRequired);

    // 3. Delegate to existing Recommendation Engine
    const recommendations = generateRecommendations(gapResult);

    // 4. Map recommendations to actual learning resources
    // Only from authoritative resources, no fake links or fabricated providers
    const activeResources = allLearningResources.filter((r) => r.isActive !== false);
    const recommendedResources = recommendations.recommendations.map((rec) => {
      const normSkill = normalize(rec.skillName);
      const matchingRes = activeResources.filter(
        (r) => normalize(r.skillName) === normSkill
      );
      return {
        skillName: rec.skillName,
        resources: matchingRes,
      };
    });

    // 5. Discover matching published opportunities relevant to this career target
    const targetSkillSet = new Set(
      (target.requiredSkills || []).map((s) => normalize(s.skillName))
    );
    const targetTitleTokens = normalize(target.title).split(/\s+/).filter((t) => t.length > 2);

    const relevantOpportunities = allOpportunities.filter((opp) => {
      if (opp.status !== 'PUBLISHED') return false;

      // Check skill overlap
      const oppSkillOverlap = (opp.requiredSkills || []).some((s) =>
        targetSkillSet.has(normalize(s.name))
      );
      if (oppSkillOverlap) return true;

      // Check title keyword similarity
      const oppTitleNorm = normalize(opp.title);
      const titleMatches = targetTitleTokens.some((token) => oppTitleNorm.includes(token));
      return titleMatches;
    });

    // 6. Calculate deterministic match scores using existing matching engine
    const matchedOpportunities = relevantOpportunities
      .map((opp) => ({
        opportunity: opp,
        matchResult: calculateMatchScore(student, opp),
      }))
      // Sort deterministically: highest match score first, then newest
      .sort((a, b) => {
        if (b.matchResult.overallScore !== a.matchResult.overallScore) {
          return b.matchResult.overallScore - a.matchResult.overallScore;
        }
        return b.opportunity.id.localeCompare(a.opportunity.id);
      });

    // Count available learning resources addressing identified gaps
    let availableLearningCount = 0;
    recommendedResources.forEach((item) => {
      availableLearningCount += item.resources.length;
    });

    // 7. Deterministic Career Readiness / Preparation Summary
    const totalRequired = gapResult.stats.totalRequired;
    const strongCount = gapResult.stats.strongCount;
    const coveragePercentage =
      totalRequired > 0
        ? Math.round((strongCount / totalRequired) * 1000) / 10
        : 100.0;

    const readinessSummary: CareerReadinessSummary = {
      totalRequiredSkills: totalRequired,
      strongCount,
      improvementCount: gapResult.stats.improvementCount,
      majorGapCount: gapResult.stats.majorGapCount,
      availableLearningResourcesCount: availableLearningCount,
      matchingOpportunitiesCount: matchedOpportunities.length,
      skillCoveragePercentage: coveragePercentage,
    };

    return {
      careerTargetId: target.id,
      careerTitle: target.title,
      careerTarget: target,
      gapResult,
      recommendations,
      recommendedResources,
      matchingOpportunities: matchedOpportunities,
      readinessSummary,
    };
  }
}

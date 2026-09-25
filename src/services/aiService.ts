/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import { app } from '../lib/firebase';

const getFns = () => getFunctions(app as any);

export interface StructuredAiExplanation {
  summary: string;
  keyPoints: string[];
  strengths: string[];
  gaps: string[];
  suggestedNextSteps: string[];
  disclaimer: string;
  fallback: boolean;
}

export const AiService = {
  /**
   * Explain why an opportunity matches based on deterministic calculations.
   * Gemini provides structured non-authoritative synthesis.
   */
  async getOpportunityMatchExplanation(
    opportunityTitle: string,
    overallScore: number,
    breakdown: {
      skillScore: number;
      qualificationScore: number;
      interestScore: number;
      experienceScore: number;
      locationScore: number;
      certificationScore: number;
    },
    strengths: string[] = [],
    gaps: string[] = []
  ): Promise<StructuredAiExplanation> {
    const fallbackDisclaimer =
      'AI-assisted explanation based on deterministic SkillBridge calculations (Skill 50%, Qual 15%, Int 15%, Exp 10%, Loc 5%, Cert 5%). Informational only.';

    try {
      const fn = httpsCallable(getFns(), 'matchExplanation');
      const res = await fn({
        opportunityTitle,
        overallScore,
        breakdown,
        strengths,
        gaps,
      });

      const data = res.data as any;
      return {
        summary: data.summary || `${overallScore}% match calculated for ${opportunityTitle}.`,
        keyPoints: data.keyPoints || [
          `Skill Match: ${breakdown.skillScore}/50 pts`,
          `Qualification: ${breakdown.qualificationScore}/15 pts`,
          `Interest Overlap: ${breakdown.interestScore}/15 pts`,
        ],
        strengths: data.strengths || strengths,
        gaps: data.gaps || gaps,
        suggestedNextSteps: data.suggestedNextSteps || [
          'Review required skills and explore targeted learning resources.',
          'Verify key certificates to optimize qualification standing.',
        ],
        disclaimer: data.disclaimer || fallbackDisclaimer,
        fallback: Boolean(data.fallback),
      };
    } catch {
      return {
        summary: `Deterministic analysis indicates a ${overallScore}% overall match with ${opportunityTitle}. Key drivers include technical skill alignment (${breakdown.skillScore}/50) and academic eligibility (${breakdown.qualificationScore}/15).`,
        keyPoints: [
          `Skill Component: ${breakdown.skillScore}/50`,
          `Qualification: ${breakdown.qualificationScore}/15`,
          `Interest Match: ${breakdown.interestScore}/15`,
          `Experience Match: ${breakdown.experienceScore}/10`,
          `Location: ${breakdown.locationScore}/5`,
          `Certification: ${breakdown.certificationScore}/5`,
        ],
        strengths: strengths.length > 0 ? strengths : ['Meets baseline entry criteria'],
        gaps: gaps.length > 0 ? gaps : ['No critical skill deficits detected'],
        suggestedNextSteps: [
          'Complete practice assessments to benchmark your skills.',
          'Connect with a faculty mentor to review your application readiness.',
        ],
        disclaimer: fallbackDisclaimer,
        fallback: true,
      };
    }
  },

  async getSkillGapGuidance(
    studentName: string,
    gaps: any[],
    targetRole?: string
  ): Promise<string> {
    try {
      const fn = httpsCallable(getFns(), 'skillGapGuidance');
      const res = await fn({ studentName, gaps, targetRole });
      const data = res.data as any;
      return data.guidance;
    } catch {
      return `Master fundamental concepts, build a self-contained GitHub project demonstrating your capabilities in ${
        (gaps || []).slice(0, 2).map((g) => g.skillName || g).join(' and ') || 'target technologies'
      }, and practice building end-to-end integration workflows.`;
    }
  },

  async generateJobDescription(
    title: string,
    type: string,
    industrySector: string,
    experienceLevel?: string
  ): Promise<{ description: string; suggestedSkills: { name: string; score: number; mandatory: boolean }[] }> {
    try {
      const fn = httpsCallable(getFns(), 'generateJobDescription');
      const res = await fn({ title, type, industrySector, experienceLevel });
      const data = res.data as any;
      return {
        description: data.description,
        suggestedSkills: data.suggestedSkills || [],
      };
    } catch {
      return {
        description: `We are looking for a high-potential ${title} (${type}) passionate about engineering best practices, scalable software design, and proactive team collaboration.`,
        suggestedSkills: [
          { name: 'Core Language', score: 80, mandatory: true },
          { name: 'Databases & SQL', score: 75, mandatory: true },
          { name: 'System Architecture', score: 65, mandatory: false },
        ],
      };
    }
  },

  async getCandidateRecruiterSummary(
    candidateName: string,
    opportunityTitle: string,
    matchScore: number,
    strengths: string[],
    gaps: string[]
  ): Promise<string> {
    try {
      const fn = httpsCallable(getFns(), 'candidateSummary');
      const res = await fn({
        candidateName,
        opportunityTitle,
        matchScore,
        strengths,
        gaps,
      });
      const data = res.data as any;
      return data.summary;
    } catch {
      return `${candidateName} demonstrates a strong ${matchScore}% alignment with the core requirements of ${opportunityTitle}. Strongest in ${
        strengths.slice(0, 2).join(', ') || 'foundation'
      }. Recommend focusing technical screening on ${
        gaps.slice(0, 2).join(', ') || 'applied scenarios'
      }.`;
    }
  },
};

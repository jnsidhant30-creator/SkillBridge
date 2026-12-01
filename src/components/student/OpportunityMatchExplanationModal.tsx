/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  TrendingUp,
  Layers,
} from 'lucide-react';
import { AiService, StructuredAiExplanation } from '../../services/aiService';
import { OpportunityMatchResult } from '../../types/matching';
import { Opportunity } from '../../types/opportunity';

interface OpportunityMatchExplanationModalProps {
  isOpen: boolean;
  onClose: () => void;
  opportunity: Opportunity;
  matchResult: OpportunityMatchResult;
}

export const OpportunityMatchExplanationModal: React.FC<OpportunityMatchExplanationModalProps> = ({
  isOpen,
  onClose,
  opportunity,
  matchResult,
}) => {
  const [explanation, setExplanation] = useState<StructuredAiExplanation | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setLoading(true);

    const strengths = matchResult.strengths || [];
    const gaps = matchResult.gaps || [];

    AiService.getOpportunityMatchExplanation(
      opportunity.title,
      matchResult.overallScore,
      matchResult.breakdown,
      strengths,
      gaps
    )
      .then((res) => {
        if (isMounted) {
          setExplanation(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, opportunity, matchResult]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2347]/45 p-4">
      <div className="bg-white border border-[#DBE8F7] rounded-lg w-full max-w-2xl max-h-[90vh] flex flex-col shadow-md overflow-hidden text-[#15243D]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DBE8F7] bg-white">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-[#EFF6FF] border border-[#DBE8F7] rounded-lg text-[#1457D9]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#15243D] flex items-center gap-2">
                Match Analysis
                <span className="text-xs px-2.5 py-0.5 rounded-md font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                  {matchResult.overallScore}% Match
                </span>
              </h2>
              <p className="text-xs text-[#52627A]">
                Score breakdown and gap guidance for {opportunity.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match explanation modal"
            className="p-2 text-[#52627A] hover:text-[#15243D] rounded-lg hover:bg-[#F1F6FC] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-[#F8FBFE]">
          {/* Formula Summary */}
          <div className="p-4 bg-white border border-[#DBE8F7] rounded-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-[#4B5F7B] font-semibold border-b border-[#DBE8F7] pb-2">
              <span className="text-[#15243D]">Scoring Breakdown (100 pts)</span>
              <span className="text-[#1457D9] font-mono text-[11px]">
                Skill 50% + Qual 15% + Int 15% + Exp 10% + Loc 5% + Cert 5%
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
              <div className="p-2 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
                <div className="text-[11px] text-[#52627A]">Skills</div>
                <div className="font-bold text-emerald-700 mt-0.5 tabular-nums">
                  {matchResult.breakdown.skillScore}/50
                </div>
              </div>
              <div className="p-2 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
                <div className="text-[11px] text-[#52627A]">Qual</div>
                <div className="font-bold text-[#1457D9] mt-0.5 tabular-nums">
                  {matchResult.breakdown.qualificationScore}/15
                </div>
              </div>
              <div className="p-2 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
                <div className="text-[11px] text-[#52627A]">Interests</div>
                <div className="font-bold text-sky-700 mt-0.5 tabular-nums">
                  {matchResult.breakdown.interestScore}/15
                </div>
              </div>
              <div className="p-2 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
                <div className="text-[11px] text-[#52627A]">Exp</div>
                <div className="font-bold text-amber-700 mt-0.5 tabular-nums">
                  {matchResult.breakdown.experienceScore}/10
                </div>
              </div>
              <div className="p-2 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
                <div className="text-[11px] text-[#52627A]">Location</div>
                <div className="font-bold text-[#15243D] mt-0.5 tabular-nums">
                  {matchResult.breakdown.locationScore}/5
                </div>
              </div>
              <div className="p-2 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7]">
                <div className="text-[11px] text-[#52627A]">Certs</div>
                <div className="font-bold text-rose-700 mt-0.5 tabular-nums">
                  {matchResult.breakdown.certificationScore}/5
                </div>
              </div>
            </div>
          </div>

          {/* Match Summary & Guidance */}
          <div className="p-4 bg-white border border-[#DBE8F7] rounded-lg space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#15243D] flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[#1457D9]" />
                Match Interpretation
              </span>
              {explanation?.fallback && (
                <span className="text-[11px] px-2 py-0.5 bg-[#F1F6FC] text-[#52627A] rounded border border-[#DBE8F7]">
                  Deterministic Summary
                </span>
              )}
            </div>

            {loading ? (
              <div className="p-6 text-center text-xs text-[#52627A] space-y-2">
                <div className="w-5 h-5 border-2 border-[#1457D9] border-t-transparent rounded-full animate-spin mx-auto" />
                <div>Synthesizing match factors...</div>
              </div>
            ) : (
              explanation && (
                <div className="space-y-4 text-xs">
                  <p className="text-[#3B4B64] leading-relaxed">{explanation.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7] space-y-1.5">
                      <span className="font-semibold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Strong Alignment
                      </span>
                      <ul className="text-[#4B5F7B] space-y-1 pl-4 list-disc text-[11px]">
                        {explanation.strengths.slice(0, 3).map((st, i) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7] space-y-1.5">
                      <span className="font-semibold text-amber-700 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Focus Areas / Gaps
                      </span>
                      <ul className="text-[#4B5F7B] space-y-1 pl-4 list-disc text-[11px]">
                        {explanation.gaps.slice(0, 3).map((gap, i) => (
                          <li key={i}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-3 bg-[#F8FBFE] rounded-lg border border-[#DBE8F7] space-y-1.5">
                    <span className="font-semibold text-[#1457D9] flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" /> Recommended Next Steps
                    </span>
                    <ul className="text-[#4B5F7B] space-y-1 pl-4 list-disc text-[11px]">
                      {explanation.suggestedNextSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-2.5 bg-[#EFF6FF] rounded-lg border border-[#DBE8F7] text-[11px] text-[#4B5F7B] flex items-start gap-2">
                    <Info className="w-3.5 h-3.5 text-[#1457D9] shrink-0 mt-0.5" />
                    <span>{explanation.disclaimer}</span>
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#DBE8F7] bg-white flex items-center justify-between gap-4">
          <span className="text-[11px] text-[#52627A]">
            Match scores use transparent formula weights recorded by the platform.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

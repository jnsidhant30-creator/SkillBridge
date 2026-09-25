/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Award,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Match Intelligence Analysis
                <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  {matchResult.overallScore}% Match
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Authoritative score breakdown with AI-assisted guidance for {opportunity.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-900">
          {/* Authoritative Formula Summary */}
          <div className="p-4 bg-slate-800/60 border border-slate-700/60 rounded-xl space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-300 font-semibold border-b border-slate-700/40 pb-2">
              <span>Deterministic Formula Breakdown (100 pts)</span>
              <span className="text-indigo-400 font-mono">
                Formula: Skill 50% + Qual 15% + Int 15% + Exp 10% + Loc 5% + Cert 5%
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
              <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400">Skills</div>
                <div className="font-bold text-emerald-400 mt-0.5">
                  {matchResult.breakdown.skillScore}/50
                </div>
              </div>
              <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400">Qual</div>
                <div className="font-bold text-indigo-400 mt-0.5">
                  {matchResult.breakdown.qualificationScore}/15
                </div>
              </div>
              <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400">Interests</div>
                <div className="font-bold text-sky-400 mt-0.5">
                  {matchResult.breakdown.interestScore}/15
                </div>
              </div>
              <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400">Exp</div>
                <div className="font-bold text-amber-400 mt-0.5">
                  {matchResult.breakdown.experienceScore}/10
                </div>
              </div>
              <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400">Location</div>
                <div className="font-bold text-purple-400 mt-0.5">
                  {matchResult.breakdown.locationScore}/5
                </div>
              </div>
              <div className="p-2 bg-slate-900/80 rounded-lg border border-slate-800">
                <div className="text-[10px] text-slate-400">Certs</div>
                <div className="font-bold text-rose-400 mt-0.5">
                  {matchResult.breakdown.certificationScore}/5
                </div>
              </div>
            </div>
          </div>

          {/* AI Explanation Section */}
          <div className="p-4 bg-indigo-950/30 border border-indigo-500/20 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                AI-Assisted Match Interpretation
              </span>
              {explanation?.fallback && (
                <span className="text-[10px] px-2 py-0.5 bg-slate-800 text-slate-400 rounded border border-slate-700">
                  Deterministic Fallback
                </span>
              )}
            </div>

            {loading ? (
              <div className="p-6 text-center text-xs text-slate-400 space-y-2">
                <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <div>Synthesizing match factors...</div>
              </div>
            ) : (
              explanation && (
                <div className="space-y-4 text-xs">
                  <p className="text-slate-200 leading-relaxed">{explanation.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-800 space-y-1.5">
                      <span className="font-semibold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Strong Alignment
                      </span>
                      <ul className="text-slate-300 space-y-1 pl-4 list-disc text-[11px]">
                        {explanation.strengths.slice(0, 3).map((st, i) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-800 space-y-1.5">
                      <span className="font-semibold text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Focus Areas / Gaps
                      </span>
                      <ul className="text-slate-300 space-y-1 pl-4 list-disc text-[11px]">
                        {explanation.gaps.slice(0, 3).map((gap, i) => (
                          <li key={i}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-800 space-y-1.5">
                    <span className="font-semibold text-indigo-300 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" /> Recommended Next Steps
                    </span>
                    <ul className="text-slate-300 space-y-1 pl-4 list-disc text-[11px]">
                      {explanation.suggestedNextSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-2.5 bg-slate-900/80 rounded-lg border border-slate-800 text-[10px] text-slate-400 flex items-start gap-2">
                    <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{explanation.disclaimer}</span>
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Matching engine weights are authoritative and cannot be overridden by AI.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

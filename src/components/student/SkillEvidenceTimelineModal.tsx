/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  FileCheck2,
  Award,
  BookOpen,
  Code2,
  ExternalLink,
  X,
  Clock,
  Sparkles,
  Layers,
} from 'lucide-react';
import { SkillEvidenceService } from '../../services/skillEvidenceService';
import { Student } from '../../types/user';
import { EvidenceRecord } from '../../types/skillEvidence';

interface SkillEvidenceTimelineModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student;
}

export const SkillEvidenceTimelineModal: React.FC<SkillEvidenceTimelineModalProps> = ({
  isOpen,
  onClose,
  student,
}) => {
  const timeline = useMemo(
    () => SkillEvidenceService.getStudentSkillEvidenceTimeline(student),
    [student]
  );

  if (!isOpen) return null;

  const getSourceIcon = (sourceType: string) => {
    switch (sourceType) {
      case 'ASSESSMENT':
        return <FileCheck2 className="w-4 h-4 text-emerald-400" />;
      case 'CERTIFICATION':
        return <Award className="w-4 h-4 text-amber-400" />;
      case 'LEARNING':
        return <BookOpen className="w-4 h-4 text-indigo-400" />;
      case 'PROJECT':
        return <Code2 className="w-4 h-4 text-sky-400" />;
      default:
        return <CheckCircle2 className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Multi-Source Skill Evidence Timeline
                <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  {timeline.totalSkillsTracked} Skills Audited
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Transparent multi-proof ledger aggregating Proctored Assessments, Verified Certifications, Projects, and Learning Modules.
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

        {/* Stats summary */}
        <div className="grid grid-cols-3 gap-3 px-6 py-4 border-b border-slate-800 bg-slate-950/40 text-center">
          <div className="p-3 bg-slate-800/40 border border-slate-700/50 rounded-xl">
            <div className="text-xs text-slate-400">Verified Skills</div>
            <div className="text-xl font-bold text-emerald-400 mt-0.5">
              {timeline.verifiedSkillsCount}
            </div>
          </div>
          <div className="p-3 bg-slate-800/40 border border-slate-700/50 rounded-xl">
            <div className="text-xs text-slate-400">Assessed Components</div>
            <div className="text-xl font-bold text-indigo-400 mt-0.5">
              {timeline.assessedSkillsCount}
            </div>
          </div>
          <div className="p-3 bg-slate-800/40 border border-slate-700/50 rounded-xl">
            <div className="text-xs text-slate-400">Audited Portfolio Skills</div>
            <div className="text-xl font-bold text-white mt-0.5">
              {timeline.totalSkillsTracked}
            </div>
          </div>
        </div>

        {/* Timeline body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-900">
          {timeline.timelineNodes.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs bg-slate-800/30 rounded-xl border border-slate-700/40">
              No recorded skill evidence found on profile. Take an assessment or record profile skills to begin.
            </div>
          ) : (
            timeline.timelineNodes.map((node) => (
              <div
                key={node.skillName}
                className="p-5 bg-slate-800/50 border border-slate-700/60 rounded-2xl space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-700/40 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-white">{node.skillName}</span>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        node.verificationLevel === 'VERIFIED'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : node.verificationLevel === 'ASSESSED'
                          ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                          : 'bg-slate-700 text-slate-300 border-slate-600'
                      }`}
                    >
                      {node.verificationLevel}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-3">
                    <span>Baseline Score: <strong className="text-indigo-300">{node.currentScore}/100</strong></span>
                    <span>•</span>
                    <span>{node.evidenceCount} Evidence Points</span>
                  </div>
                </div>

                {/* Evidence Records List */}
                <div className="space-y-2.5 pl-2 border-l-2 border-slate-700 ml-2">
                  {node.records.map((rec: EvidenceRecord) => (
                    <div
                      key={rec.id}
                      className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="p-1.5 bg-slate-800 rounded-lg mt-0.5">
                          {getSourceIcon(rec.sourceType)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-200">{rec.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {rec.issuerOrProvider} • {rec.detail}
                          </div>
                          {rec.url && (
                            <a
                              href={rec.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 mt-1"
                            >
                              <span>View proof</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                            rec.isVerified
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {rec.statusBadge || rec.sourceType}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-1 flex items-center justify-end gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(rec.date).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Rule: Educational course completion constitutes study evidence, not automated test verification.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition"
          >
            Close Timeline
          </button>
        </div>
      </div>
    </div>
  );
};

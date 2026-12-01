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
        return <FileCheck2 className="w-4 h-4 text-emerald-600" />;
      case 'CERTIFICATION':
        return <Award className="w-4 h-4 text-amber-600" />;
      case 'LEARNING':
        return <BookOpen className="w-4 h-4 text-[#1457D9]" />;
      case 'PROJECT':
        return <Code2 className="w-4 h-4 text-sky-600" />;
      default:
        return <CheckCircle2 className="w-4 h-4 text-[#52627A]" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2347]/45 p-4">
      <div className="bg-white border border-[#DBE8F7] rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col shadow-md overflow-hidden text-[#15243D]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DBE8F7] bg-white">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-[#EFF6FF] border border-[#DBE8F7] rounded-lg text-[#1457D9]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#15243D] flex items-center gap-2">
                Skill Evidence Timeline
                <span className="text-xs px-2.5 py-0.5 rounded-md font-semibold bg-[#EFF6FF] text-[#1457D9] border border-[#BFDBFE]">
                  {timeline.totalSkillsTracked} Skills Tracked
                </span>
              </h2>
              <p className="text-xs text-[#52627A]">
                Aggregated record of assessments, certifications, projects, and completed learning modules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close skill evidence timeline"
            className="p-2 text-[#52627A] hover:text-[#15243D] rounded-lg hover:bg-[#F1F6FC] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stats summary */}
        <div className="grid grid-cols-3 gap-3 px-6 py-4 border-b border-[#DBE8F7] bg-[#F8FBFE] text-center">
          <div className="p-3 bg-white border border-[#DBE8F7] rounded-lg">
            <div className="text-xs text-[#52627A]">Verified Skills</div>
            <div className="text-xl font-bold text-emerald-700 mt-0.5 tabular-nums">
              {timeline.verifiedSkillsCount}
            </div>
          </div>
          <div className="p-3 bg-white border border-[#DBE8F7] rounded-lg">
            <div className="text-xs text-[#52627A]">Assessed Components</div>
            <div className="text-xl font-bold text-[#1457D9] mt-0.5 tabular-nums">
              {timeline.assessedSkillsCount}
            </div>
          </div>
          <div className="p-3 bg-white border border-[#DBE8F7] rounded-lg">
            <div className="text-xs text-[#52627A]">Portfolio Skills</div>
            <div className="text-xl font-bold text-[#15243D] mt-0.5 tabular-nums">
              {timeline.totalSkillsTracked}
            </div>
          </div>
        </div>

        {/* Timeline body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-[#F8FBFE]">
          {timeline.timelineNodes.length === 0 ? (
            <div className="p-8 text-center text-[#52627A] text-xs bg-white rounded-lg border border-dashed border-[#DBE8F7]">
              No recorded skill evidence found yet. Take an assessment or add verified profile skills to begin.
            </div>
          ) : (
            timeline.timelineNodes.map((node) => (
              <div
                key={node.skillName}
                className="p-5 bg-white border border-[#DBE8F7] rounded-lg space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#DBE8F7] pb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-[#15243D]">{node.skillName}</span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
                        node.verificationLevel === 'VERIFIED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : node.verificationLevel === 'ASSESSED'
                          ? 'bg-[#EFF6FF] text-[#1457D9] border-[#BFDBFE]'
                          : 'bg-[#F1F6FC] text-[#4B5F7B] border-[#DBE8F7]'
                      }`}
                    >
                      {node.verificationLevel}
                    </span>
                  </div>
                  <div className="text-xs text-[#52627A] flex items-center gap-3">
                    <span>
                      Baseline Score: <strong className="text-[#15243D] tabular-nums">{node.currentScore}/100</strong>
                    </span>
                    <span>&middot;</span>
                    <span>{node.evidenceCount} Evidence Points</span>
                  </div>
                </div>

                {/* Evidence Records List */}
                <div className="space-y-2.5 pl-3 border-l-2 border-[#DBE8F7] ml-2">
                  {node.records.map((rec: EvidenceRecord) => (
                    <div
                      key={rec.id}
                      className="p-3 bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="p-1.5 bg-white border border-[#DBE8F7] rounded-lg mt-0.5">
                          {getSourceIcon(rec.sourceType)}
                        </div>
                        <div>
                          <div className="font-semibold text-[#15243D]">{rec.title}</div>
                          <div className="text-[11px] text-[#52627A] mt-0.5">
                            {rec.issuerOrProvider} &middot; {rec.detail}
                          </div>
                          {rec.url && (
                            <a
                              href={rec.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-[#1457D9] hover:underline inline-flex items-center gap-1 mt-1"
                            >
                              <span>View proof</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                            rec.isVerified
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-white text-[#52627A] border-[#DBE8F7]'
                          }`}
                        >
                          {rec.statusBadge || rec.sourceType}
                        </span>
                        <div className="text-[11px] text-[#52627A] mt-1 flex items-center justify-end gap-1">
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
        <div className="px-6 py-4 border-t border-[#DBE8F7] bg-white flex items-center justify-between gap-4">
          <span className="text-[11px] text-[#52627A]">
            Learning module completion constitutes study history rather than proctored exam verification.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Close Timeline
          </button>
        </div>
      </div>
    </div>
  );
};

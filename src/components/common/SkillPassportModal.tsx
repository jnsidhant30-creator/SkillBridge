import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, Share2, ShieldCheck, X } from 'lucide-react';
import { Student } from '../../types/user';

interface SkillPassportModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student;
}

export const SkillPassportModal: React.FC<SkillPassportModalProps> = ({
  isOpen,
  onClose,
  student,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const verifiedSkills = (student.skills || []).filter((s) => s.verified);
  const passportUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/passport/${student.uid}`
      : `/passport/${student.uid}`;

  const handleShare = async () => {
    try {
      await navigator.clipboard?.writeText(passportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F2347]/45 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Digital Skill Passport"
        className="bg-white rounded-lg max-w-2xl w-full p-5 sm:p-6 shadow-md max-h-[90vh] overflow-y-auto space-y-5 text-[#15243D] border border-[#DBE8F7] relative"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close skill passport modal"
          className="absolute right-5 top-5 p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-[#F1F6FC] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Passport Certificate Header */}
        <div className="text-center space-y-1.5 border-b border-[#DBE8F7] pb-4">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Verified Skill Passport</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#15243D]">
            Digital Skill Passport
          </h2>
          <p className="text-xs text-[#52627A]">
            SkillBridge Standard &middot; Verified Academic &amp; Assessment Record
          </p>
        </div>

        {/* Passport Identity Card */}
        <div className="bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] uppercase font-semibold text-[#1457D9] tracking-wider">
                Credential Holder
              </span>
              <h3 className="text-lg font-bold text-[#15243D]">{student.fullName}</h3>
              <p className="text-xs text-[#4B5F7B]">
                {student.degree} in {student.branch}
              </p>
              <p className="text-xs text-[#52627A] mt-0.5">
                {student.institutionName} &middot; Class of {student.graduationYear}
              </p>
            </div>

            <div className="sm:text-right sm:border-l sm:border-[#DBE8F7] sm:pl-6">
              <span className="text-[11px] uppercase font-semibold text-[#52627A] tracking-wider">
                Readiness Score
              </span>
              <p className="text-2xl sm:text-3xl font-bold text-[#15243D] tabular-nums">{student.readinessScore}%</p>
              <span className="text-xs text-emerald-700 font-semibold">
                {verifiedSkills.length} verified skills
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#DBE8F7] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52627A]">
            <span>Passport ID: SB-PASS-{(student.uid || 'std').toUpperCase()}</span>
            <span>Status: Active Record</span>
          </div>
        </div>

        {/* Verified Skills Matrix */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[#52627A]">
              Technical Competencies
            </h4>
            <span className="text-xs font-semibold text-emerald-700">
              {verifiedSkills.length} Verified Credentials
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(student.skills || []).map((skill) => (
              <div
                key={skill.name}
                className="p-3 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE] flex items-center justify-between text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-semibold text-[#15243D]">{skill.name}</span>
                    {skill.verified ? (
                      <span className="inline-flex items-center space-x-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#52627A] bg-slate-200 px-1.5 py-0.5 rounded">
                        Self-declared
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-[#52627A] block">
                    Score: {skill.score} / 100
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-base font-bold text-[#15243D] tabular-nums">
                    {skill.score}
                  </span>
                  <span className="text-[10px] text-[#52627A] block">/ 100 pts</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Certifications and Projects */}
        <div className="space-y-2 pt-2 border-t border-[#DBE8F7] text-xs">
          <h4 className="font-semibold text-[#52627A] text-[11px]">
            Academic &amp; Industry Projects
          </h4>
          <div className="space-y-2">
            {(student.projects || []).map((p, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE] flex items-start justify-between gap-3"
              >
                <div>
                  <span className="font-semibold text-[#15243D]">{p.title}</span>
                  <p className="text-[#52627A] text-[11px] mt-0.5">{p.description}</p>
                </div>
                <div className="flex flex-wrap gap-1 max-w-[150px] justify-end">
                  {p.technologies.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] bg-white border border-[#DBE8F7] text-[#15243D] px-1.5 py-0.5 rounded"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-[#DBE8F7] flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#52627A] flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-[#1457D9]" />
            Recorded in SkillBridge Credential Registry
          </span>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="px-3.5 py-2 rounded-lg border border-[#DBE8F7] bg-white hover:bg-[#F1F6FC] text-[#15243D] text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copied ? 'Link Copied' : 'Share Credential'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  GraduationCap,
  QrCode,
  School,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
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
  if (!isOpen) return null;

  const verifiedSkills = (student.skills || []).filter((s) => s.verified);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto space-y-6 text-slate-900 border border-slate-200 relative">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Passport Certificate Header */}
        <div className="text-center space-y-2 border-b border-slate-100 pb-5">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Cryptographically Verified Skill Passport</span>
          </div>
          <h2 className="text-2xl font-black tracking-tight text-slate-900">
            Digital Skill Passport
          </h2>
          <p className="text-xs text-slate-500">
            SkillBridge Standard · Academic-Industry Proctored Credential
          </p>
        </div>

        {/* Passport Identity Card */}
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 shadow-lg relative overflow-hidden space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] uppercase font-bold text-indigo-300 tracking-wider">
                Credential Holder
              </span>
              <h3 className="text-xl font-bold text-white">{student.fullName}</h3>
              <p className="text-xs text-slate-300">
                {student.degree} in {student.branch}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {student.institutionName} · Graduating {student.graduationYear}
              </p>
            </div>

            <div className="text-right sm:border-l sm:border-slate-800 sm:pl-6">
              <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                Readiness Index
              </span>
              <p className="text-3xl font-black text-white">{student.readinessScore}%</p>
              <span className="text-[11px] text-emerald-300 font-semibold">
                Tier-1 Workforce Ready
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
            <span>Passport ID: SB-PASS-{(student.uid || 'std').toUpperCase()}</span>
            <span>Issued: June 2026</span>
          </div>
        </div>

        {/* Verified Skills Matrix */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Verified Technical Competencies
            </h4>
            <span className="text-xs font-semibold text-emerald-700">
              {verifiedSkills.length} Verified Credentials
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(student.skills || []).map((skill) => (
              <div
                key={skill.name}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-bold text-slate-800">{skill.name}</span>
                    {skill.verified ? (
                      <span className="inline-flex items-center space-x-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 bg-slate-200 px-1.5 py-0.2 rounded">
                        Self-declared
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 block">
                    Score: {skill.score} / 100
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-base font-extrabold text-slate-900">
                    {skill.score}
                  </span>
                  <span className="text-[10px] text-slate-400 block">/ 100 pts</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Certifications and Projects */}
        <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
          <h4 className="font-bold uppercase tracking-wider text-slate-600 text-[11px]">
            Audited Academic & Industry Projects
          </h4>
          <div className="space-y-2">
            {(student.projects || []).map((p, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 flex items-start justify-between"
              >
                <div>
                  <span className="font-bold text-slate-800">{p.title}</span>
                  <p className="text-slate-600 text-[11px] mt-0.5">{p.description}</p>
                </div>
                <div className="flex flex-wrap gap-1 max-w-[150px] justify-end">
                  {p.technologies.map((t) => (
                    <span
                      key={t}
                      className="text-[9px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded"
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
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Verified on SkillBridge Academic Ledger
          </span>

          <div className="flex gap-2">
            <button
              onClick={() => {
                alert('Digital Skill Passport URL copied to clipboard: https://skillbridge.dev/passport/' + student.uid);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center space-x-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Credential</span>
            </button>
            <button
              onClick={() => {
                window.print();
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-sm"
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

import React from 'react';
import {
  GraduationCap,
  Briefcase,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandMark';

export const AuthBranding: React.FC = () => {
  return (
    <div className="rounded-lg bg-white p-6 sm:p-8 lg:p-10 text-[#15243D] border border-[#DBE8F7] flex flex-col justify-between h-full shadow-2xs">
      <div className="flex flex-col h-full justify-between gap-8">
        <div>
          <div className="mb-8">
            <BrandLogo markSize={34} />
          </div>

          <div className="space-y-4 max-w-md">
            <div className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#EFF6FF] border border-[#DBE8F7] text-[#1457D9] text-xs font-semibold">
              Unified Platform Access
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#15243D] tracking-tight leading-snug">
              One platform for verified skills, learning, and campus recruitment.
            </h1>
            <p className="text-sm text-[#52627A] leading-relaxed">
              Sign in or create a student account to access skill assessments, career roadmaps, internship applications, and institutional placement workflows.
            </p>
          </div>

          <div className="mt-7 space-y-3 text-xs sm:text-sm text-[#3B4B64]">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1457D9] shrink-0 mt-0.5" />
              <span>Shareable Skill Passports backed by structured assessments</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1457D9] shrink-0 mt-0.5" />
              <span>Direct internship and full-time application pipelines</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1457D9] shrink-0 mt-0.5" />
              <span>Cohort skill gap insights and employer matching</span>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-[#DBE8F7] grid grid-cols-3 gap-3 text-left">
          <div className="p-3 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]">
            <div className="flex items-center gap-1.5 text-[#15243D] mb-1">
              <GraduationCap className="w-4 h-4 text-[#1457D9]" />
              <span className="text-xs font-semibold">Students</span>
            </div>
            <p className="text-[11px] text-[#52627A] leading-snug">Skills &amp; applications</p>
          </div>

          <div className="p-3 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]">
            <div className="flex items-center gap-1.5 text-[#15243D] mb-1">
              <Briefcase className="w-4 h-4 text-[#1457D9]" />
              <span className="text-xs font-semibold">Employers</span>
            </div>
            <p className="text-[11px] text-[#52627A] leading-snug">Candidate evaluation</p>
          </div>

          <div className="p-3 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]">
            <div className="flex items-center gap-1.5 text-[#15243D] mb-1">
              <Building2 className="w-4 h-4 text-[#1457D9]" />
              <span className="text-xs font-semibold">Institutions</span>
            </div>
            <p className="text-[11px] text-[#52627A] leading-snug">Cohort readiness</p>
          </div>
        </div>
      </div>
    </div>
  );
};

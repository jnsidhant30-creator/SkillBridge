import React from 'react';
import { GraduationCap, Building2, Briefcase, ArrowRight } from 'lucide-react';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { navigateTo } from '../../utils/navigation';

export const AboutPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FBFE] text-[#15243D]">
      <PublicHeader activePath="/about" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
        <section className="max-w-3xl space-y-3">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#15243D]">
            Connecting education, verified skills, and real opportunities.
          </h1>
          <p className="text-sm sm:text-base text-[#4B5F7B] leading-relaxed">
            SkillBridge is built to close the gap between what students learn in classrooms and what employers look for during hiring. Instead of fragmented resumes and unverified self-assessments, SkillBridge gives students, academic institutions, and industry teams a shared platform to measure readiness and manage recruitment.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#15243D]">For Students</h2>
            <p className="text-sm text-[#52627A] leading-relaxed">
              Evaluate practical skills, discover targeted learning resources for specific gaps, maintain a shareable Skill Passport, and track internship and placement applications in one workspace.
            </p>
          </div>

          <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#15243D]">For Academic Institutions</h2>
            <p className="text-sm text-[#52627A] leading-relaxed">
              Monitor department and cohort skill readiness, review curriculum alignment against real employer role demands, and coordinate student internship and placement outcomes.
            </p>
          </div>

          <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center">
              <Briefcase className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#15243D]">For Employers</h2>
            <p className="text-sm text-[#52627A] leading-relaxed">
              Publish internships and entry-level roles with clear skill requirements, review candidate dossiers backed by assessment results, compare applicants, and schedule interviews directly.
            </p>
          </div>
        </section>

        <section className="bg-white rounded-lg border border-[#DBE8F7] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#15243D]">Ready to explore the platform?</h2>
            <p className="text-sm text-[#52627A]">
              Create a student, institution, or employer account to get started.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/register')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1457D9] hover:bg-[#1048B8] text-white text-sm font-semibold rounded-md transition-colors shrink-0 cursor-pointer"
          >
            <span>Create account</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};

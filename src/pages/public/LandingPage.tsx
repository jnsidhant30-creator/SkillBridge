import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  GraduationCap,
  Layers,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { navigateTo } from '../../utils/navigation';

interface LandingPageProps {
  onNavigate?: (path: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const go = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      navigateTo(path);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FBFE] text-[#15243D] font-sans antialiased">
      {/* 1. Top navigation bar */}
      <PublicHeader activePath="/" />

      <main className="flex-1">
        {/* 2. Hero section */}
        <section className="bg-white border-b border-[#DBE8F7]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-5">
                <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-[#15243D] leading-[1.2]">
                  Build your skills. Find the right opportunities.
                </h1>

                <p className="text-sm sm:text-base text-[#4B5F7B] leading-relaxed max-w-xl">
                  Assess your skills, identify career gaps, discover relevant job and internship opportunities, and connect with institutions and employers through SkillBridge.
                </p>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => go('/register')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1457D9] hover:bg-[#1048B8] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
                  >
                    <span>Get started</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#52627A]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1457D9] shrink-0" />
                    <span>Role-based workspaces</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1457D9] shrink-0" />
                    <span>Structured skill records</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#1457D9] shrink-0" />
                    <span>Application tracking</span>
                  </div>
                </div>
              </div>

              {/* Clean Illustrative Workspace Preview */}
              <div className="lg:col-span-6">
                <div className="bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg p-4 sm:p-5">
                  <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#DBE8F7]">
                    <div>
                      <p className="text-xs font-semibold text-[#15243D]">Illustrative Workspace Preview</p>
                      <p className="text-[11px] text-[#52627A]">Sample workflow overview inside SkillBridge</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-semibold text-[#1457D9]">
                      Workspace guide
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                    <div className="bg-white border border-[#DBE8F7] rounded-lg p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1457D9]">Skill profile</span>
                        <Award className="w-4 h-4 text-[#1457D9]" />
                      </div>
                      <p className="text-sm font-semibold text-[#15243D]">Skill Passport</p>
                      <p className="text-xs text-[#52627A] leading-relaxed">
                        Organizes verified skills, uploaded certifications, and assessment outcomes in one record.
                      </p>
                    </div>

                    <div className="bg-white border border-[#DBE8F7] rounded-lg p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1457D9]">Gap analysis</span>
                        <Compass className="w-4 h-4 text-[#1457D9]" />
                      </div>
                      <p className="text-sm font-semibold text-[#15243D]">Career Roadmap</p>
                      <p className="text-xs text-[#52627A] leading-relaxed">
                        Compares current proficiency against role requirements and recommends focused resources.
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-[#DBE8F7] rounded-lg p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#15243D]">Connected Role Portals</span>
                      <span className="text-[11px] text-[#52627A]">Role-verified access</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded bg-[#F8FBFE] border border-[#DBE8F7]">
                        <p className="text-xs font-semibold text-[#15243D]">Students</p>
                        <p className="text-[11px] text-[#52627A] mt-0.5">Learn &amp; apply</p>
                      </div>
                      <div className="p-2 rounded bg-[#F8FBFE] border border-[#DBE8F7]">
                        <p className="text-xs font-semibold text-[#15243D]">Institutions</p>
                        <p className="text-[11px] text-[#52627A] mt-0.5">Track cohorts</p>
                      </div>
                      <div className="p-2 rounded bg-[#F8FBFE] border border-[#DBE8F7]">
                        <p className="text-xs font-semibold text-[#15243D]">Employers</p>
                        <p className="text-[11px] text-[#52627A] mt-0.5">Evaluate talent</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. How SkillBridge works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
          <div className="max-w-2xl mb-7 space-y-2">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#15243D]">
              How SkillBridge works
            </h2>
            <p className="text-sm sm:text-base text-[#52627A]">
              A straightforward workflow connecting skill evaluation, focused learning, and hiring coordination.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 space-y-2.5">
              <div className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#EFF6FF] text-[#1457D9] text-sm font-bold border border-[#DBE8F7]">
                1
              </div>
              <h3 className="text-base font-semibold text-[#15243D]">Evaluate &amp; Document Skills</h3>
              <p className="text-sm text-[#52627A] leading-relaxed">
                Students complete domain assessments, record academic credentials, and build a structured Skill Passport.
              </p>
            </div>

            <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 space-y-2.5">
              <div className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#EFF6FF] text-[#1457D9] text-sm font-bold border border-[#DBE8F7]">
                2
              </div>
              <h3 className="text-base font-semibold text-[#15243D]">Identify Gaps &amp; Upskill</h3>
              <p className="text-sm text-[#52627A] leading-relaxed">
                Readiness tracking highlights missing role competencies and points learners toward relevant learning resources and mentors.
              </p>
            </div>

            <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 space-y-2.5">
              <div className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#EFF6FF] text-[#1457D9] text-sm font-bold border border-[#DBE8F7]">
                3
              </div>
              <h3 className="text-base font-semibold text-[#15243D]">Apply &amp; Coordinate Hiring</h3>
              <p className="text-sm text-[#52627A] leading-relaxed">
                Approved employers inspect candidate records, schedule interviews, and manage offers while institutions oversee student progress.
              </p>
            </div>
          </div>
        </section>

        {/* 4. For students, 5. For institutions, 6. For employers */}
        <section className="bg-white border-y border-[#DBE8F7]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-14 space-y-10">
            {/* 4. For students */}
            <div id="students" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-10 border-b border-[#DBE8F7]">
              <div className="lg:col-span-5 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1457D9]">
                  <GraduationCap className="w-4 h-4" />
                  <span>For students</span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#15243D]">
                  Build credible evidence of your practical skills
                </h2>
                <p className="text-sm text-[#52627A] leading-relaxed">
                  Organize completed assessments, certifications, projects, and internship applications in one structured student workspace.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <ClipboardCheck className="w-4 h-4 text-[#1457D9]" />
                    <span>Skill Assessments</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Evaluate technical and domain competencies with transparent feedback and scorecards.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <Award className="w-4 h-4 text-[#1457D9]" />
                    <span>Shareable Skill Passport</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Present verified skills and supporting certificates to employers with visibility controls.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <BookOpen className="w-4 h-4 text-[#1457D9]" />
                    <span>Learning Hub &amp; Mentors</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Follow curated resources for target roles and request guidance from mentors.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <Briefcase className="w-4 h-4 text-[#1457D9]" />
                    <span>Opportunity &amp; Offer Tracking</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Follow applications, interview schedules, and placement offers in chronological order.
                  </p>
                </div>
              </div>
            </div>

            {/* 5. For institutions */}
            <div id="institutions" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-10 border-b border-[#DBE8F7]">
              <div className="lg:col-span-5 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1457D9]">
                  <Building2 className="w-4 h-4" />
                  <span>For institutions</span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#15243D]">
                  Align academic cohorts with workforce expectations
                </h2>
                <p className="text-sm text-[#52627A] leading-relaxed">
                  Give department leads and placement cells clear visibility into cohort readiness, competency gaps, and student placement outcomes.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <Layers className="w-4 h-4 text-[#1457D9]" />
                    <span>Curriculum &amp; Gap Insights</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Compare student cohort skills against active industry role requirements across departments.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <UserCheck className="w-4 h-4 text-[#1457D9]" />
                    <span>Internship &amp; Placement Oversight</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Track student applications, internship progress, and verified placement confirmations.
                  </p>
                </div>
              </div>
            </div>

            {/* 6. For employers */}
            <div id="employers" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#1457D9]">
                  <Briefcase className="w-4 h-4" />
                  <span>For employers</span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-[#15243D]">
                  Evaluate applicants with clearer skill evidence
                </h2>
                <p className="text-sm text-[#52627A] leading-relaxed">
                  Publish structured opportunities, compare applicants side by side on verified skills, and coordinate interviews directly with candidates.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <Briefcase className="w-4 h-4 text-[#1457D9]" />
                    <span>Structured Opportunity Postings</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Specify required and preferred competencies clearly for internships and entry-level roles.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                    <ShieldCheck className="w-4 h-4 text-[#1457D9]" />
                    <span>Candidate Comparison &amp; Dossiers</span>
                  </div>
                  <p className="text-xs text-[#52627A] leading-relaxed">
                    Review applicant skill alignment, assessment records, and progress candidates through interviews to offer.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Skill verification and career development */}
        <section id="verification" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-14">
          <div className="max-w-2xl mb-7 space-y-2">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#15243D]">
              Skill verification and career development
            </h2>
            <p className="text-sm sm:text-base text-[#52627A]">
              Keep assessment outcomes, certifications, and learning progress connected so learners and hiring teams work from reliable records.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                <ClipboardCheck className="w-4 h-4 text-[#1457D9]" />
                <span>Verified Skill Evidence</span>
              </div>
              <p className="text-sm text-[#52627A] leading-relaxed">
                Separate completed assessment scores and institution-backed certifications from self-declared skills on your passport.
              </p>
            </div>

            <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                <Compass className="w-4 h-4 text-[#1457D9]" />
                <span>Focused Career Roadmaps</span>
              </div>
              <p className="text-sm text-[#52627A] leading-relaxed">
                Compare your existing skillset against specific target roles to see what prerequisites to strengthen before applying.
              </p>
            </div>

            <div className="bg-white border border-[#DBE8F7] rounded-lg p-5 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#15243D]">
                <ShieldCheck className="w-4 h-4 text-[#1457D9]" />
                <span>Verified Account Access</span>
              </div>
              <p className="text-sm text-[#52627A] leading-relaxed">
                Employer and institutional accounts pass administrative verification prior to publishing opportunities or viewing cohort data.
              </p>
            </div>
          </div>
        </section>

        {/* 8. Bottom sign-up / login call to action */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
          <div className="bg-white border border-[#DBE8F7] rounded-lg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="text-lg sm:text-xl font-bold text-[#15243D]">
                Start building your SkillBridge profile
              </h2>
              <p className="text-sm sm:text-base text-[#52627A]">
                Create an account to assess your readiness, track opportunities, or sign in to an existing student, institution, or employer workspace.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => go('/register')}
                className="px-5 py-2.5 bg-[#1457D9] hover:bg-[#1048B8] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => go('/login')}
                className="px-5 py-2.5 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] text-sm font-semibold rounded-md transition-colors cursor-pointer"
              >
                Sign in
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 9. Clean footer */}
      <PublicFooter />
    </div>
  );
};

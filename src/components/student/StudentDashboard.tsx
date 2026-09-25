import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FileCheck,
  Flame,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Application } from '../../types/application';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';

interface StudentDashboardProps {
  student: Student;
  opportunities: Opportunity[];
  applications: Application[];
  onNavigate: (tab: string) => void;
  onOpenPassport: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  student,
  opportunities,
  applications,
  onNavigate,
  onOpenPassport,
}) => {
  const verifiedCount = (student.skills || []).filter((s) => s.verified).length;
  const majorGapsCount = (student.skills || []).filter((s) => s.score < 60).length;

  return (
    <div className="space-y-6">
      {/* Hero / Readiness Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 border border-slate-800 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>SkillBridge Academic-Industry Platform</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome back, {student.fullName}
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
              {student.degree} in {student.branch} · {student.institutionName} · Graduation {student.graduationYear}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              id="student-dashboard-passport-btn"
              onClick={onOpenPassport}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-600/20 transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>View Verified Skill Passport</span>
            </button>
            <button
              onClick={() => onNavigate('opportunities')}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-semibold text-xs shadow-lg transition"
            >
              <span>Explore Matches</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Core Vital Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>Readiness Score</span>
              <Flame className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {student.readinessScore}%
              </span>
              <span className="text-xs text-emerald-400 font-semibold">
                {student.readinessScore >= 75 ? 'Industry Ready' : 'Emerging Ready'}
              </span>
            </div>
            <div className="w-full bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-amber-400 to-indigo-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${student.readinessScore}%` }}
              />
            </div>
          </div>

          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>Profile Integrity</span>
              <TrendingUp className="w-4 h-4 text-blue-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {student.profileCompletion}%
              </span>
              <span className="text-xs text-slate-400">Complete</span>
            </div>
            <div className="w-full bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-blue-500 h-full rounded-full"
                style={{ width: `${student.profileCompletion}%` }}
              />
            </div>
          </div>

          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>Verified Skills</span>
              <Award className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {verifiedCount}
              </span>
              <span className="text-xs text-slate-400">of {(student.skills || []).length} tested</span>
            </div>
            <p className="text-[11px] text-emerald-400/90 mt-2 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Proctored & credentialed
            </p>
          </div>

          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700/50">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-1">
              <span>Active Applications</span>
              <Briefcase className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-2xl font-bold text-white">
                {applications.length}
              </span>
              <span className="text-xs text-indigo-300 font-medium">In Pipeline</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              {applications.filter((a) => a.status === 'SHORTLISTED' || a.status === 'INTERVIEW').length} shortlisted / interview
            </p>
          </div>
        </div>
      </div>

      {/* Main Content 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Competency Matrix & Gaps */}
        <div className="lg:col-span-2 space-y-6">
          {/* Skill Diagnostic Overview */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Current Competency Portfolio
                </h2>
                <p className="text-xs text-slate-500">
                  Deterministic assessment scores verified across core engineering domains
                </p>
              </div>
              <button
                onClick={() => onNavigate('intelligence')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1"
              >
                <span>Full Intelligence View</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(student.skills || []).map((skill) => (
                <div
                  key={skill.name}
                  className="p-3 rounded-lg border border-slate-100 bg-slate-50/70 hover:bg-slate-50 transition flex items-center justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-1.5">
                      <span className="font-semibold text-xs text-slate-800">
                        {skill.name}
                      </span>
                      {skill.verified ? (
                        <span className="inline-flex items-center px-1.5 py-0.2 text-[10px] font-medium bg-emerald-100 text-emerald-800 rounded">
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-1.5 py-0.2 text-[10px] font-medium bg-slate-200 text-slate-600 rounded">
                          Self-Declared
                        </span>
                      )}
                    </div>
                    <div className="w-32 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          skill.score >= 75
                            ? 'bg-emerald-500'
                            : skill.score >= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${skill.score}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-slate-900">
                      {skill.score}
                    </span>
                    <span className="text-[10px] text-slate-400 block">/ 100</span>
                  </div>
                </div>
              ))}
            </div>

            {majorGapsCount > 0 && (
              <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200/80 flex flex-col sm:flex-row sm:items-start gap-3">
                <div className="p-1 rounded bg-amber-100 text-amber-700 sm:mt-0.5 w-fit">
                  <BookOpen className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-amber-900">
                    Remediation Recommended
                  </p>
                  <p className="text-amber-800 mt-0.5">
                    Spring Boot and DSA are identified as critical skill gaps for backend internship benchmarks. Take an assessment or view the learning roadmap to increase your match score.
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('intelligence')}
                  className="px-2.5 py-1 rounded bg-amber-600 text-white font-medium text-xs hover:bg-amber-700 transition self-start sm:self-auto"
                >
                  Bridge Gaps
                </button>
              </div>
            )}
          </div>

          {/* Recent Applications Pipeline */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Tracked Opportunities & Applications
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time status calculated with deterministic match scores
                </p>
              </div>
              <button
                onClick={() => onNavigate('applications')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {applications.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                No active applications. Browse opportunities to apply.
              </div>
            ) : (
              <div className="space-y-3">
                {applications.slice(0, 3).map((app) => (
                  <div
                    key={app.id}
                    className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition flex items-center justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-slate-900">
                          {app.opportunityTitle}
                        </span>
                        <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {app.opportunityType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{app.companyName}</p>
                    </div>

                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <span className="text-xs font-bold text-indigo-600">
                          {app.matchScore}% Match
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          Deterministic Score
                        </span>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
                          app.status === 'SHORTLISTED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : app.status === 'INTERVIEW'
                            ? 'bg-purple-100 text-purple-800'
                            : app.status === 'UNDER_REVIEW'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {app.status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Col: Quick Actions & Recommended Matches */}
        <div className="space-y-6">
          {/* Quick Assessment Launcher */}
          <div className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-xl p-5 border border-indigo-100">
            <div className="flex items-center space-x-2 text-indigo-900 font-bold text-sm mb-1">
              <FileCheck className="w-4 h-4 text-indigo-600" />
              <span>Skill Verification Hub</span>
            </div>
            <p className="text-xs text-indigo-800 mb-4 leading-relaxed">
              Take proctored multiple-choice benchmark assessments to earn verified skill badges and increase recruitment visibility.
            </p>
            <button
              id="dashboard-take-assessment-btn"
              onClick={() => onNavigate('assessments')}
              className="w-full py-2.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition text-center block"
            >
              Take Skill Assessment
            </button>
          </div>

          {/* Quick Learning Ecosystem Launcher */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Learning & Skill Gaps</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Remediate critical skill gaps with verified documentation, official tutorials, and track learning evidence.
            </p>
            <button
              id="dashboard-view-learning-btn"
              onClick={() => onNavigate('learning')}
              className="w-full py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs shadow-sm transition text-center block"
            >
              View Learning Resources →
            </button>
          </div>

          {/* Top Matched Opportunities */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              Matched for Your Profile
            </h2>
            <div className="space-y-3">
              {opportunities.slice(0, 2).map((opp) => (
                <div
                  key={opp.id}
                  className="p-3 rounded-lg border border-slate-100 hover:border-indigo-200 transition bg-slate-50/40"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-xs font-bold text-slate-900">
                        {opp.title}
                      </h3>
                      <p className="text-[11px] text-slate-500">{opp.companyName}</p>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                      Open
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-2 line-clamp-2">
                    {opp.description}
                  </p>
                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-[11px] font-semibold text-slate-700">
                      {opp.stipend}
                    </span>
                    <button
                      onClick={() => onNavigate('opportunities')}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      View Match →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

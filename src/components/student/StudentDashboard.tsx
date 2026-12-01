import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Compass,
  FileCheck,
  Flame,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Application } from '../../types/application';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';
import { Card, CardHeader } from '../common/ui/Card';
import { StatCard } from '../common/ui/StatCard';
import { Badge } from '../common/ui/Badge';
import { Button } from '../common/ui/Button';
import { ActionCard } from '../common/ui/ActionCard';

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
  const shortlistedCount = applications.filter(
    (a) => a.status === 'SHORTLISTED' || a.status === 'INTERVIEW'
  ).length;

  // Determine highest priority next action for the student
  const nextAction =
    verifiedCount === 0
      ? {
        title: 'Verify your first engineering skill',
        desc: 'Take a 15-minute benchmark assessment to earn verified proof of competency on your Skill Passport.',
        actionLabel: 'Take Assessment',
        targetTab: 'assessments',
      }
      : majorGapsCount > 0
        ? {
          title: `Address ${majorGapsCount} identified curriculum gap${majorGapsCount > 1 ? 's' : ''}`,
          desc: 'Review curated learning modules to improve sub-60 competency scores and qualify for more postings.',
          actionLabel: 'View Skill Gaps',
          targetTab: 'intelligence',
        }
        : applications.length === 0
          ? {
            title: 'Apply to verified opportunity matches',
            desc: 'Your profile meets criteria for active internship postings. Submit applications to start recruitment.',
            actionLabel: 'Explore Matches',
            targetTab: 'opportunities',
          }
          : {
            title: 'Track application progress & interviews',
            desc: `${applications.length} active application${applications.length > 1 ? 's' : ''} in pipeline. Keep your profile updated for recruiter review.`,
            actionLabel: 'View Applications',
            targetTab: 'applications',
          };

  const displayName = student.fullName?.trim() || (student as { name?: string }).name?.trim() || student.email?.split('@')[0] || 'Student';
  const degreeLine = [student.degree?.trim(), student.branch?.trim() ? `in ${student.branch.trim()}` : ''].filter(Boolean).join(' ');
  const academicSummary = [
    degreeLine,
    student.institutionName?.trim(),
    student.graduationYear ? `Class of ${student.graduationYear}` : '',
  ].filter(Boolean).join(' · ');

  return (
    <div className="space-y-4 w-full min-w-0 pb-8">
      {/* Student Header Card */}
      <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-bold text-xl sm:text-2xl text-[#15243D] tracking-tight">
              Hello, {displayName}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#52627A]">
            {academicSummary || 'Complete your academic profile to unlock personalized readiness metrics.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            id="student-dashboard-passport-btn"
            variant="secondary"
            size="sm"
            onClick={onOpenPassport}
            icon={<ShieldCheck className="w-4 h-4 text-emerald-600" />}
          >
            Skill Passport
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onNavigate('opportunities')}
            iconRight={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Explore Matches
          </Button>
        </div>
      </div>

      {/* Priority Focus Directive */}
      <div className="bg-[#EFF6FF] border border-[#DBE8F7] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-[#1457D9] text-white flex items-center justify-center shrink-0">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-[#1457D9] bg-white border border-[#DBE8F7] px-2 py-0.5 rounded">
                Next Focus
              </span>
              <h2 className="text-sm font-bold text-[#15243D]">
                {nextAction.title}
              </h2>
            </div>
            <p className="text-xs text-[#52627A] mt-1 max-w-2xl leading-relaxed">
              {nextAction.desc}
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => onNavigate(nextAction.targetTab)}
          className="shrink-0"
        >
          {nextAction.actionLabel}
        </Button>
      </div>

      {/* 4 Core Vital Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Readiness Index"
          value={`${student.readinessScore}%`}
          badge={
            <Badge variant={student.readinessScore >= 75 ? 'emerald' : 'amber'} size="sm">
              {student.readinessScore >= 75 ? 'Industry Ready' : 'Emerging'}
            </Badge>
          }
          icon={<Flame className="w-4 h-4 text-amber-500" />}
          progressPercent={student.readinessScore}
          progressColor={student.readinessScore >= 75 ? 'bg-emerald-500' : 'bg-amber-500'}
          subtext={student.readinessScore >= 75 ? 'Meets threshold for corporate matching' : 'Complete assessments to increase score'}
        />

        <StatCard
          label="Profile Completion"
          value={`${student.profileCompletion}%`}
          icon={<TrendingUp className="w-4 h-4 text-[#1457D9]" />}
          progressPercent={student.profileCompletion}
          progressColor="bg-[#1457D9]"
          subtext="Academic records, resume & bio verified"
        />

        <StatCard
          label="Verified Skills"
          value={`${verifiedCount} / ${(student.skills || []).length}`}
          badge={<Badge variant="emerald" size="sm">Proctored</Badge>}
          icon={<Award className="w-4 h-4 text-emerald-600" />}
          subtext="Evaluated through standardized benchmarks"
        />

        <StatCard
          label="Active Applications"
          value={applications.length}
          badge={<Badge variant="slate" size="sm">In Pipeline</Badge>}
          icon={<Briefcase className="w-4 h-4 text-[#15243D]" />}
          subtext={`${shortlistedCount} shortlisted or interview stage`}
        />
      </div>

      {/* Main Content Grid: Competency Portfolio & Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column (2 Cols): Competency Portfolio & Tracked Applications */}
        <div className="lg:col-span-2 space-y-5">
          {/* Competency Portfolio */}
          <Card padding="md">
            <CardHeader
              title="Competency Portfolio"
              subtitle="Standardized skill evaluation scores and credential verification status"
              action={
                <button
                  onClick={() => onNavigate('intelligence')}
                  className="text-xs font-bold text-[#1457D9] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Skill Intelligence</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(student.skills || []).map((skill) => (
                <div
                  key={skill.name}
                  className="p-3.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE] hover:bg-white transition flex items-center justify-between"
                  style={{ borderLeft: skill.verified ? '3px solid #10B981' : '3px solid #DBE8F7' }}
                >
                  <div className="space-y-1.5 flex-1 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-[#15243D]">
                        {skill.name}
                      </span>
                      {skill.verified ? (
                        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 rounded border border-emerald-200">
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold bg-white text-[#52627A] rounded border border-[#DBE8F7]">
                          Self-Declared
                        </span>
                      )}
                    </div>
                    <div className="w-full bg-[#E5EEF9] h-2 rounded-xs overflow-hidden">
                      <div
                        className={`h-full rounded-none transition-all duration-300 ${skill.score >= 75
                            ? 'bg-emerald-600'
                            : skill.score >= 50
                              ? 'bg-[#1457D9]'
                              : 'bg-rose-500'
                          }`}
                        style={{ width: `${skill.score}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-base font-extrabold text-[#15243D]">
                      {skill.score}
                    </span>
                    <span className="text-[10px] text-[#52627A] block font-semibold">/ 100</span>
                  </div>
                </div>
              ))}
            </div>

            {majorGapsCount > 0 && (
              <div className="mt-4 p-3.5 rounded-lg bg-amber-50/80 border border-amber-200 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="text-amber-900 font-semibold">
                    {majorGapsCount} skill {majorGapsCount === 1 ? 'domain requires' : 'domains require'} reinforcement to reach hiring thresholds.
                  </span>
                </div>
                <button
                  onClick={() => onNavigate('intelligence')}
                  className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs transition shrink-0 cursor-pointer shadow-xs"
                >
                  Review Roadmap
                </button>
              </div>
            )}
          </Card>

          {/* Recent Applications Pipeline */}
          <Card padding="md">
            <CardHeader
              title="Tracked Applications"
              subtitle="Active job and internship applications and current pipeline status"
              action={
                <button
                  onClick={() => onNavigate('applications')}
                  className="text-xs font-bold text-[#1457D9] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All ({applications.length})</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              }
            />

            {applications.length === 0 ? (
              <div className="text-center py-10 text-[#52627A] text-xs bg-[#F8FBFE] rounded-lg border border-dashed border-[#DBE8F7]">
                No active applications. Browse matched postings to apply.
              </div>
            ) : (
              <div className="space-y-2.5">
                {applications.slice(0, 3).map((app) => (
                  <div
                    key={app.id}
                    className="p-3.5 rounded-lg border border-[#DBE8F7] bg-white hover:border-[#1457D9] transition flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-[#15243D] truncate">
                          {app.opportunityTitle}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
                          {app.opportunityType}
                        </span>
                      </div>
                      <p className="text-xs text-[#52627A] truncate">{app.companyName}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right hidden sm:block">
                        <span className="text-xs font-bold text-[#1457D9]">
                          {app.matchScore}% Match
                        </span>
                      </div>

                      <Badge
                        variant={
                          app.status === 'SHORTLISTED'
                            ? 'emerald'
                            : app.status === 'INTERVIEW'
                              ? 'blue'
                              : app.status === 'UNDER_REVIEW'
                                ? 'indigo'
                                : 'slate'
                        }
                        size="sm"
                      >
                        {app.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column (1 Col): Launchers & Recommended Matches */}
        <div className="space-y-5">
          {/* Quick Actions Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            {/* Quick Assessment Launcher */}
            <Card padding="sm">
              <div className="flex items-center gap-2 text-[#15243D] font-bold text-xs mb-1.5">
                <div className="w-7 h-7 rounded-lg bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center shrink-0">
                  <FileCheck className="w-3.5 h-3.5" />
                </div>
                <span>Skill Verification</span>
              </div>
              <p className="text-[11px] text-[#52627A] mb-3 leading-relaxed">
                Take benchmark assessments to earn verified credentials on your Skill Passport.
              </p>
              <Button
                id="dashboard-take-assessment-btn"
                variant="primary"
                size="sm"
                onClick={() => onNavigate('assessments')}
                className="w-full h-8 text-xs font-bold"
              >
                Start Assessment
              </Button>
            </Card>

            {/* Quick Learning Launcher */}
            <Card padding="sm">
              <div className="flex items-center gap-2 text-[#15243D] font-bold text-xs mb-1.5">
                <div className="w-7 h-7 rounded-lg bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center shrink-0">
                  <BookOpen className="w-3.5 h-3.5" />
                </div>
                <span>Curated Learning</span>
              </div>
              <p className="text-[11px] text-[#52627A] mb-3 leading-relaxed">
                Access documentation and tutorials mapped directly to curriculum gap areas.
              </p>
              <Button
                id="dashboard-view-learning-btn"
                variant="secondary"
                size="sm"
                onClick={() => onNavigate('learning')}
                className="w-full h-8 text-xs font-semibold"
              >
                Browse Resources
              </Button>
            </Card>
          </div>

          {/* Recommended Matches */}
          <Card padding="md">
            <CardHeader
              title="Recommended Matches"
              subtitle="Opportunities aligned with your competency profile"
            />
            <div className="space-y-3">
              {opportunities.slice(0, 3).map((opp) => (
                <div
                  key={opp.id}
                  className="p-3.5 rounded-lg border border-[#DBE8F7] hover:border-[#1457D9] transition bg-[#F8FBFE]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-[#15243D] truncate">
                        {opp.title}
                      </h4>
                      <p className="text-xs text-[#52627A] truncate mt-0.5">{opp.companyName}</p>
                    </div>
                    <Badge variant="emerald" size="sm">Open</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-[#DBE8F7] text-xs">
                    <span className="font-semibold text-[#15243D] truncate">{opp.stipend}</span>
                    <button
                      onClick={() => onNavigate('opportunities')}
                      className="font-bold text-[#1457D9] hover:underline cursor-pointer flex items-center gap-0.5"
                    >
                      <span>Review</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

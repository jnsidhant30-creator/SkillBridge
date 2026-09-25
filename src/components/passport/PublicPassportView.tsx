import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Globe,
  Lock,
  Copy,
  Check,
  ExternalLink,
  Printer,
  Award,
  BookOpen,
  Code2,
  CheckCircle2,
  Building,
  GraduationCap,
  Calendar,
  Layers,
  ArrowLeft,
  Share2,
} from 'lucide-react';
import { PublicPassport } from '../../types/passport';
import { PassportService } from '../../services/passportService';

interface PublicPassportViewProps {
  studentId: string;
  onBackToApp?: () => void;
}

export const PublicPassportView: React.FC<PublicPassportViewProps> = ({
  studentId,
  onBackToApp,
}) => {
  const [loading, setLoading] = useState(true);
  const [passport, setPassport] = useState<PublicPassport | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPassport = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await PassportService.getPublicPassport(studentId);
        if (!data) {
          setError('This Skill Passport is private or has not been published yet.');
        } else {
          setPassport(data);
        }
      } catch (err: any) {
        console.error('Error fetching public passport:', err);
        setError('Unable to load public passport. Please check the URL.');
      } finally {
        setLoading(false);
      }
    };

    fetchPassport();
  }, [studentId]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">Verifying credential on academic ledger...</p>
        </div>
      </div>
    );
  }

  // Private or Not Found State
  if (error || !passport) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
          <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Passport is Private</h2>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            {error || 'The student has configured this Skill Passport to be private, or the link is invalid.'}
          </p>

          <div className="space-y-3">
            {onBackToApp && (
              <button
                id="passport-back-home-btn"
                onClick={onBackToApp}
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium transition-colors"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Return to SkillBridge
              </button>
            )}
            <a
              href="/"
              className="block text-xs text-slate-500 hover:text-slate-800 transition-colors"
            >
              Learn more about SkillBridge Digital Credentials
            </a>
          </div>
        </div>
      </div>
    );
  }

  const verifiedSkills = passport.skills.filter((s) => s.status === 'VERIFIED');
  const assessedSkills = passport.skills.filter((s) => s.status === 'ASSESSED');
  const selfDeclaredSkills = passport.skills.filter((s) => s.status === 'SELF_DECLARED');

  return (
    <div id="public-passport-view" className="min-h-screen bg-slate-50/70 pb-16">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-8 py-3.5 shadow-2xs">
        <div className="w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBackToApp && (
              <button
                id="public-passport-back-btn"
                onClick={onBackToApp}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                title="Back to SkillBridge"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 tracking-tight text-base sm:text-lg">
                SkillBridge <span className="text-emerald-600">Passport</span>
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-2xs font-semibold bg-emerald-100 text-emerald-800">
                <ShieldCheck className="w-3 h-3 mr-1 text-emerald-600" />
                SkillBridge Verified
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="public-passport-copy-btn"
              onClick={handleCopyLink}
              className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-medium transition-colors shadow-2xs"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  <span className="text-emerald-700 font-semibold">Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 mr-1 text-slate-500" />
                  <span>Share</span>
                </>
              )}
            </button>

            <button
              id="public-passport-print-btn"
              onClick={handlePrint}
              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium transition-colors shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5 mr-1" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full mx-auto px-4 sm:px-8 xl:px-10 pt-8 space-y-6">
        {/* Profile Academic Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm relative overflow-hidden">
          {/* Subtle background seal */}
          <div className="absolute right-[-20px] top-[-20px] opacity-5 pointer-events-none">
            <ShieldCheck className="w-64 h-64 text-emerald-600" />
          </div>

          <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  Authenticated Digital Portfolio
                </span>
                <span className="text-xs font-mono text-slate-400">
                  Ledger Hash: {passport.ledgerHash}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {passport.fullName}
              </h1>

              {passport.headline && (
                <p className="text-sm sm:text-base text-slate-700 font-medium">
                  {passport.headline}
                </p>
              )}

              {/* Institution and Degree Badges */}
              <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-xs text-slate-600 pt-1">
                <div className="flex items-center gap-1.5 font-medium text-slate-800">
                  <Building className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{passport.institutionName}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{passport.degree} in {passport.branch}</span>
                </div>

                {passport.graduationYear && (
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Graduating Class of {passport.graduationYear}</span>
                  </div>
                )}
              </div>

              {passport.bio && (
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl pt-2 leading-relaxed">
                  {passport.bio}
                </p>
              )}
            </div>

            {/* Overall Verified Readiness Index */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center shrink-0 w-full sm:w-44">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                Readiness Index
              </span>
              <span className="text-3xl font-black text-emerald-600 block mt-1">
                {passport.readinessScore}%
              </span>
              <span className="text-2xs text-slate-400 block mt-1">
                Proctored Academic & Industry Alignment
              </span>
            </div>
          </div>

          {/* Privacy Disclaimer Stamp */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-2xs text-slate-400">
            <ShieldAlert className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              SkillBridge Privacy Protection: Direct contact details, student registration numbers, and internal grade sheets are shielded from public indexation.
            </span>
          </div>
        </div>

        {/* Section: Technical Competencies & Skills */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Code2 className="w-5 h-5 text-emerald-600" />
                Verified Technical Competencies
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluated against industry benchmarks with explicit verification tiers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-2xs font-semibold">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                {verifiedSkills.length} Verified
              </span>
              <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-indigo-600" />
                {assessedSkills.length} Assessed
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                {selfDeclaredSkills.length} Self-Declared
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {passport.skills.map((skill) => {
              const isVerified = skill.status === 'VERIFIED';
              const isAssessed = skill.status === 'ASSESSED';

              return (
                <div
                  key={skill.name}
                  className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 text-sm">{skill.name}</span>
                        {isVerified && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-emerald-100 text-emerald-800">
                            <ShieldCheck className="w-3 h-3 mr-0.5 text-emerald-600" />
                            VERIFIED
                          </span>
                        )}
                        {isAssessed && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-bold bg-indigo-100 text-indigo-800">
                            <CheckCircle2 className="w-3 h-3 mr-0.5 text-indigo-600" />
                            ASSESSED
                          </span>
                        )}
                        {!isVerified && !isAssessed && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-2xs font-medium bg-slate-200/80 text-slate-700">
                            SELF-DECLARED
                          </span>
                        )}
                      </div>
                      <span className="text-2xs text-slate-500">{skill.category || 'Core Skill'}</span>
                    </div>

                    <div className="text-right">
                      <span className="text-base font-bold text-slate-800">{skill.score}</span>
                      <span className="text-2xs text-slate-400"> / 100</span>
                    </div>
                  </div>

                  {/* Score bar */}
                  <div className="w-full bg-slate-200/70 rounded-full h-1.5 mt-3 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full ${
                        isVerified
                          ? 'bg-emerald-600'
                          : isAssessed
                          ? 'bg-indigo-600'
                          : 'bg-slate-400'
                      }`}
                      style={{ width: `${Math.min(Math.max(skill.score, 5), 100)}%` }}
                    />
                  </div>

                  {skill.assessmentEvidence && (
                    <div className="mt-2 text-2xs text-slate-500 flex items-center justify-between">
                      <span>Proctored: {skill.assessmentEvidence.assessmentTitle}</span>
                      <span className="font-medium text-slate-700">Score: {skill.assessmentEvidence.score}%</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Section: Verified Certifications */}
        {passport.verifiedCertifications.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-emerald-600" />
                  Verified Certifications
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Accredited third-party certifications validated by educational proctors.
                </p>
              </div>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                {passport.verifiedCertifications.length} Authenticated
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {passport.verifiedCertifications.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/20 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900 text-sm">{c.name}</span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-2xs font-bold bg-emerald-100 text-emerald-800">
                        <Check className="w-3 h-3 mr-0.5" /> VERIFIED
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{c.issuingOrganization}</p>
                    {c.credentialId && (
                      <p className="text-2xs font-mono text-slate-400 mt-1">Credential ID: {c.credentialId}</p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-emerald-100/60 flex items-center justify-between text-2xs text-slate-500">
                    <span>Issued: {c.issueDate || 'Document Verified'}</span>
                    {c.credentialUrl && (
                      <a
                        href={c.credentialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 hover:underline flex items-center gap-1 font-semibold"
                      >
                        Verify Credential <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Section: Featured Projects */}
        {passport.projects && passport.projects.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-emerald-600" />
                  Portfolio Projects
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  End-to-end practical implementations and open-source contributions.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {passport.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="p-5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-slate-900 text-base">{proj.title}</h3>
                      {proj.verified && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-2xs font-semibold bg-emerald-100 text-emerald-800 shrink-0">
                          <ShieldCheck className="w-3 h-3 mr-1 text-emerald-600" />
                          Academic Verified
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-3">
                      {proj.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {proj.technologies.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded text-2xs font-medium bg-slate-100 text-slate-700"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    {proj.githubUrl && (
                      <a
                        href={proj.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-700 hover:text-slate-900 flex items-center gap-1 font-semibold"
                      >
                        GitHub Repo <ExternalLink className="w-3 h-3 text-slate-400" />
                      </a>
                    )}
                    {proj.liveUrl && (
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-600 hover:text-emerald-700 flex items-center gap-1 font-semibold"
                      >
                        Live Demo <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Section: Assessment & Learning Evidence */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Assessment Evidence */}
          {passport.assessmentEvidence && passport.assessmentEvidence.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                  Proctored Evaluation Records
                </h3>
                <p className="text-2xs text-slate-500 mt-0.5">
                  Assessment results logged on the SkillBridge testing ledger.
                </p>
              </div>

              <div className="space-y-3">
                {passport.assessmentEvidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/60 flex items-center justify-between"
                  >
                    <div>
                      <h4 className="font-semibold text-slate-800 text-xs">{ev.assessmentTitle}</h4>
                      <p className="text-2xs text-slate-400 mt-0.5">
                        {new Date(ev.submittedAt).toLocaleDateString()} · Proctored Standard
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-bold text-indigo-700">{ev.overallScore}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Learning Evidence */}
          {passport.learningEvidence && passport.learningEvidence.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-emerald-600" />
                    Learning Evidence
                  </h3>
                  <p className="text-2xs text-slate-500 mt-0.5">
                    Completed developmental modules.
                  </p>
                </div>
                <span className="text-2xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                  Evidence Only
                </span>
              </div>

              <div className="space-y-3">
                {passport.learningEvidence.map((le) => (
                  <div
                    key={le.id}
                    className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/60 flex items-center justify-between"
                  >
                    <div>
                      <h4 className="font-semibold text-slate-800 text-xs">{le.resourceTitle}</h4>
                      <p className="text-2xs text-slate-400 mt-0.5">
                        Competency: {le.skillName} · Provider: {le.provider}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="inline-flex items-center text-2xs font-semibold text-emerald-700">
                        <Check className="w-3 h-3 mr-0.5" /> Completed
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Footer Audit Seal */}
        <footer className="text-center py-6 text-xs text-slate-400 space-y-1">
          <p>
            Cryptographically sealed under SkillBridge Industry-Academia Alignment Protocol.
          </p>
          <p className="font-mono text-2xs">
            Ledger Record: {passport.ledgerHash} · Published: {new Date(passport.publishedAt).toLocaleDateString()}
          </p>
        </footer>
      </main>
    </div>
  );
};

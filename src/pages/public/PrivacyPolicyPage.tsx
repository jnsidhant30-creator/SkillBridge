import React from 'react';
import { Info } from 'lucide-react';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';

export const PrivacyPolicyPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FBFE] text-[#15243D]">
      <PublicHeader activePath="/privacy-policy" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#15243D]">
            Privacy Policy
          </h1>
          <p className="text-sm text-[#52627A] mt-2">
            How SkillBridge handles personal, academic, assessment, and recruitment records across student, institutional, and employer accounts.
          </p>
        </div>

        {/* Pre-launch owner verification notice */}
        <div
          role="note"
          className="mb-6 p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-950"
        >
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Pre-launch owner confirmation required</p>
            <p className="text-xs sm:text-sm text-amber-900 mt-1 leading-relaxed">
              Before live public or institutional launch, the platform owner must enter the registered operating entity name, office address, effective date, retention schedule, and dedicated privacy/grievance officer email address. Unconfirmed legal facts have not been fabricated.
            </p>
          </div>
        </div>

        <article className="bg-white rounded-lg border border-[#DBE8F7] p-6 sm:p-8 space-y-7 text-sm text-[#3B4B64] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">1. Scope and Platform Operator</h2>
            <p>
              This Privacy Policy explains how personal data is collected, used, stored, shared, and protected when you visit or use SkillBridge as a student, academic institution representative, or employer representative.
            </p>
            <div className="bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg p-4 text-xs sm:text-sm space-y-1.5">
              <p><span className="font-semibold text-[#15243D]">Operating Legal Entity:</span> Pending owner confirmation prior to launch</p>
              <p><span className="font-semibold text-[#15243D]">Registered Office Address:</span> Pending owner confirmation prior to launch</p>
              <p><span className="font-semibold text-[#15243D]">Privacy &amp; Grievance Officer Email:</span> Dedicated contact address must be configured prior to launch</p>
              <p><span className="font-semibold text-[#15243D]">Effective Date:</span> Pending owner publication date</p>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">2. Information We Collect</h2>
            <p>Depending on your account type and activity, SkillBridge processes the following categories of information:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <span className="font-semibold text-[#15243D]">Account &amp; Authentication Information:</span> Full name, email address, authentication method (email/password or Google Sign-In via Firebase Authentication), assigned role, and verification status.
              </li>
              <li>
                <span className="font-semibold text-[#15243D]">Profile &amp; Academic Details:</span> Institution name, program or degree, branch, graduation year, stated skills, bio, optional external profile links, and career targets.
              </li>
              <li>
                <span className="font-semibold text-[#15243D]">Assessments &amp; Learning Progress:</span> Assessment attempts, evaluated scores, skill-gap summaries, mentorship requests, and tracked learning resources.
              </li>
              <li>
                <span className="font-semibold text-[#15243D]">Uploaded Files:</span> Resumes, project links, and supporting certification files uploaded by users to Cloud Storage.
              </li>
              <li>
                <span className="font-semibold text-[#15243D]">Institution &amp; Employer Records:</span> Organization details, posted internships or jobs, application decisions, interview schedules, and placement/offer confirmations.
              </li>
              <li>
                <span className="font-semibold text-[#15243D]">Communications &amp; Operational Logs:</span> Direct workspace messages exchanged between authorized participants, platform notifications, and security/audit event records.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">3. How We Use Information</h2>
            <p>Collected data is used exclusively to operate core SkillBridge features:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Authenticating users and enforcing role-based security rules.</li>
              <li>Running skill assessments, computing readiness indicators, and maintaining student Skill Passports.</li>
              <li>Recommending role-relevant learning pathways and career alignment insights.</li>
              <li>Facilitating job and internship applications, interviews, and hiring evaluations.</li>
              <li>Providing verified academic institutions cohort readiness analytics and placement visibility.</li>
              <li>Preventing unauthorized access, verifying organizational registrations, and troubleshooting platform issues.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">4. Job and Internship Applications</h2>
            <p>
              When a student applies to an opportunity published by an approved employer, the applicant&apos;s profile details, relevant skills, uploaded resume, assessment summary, and application messages are made accessible to that employer and, where enabled under institutional oversight, authorized administrators of the student&apos;s affiliated institution to track internship and placement outcomes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">5. Data Sharing Between Authorized Participants</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <span className="font-semibold text-[#15243D]">Verified Employers:</span> Access candidate records submitted through opportunity applications or explicitly shared via public Skill Passport links.
              </li>
              <li>
                <span className="font-semibold text-[#15243D]">Verified Academic Institutions:</span> View cohort-level skill gaps, assessment engagement, and placement progress for affiliated students under platform security rules.
              </li>
              <li>
                <span className="font-semibold text-[#15243D]">Public Skill Passport Links:</span> When a student shares a <code className="text-xs bg-[#F1F6FC] px-1.5 py-0.5 rounded border border-[#DBE8F7]">/passport/:studentId</code> link, permitted profile fields and verified skill records are visible to recipients of that URL according to visibility settings.
              </li>
              <li>
                SkillBridge does not sell student, institutional, or employer personal data to third-party data brokers or advertisers.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">6. Authentication, Security Controls &amp; Service Providers</h2>
            <p>
              SkillBridge relies on Google Firebase infrastructure (Firebase Authentication, Cloud Firestore, Cloud Storage, and Cloud Functions) to manage user credentials, store records, and enforce role-based access rules, alongside standard TLS-encrypted web hosting delivery. Administrative review queues verify organization accounts before granting privileged access.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">7. Data Retention &amp; Account Deletion Requests</h2>
            <p>
              Account records, assessment histories, and application logs are retained for as long as an account remains active or as required by participating educational institutions and applicable law. Users may request correction of inaccurate profile records or account deletion once the platform owner&apos;s official support and grievance contact channel is configured prior to public launch.
            </p>
            <p className="text-xs text-[#52627A]">
              Exact archival schedules and deletion turnaround timelines must be confirmed and published by the platform owner before production onboarding.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">8. Browser Storage &amp; Essential Cookies</h2>
            <p>
              SkillBridge uses essential browser storage required by Firebase Authentication and session state management so signed-in sessions function properly. SkillBridge does not load third-party ad-tech trackers or cross-site behavioral advertising cookies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">9. User Rights &amp; Updates to This Policy</h2>
            <p>
              Users may review and update their profile details inside their workspace, request data correction or deletion, withdraw optional profile visibility, and raise privacy concerns through the official contact channel once configured. If material updates are made to this Privacy Policy, the revised policy and updated effective date will be posted on this page.
            </p>
          </section>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
};

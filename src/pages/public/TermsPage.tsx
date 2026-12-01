import React from 'react';
import { Info } from 'lucide-react';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';

export const TermsPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FBFE] text-[#15243D]">
      <PublicHeader activePath="/terms-and-conditions" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#15243D]">
            Terms &amp; Conditions
          </h1>
          <p className="text-sm text-[#52627A] mt-2">
            Terms governing access to and use of SkillBridge by students, academic institutions, and employer partners.
          </p>
        </div>

        <div
          role="note"
          className="mb-6 p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-950"
        >
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Pre-launch owner confirmation required</p>
            <p className="text-xs sm:text-sm text-amber-900 mt-1 leading-relaxed">
              Before live public launch, the platform owner must fill in the contracting legal entity name, governing jurisdiction, dispute resolution venue, effective date, and official legal/support email address. Unconfirmed legal facts have not been fabricated.
            </p>
          </div>
        </div>

        <article className="bg-white rounded-lg border border-[#DBE8F7] p-6 sm:p-8 space-y-7 text-sm text-[#3B4B64] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">1. Platform Purpose &amp; Eligibility</h2>
            <p>
              SkillBridge provides tools for skill evaluation, learning pathway tracking, portfolio presentation, institutional readiness analytics, and internship or early-career recruitment. By creating an account or accessing the service, you agree to abide by these Terms &amp; Conditions and provide accurate information appropriate to your selected account role.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">2. Account Registration &amp; Verification</h2>
            <p>
              SkillBridge maintains distinct account workflows for Students, Academic Institutions, and Employers. Institution and employer accounts undergo administrative verification prior to full activation. Account credentials are personal or organization-assigned and may not be shared improperly or used to misrepresent identity.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">3. Student Responsibilities</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Provide truthful academic, project, certification, and identity information.</li>
              <li>Complete skill assessments honestly without unauthorized assistance or manipulation.</li>
              <li>Upload only files, resumes, and credentials that you are authorized to submit.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">4. Institution Responsibilities</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Verify authorized institutional staff accessing cohort readiness and placement views.</li>
              <li>Use student analytics solely for academic advising, curriculum planning, and placement coordination.</li>
              <li>Maintain independent responsibility for academic policies, grading, and institutional accreditation.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">5. Industry &amp; Employer Responsibilities</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Publish accurate internship and job descriptions, eligibility criteria, and compensation or stipend terms.</li>
              <li>Evaluate candidate profiles and Skill Passports fairly in compliance with applicable employment laws.</li>
              <li>Treat applicant contact details, resumes, and assessment records confidentially for legitimate hiring purposes only.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">6. User-Generated Content &amp; Intellectual Property</h2>
            <p>
              Users retain ownership of original resumes, portfolios, and opportunity descriptions they upload or submit, while granting SkillBridge permission to store and display that content within authorized platform workflows. SkillBridge software, interface design, branding, and assessment structures remain the intellectual property of the platform operator.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">7. Acceptable Use &amp; Account Suspension</h2>
            <p>
              You may not scrape directories, probe or bypass access rules, upload malicious files, falsify records, or send unsolicited promotional messages through SkillBridge. Platform administrators may restrict, suspend, or terminate accounts that violate these terms, fail organizational verification, or threaten platform security. Users may also discontinue use of the service at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">8. Third-Party Services &amp; Platform Availability</h2>
            <p>
              SkillBridge integrates third-party cloud authentication and storage providers (including Google Firebase) and external learning or reference links. Platform availability may occasionally be affected by maintenance, connectivity issues, or upstream service interruptions.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">9. Disclaimers &amp; Limitation of Liability</h2>
            <p>
              SkillBridge facilitates skill evaluation and connections between learners, institutions, and employers, and does not guarantee internship offers, employment outcomes, compensation arrangements, or academic credits. Hiring decisions and academic determinations remain the responsibility of the respective employers and educational institutions. To the maximum extent permitted by applicable law, SkillBridge is provided on an &quot;as is&quot; and &quot;as available&quot; basis.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#15243D]">10. Changes to Terms, Governing Details &amp; Contact</h2>
            <p>
              These Terms &amp; Conditions may be updated as platform capabilities evolve, with updated terms published on this page. Formal contracting details must be confirmed by the platform owner prior to commercial rollout:
            </p>
            <div className="bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg p-4 text-xs sm:text-sm space-y-1.5">
              <p><span className="font-semibold text-[#15243D]">Contracting Legal Entity:</span> Pending owner confirmation prior to launch</p>
              <p><span className="font-semibold text-[#15243D]">Governing Law &amp; Dispute Venue:</span> Pending owner legal confirmation prior to launch</p>
              <p><span className="font-semibold text-[#15243D]">Official Legal &amp; Support Email:</span> Contact channel must be configured prior to launch</p>
            </div>
          </section>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
};

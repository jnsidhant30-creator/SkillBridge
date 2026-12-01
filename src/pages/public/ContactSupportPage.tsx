import React from 'react';
import { HelpCircle, ShieldCheck, KeyRound, Info } from 'lucide-react';
import { PublicHeader } from './PublicHeader';
import { PublicFooter } from './PublicFooter';
import { navigateTo } from '../../utils/navigation';

export const ContactSupportPage: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FBFE] text-[#15243D]">
      <PublicHeader activePath="/contact" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#15243D]">
            Support &amp; Verification Inquiries
          </h1>
          <p className="text-sm sm:text-base text-[#52627A] max-w-2xl">
            Guidance for students, partner universities, and employers using SkillBridge.
          </p>
        </div>

        <div
          role="note"
          className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-950"
        >
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Pre-launch owner action required</p>
            <p className="text-xs sm:text-sm text-amber-900 mt-1 leading-relaxed">
              Direct support inbox, Grievance Officer contact email, and registered organization address have not yet been provisioned in configuration and must be added by the site owner prior to live student or institutional launch.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#15243D]">Account &amp; Password Help</h2>
            <p className="text-sm text-[#52627A] leading-relaxed">
              Forgot your password or unable to access your registered account? Use the self-service password reset workflow linked from the sign-in page.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('/forgot-password')}
              className="text-sm font-semibold text-[#1457D9] hover:underline cursor-pointer"
            >
              Reset password &rarr;
            </button>
          </div>

          <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-base font-semibold text-[#15243D]">Institution &amp; Employer Verification</h2>
            <p className="text-sm text-[#52627A] leading-relaxed">
              New institutional and industry accounts enter a verification queue after registration and are reviewed by a platform administrator before dashboard access is enabled.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('/login')}
              className="text-sm font-semibold text-[#1457D9] hover:underline cursor-pointer"
            >
              Check sign-in status &rarr;
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#15243D] font-semibold">
            <HelpCircle className="w-5 h-5 text-[#1457D9]" />
            <span>Official Support &amp; Grievance Channel Details</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg p-4">
            <div>
              <p className="text-xs font-semibold text-[#52627A]">Support Email</p>
              <p className="mt-1 font-medium text-[#15243D]">Owner action required prior to launch</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#52627A]">Privacy / Grievance Officer</p>
              <p className="mt-1 font-medium text-[#15243D]">Owner action required prior to launch</p>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
};

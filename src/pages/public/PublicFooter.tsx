import React from 'react';
import { BrandLogo } from '../../components/common/BrandMark';
import { navigateTo } from '../../utils/navigation';

export const PublicFooter: React.FC = () => {
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    navigateTo(path);
  };

  return (
    <footer className="bg-white border-t border-[#DBE8F7] text-[#4B5F7B]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-[#DBE8F7]">
          <div className="md:col-span-2 space-y-3">
            <BrandLogo markSize={30} />
            <p className="text-sm text-[#52627A] max-w-md leading-relaxed">
              SkillBridge connects students, accredited academic institutions, and hiring employers around structured skill verification and transparent career pathways.
            </p>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold text-[#15243D]">Platform</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="/about" onClick={(e) => handleNav(e, '/about')} className="hover:text-[#1457D9] transition-colors">
                  About SkillBridge
                </a>
              </li>
              <li>
                <a href="/register" onClick={(e) => handleNav(e, '/register')} className="hover:text-[#1457D9] transition-colors">
                  Create account
                </a>
              </li>
              <li>
                <a href="/login" onClick={(e) => handleNav(e, '/login')} className="hover:text-[#1457D9] transition-colors">
                  Sign in
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold text-[#15243D]">Trust &amp; Legal</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="/privacy-policy" onClick={(e) => handleNav(e, '/privacy-policy')} className="hover:text-[#1457D9] transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/terms-and-conditions" onClick={(e) => handleNav(e, '/terms-and-conditions')} className="hover:text-[#1457D9] transition-colors">
                  Terms &amp; Conditions
                </a>
              </li>
              <li>
                <a href="/contact" onClick={(e) => handleNav(e, '/contact')} className="hover:text-[#1457D9] transition-colors">
                  Contact &amp; Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#52627A]">
          <p>&copy; {new Date().getFullYear()} SkillBridge. All rights reserved.</p>
          <p>
            Operated for students, institutions, and employers.
          </p>
        </div>
      </div>
    </footer>
  );
};

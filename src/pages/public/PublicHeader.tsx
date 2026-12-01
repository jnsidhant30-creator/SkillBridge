import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandMark';
import { navigateTo } from '../../utils/navigation';

interface PublicHeaderProps {
  activePath?: string;
}

export const PublicHeader: React.FC<PublicHeaderProps> = ({ activePath = '/' }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    navigateTo(path);
  };

  const navLinks = [
    { label: 'How it works', path: '/#how-it-works' },
    { label: 'For students', path: '/#students' },
    { label: 'For institutions', path: '/#institutions' },
    { label: 'For employers', path: '/#employers' },
    { label: 'About', path: '/about' },
  ];

  const handleAnchorOrRoute = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (path.startsWith('/#')) {
      const hashId = path.slice(2);
      if (window.location.pathname !== '/') {
        navigateTo('/');
        setTimeout(() => {
          document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      } else {
        document.getElementById(hashId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    navigateTo(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#DBE8F7]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <a
          href="/"
          onClick={(e) => handleNavClick(e, '/')}
          className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] rounded-md"
        >
          <BrandLogo markSize={32} />
        </a>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#4B5F7B] whitespace-nowrap">
          {navLinks.map((link) => {
            const isActive = activePath === link.path;
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleAnchorOrRoute(e, link.path)}
                className={`whitespace-nowrap transition-colors hover:text-[#1457D9] ${
                  isActive ? 'text-[#1457D9] font-semibold' : ''
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0 whitespace-nowrap">
            <a
              href="/login"
              onClick={(e) => handleNavClick(e, '/login')}
              className="whitespace-nowrap px-3.5 py-2 text-sm font-semibold text-[#15243D] hover:text-[#1457D9] rounded-md transition-colors"
            >
              Sign in
            </a>
            <a
              href="/register"
              onClick={(e) => handleNavClick(e, '/register')}
              className="whitespace-nowrap px-4 py-2 text-sm font-semibold text-white bg-[#1457D9] hover:bg-[#1048B8] rounded-md transition-colors shadow-xs"
            >
              Create account
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-md text-[#4B5F7B] hover:text-[#15243D] hover:bg-[#F1F6FC] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#DBE8F7] bg-white px-4 py-4 space-y-3">
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-2 text-sm font-medium text-[#4B5F7B]">
              {navLinks.map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => handleAnchorOrRoute(e, link.path)}
                  className="py-1.5 px-2 rounded-md hover:bg-[#F1F6FC] hover:text-[#1457D9]"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="pt-3 border-t border-[#DBE8F7] flex flex-col gap-2">
              <a
                href="/login"
                onClick={(e) => handleNavClick(e, '/login')}
                className="w-full text-center px-4 py-2.5 text-sm font-semibold text-[#15243D] bg-white border border-[#DBE8F7] rounded-md"
              >
                Sign in
              </a>
              <a
                href="/register"
                onClick={(e) => handleNavClick(e, '/register')}
                className="w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-[#1457D9] hover:bg-[#1048B8] rounded-md"
              >
                Create account
              </a>
          </div>
        </div>
      )}
    </header>
  );
};

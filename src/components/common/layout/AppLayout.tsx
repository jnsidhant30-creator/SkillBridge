/**
 * AppLayout Component
 * SkillBridge Platform
 *
 * Master shell layout providing consistent, fully functional sidebar navigation
 * across ALL SkillBridge modules (Student, Industry, Institution, Admin).
 * Encapsulates responsive drawer state, desktop persistent sidebar, unified top bar,
 * and accessible scrollable content container.
 */

import React, { useState } from 'react';
import { UserRole } from '../../../types/user';
import { navigateTo } from '../../../utils/navigation';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';

export interface AppLayoutProps {
  activeRole: UserRole;
  activeTab: string;
  onTabChange: (tab: string) => void;
  children: React.ReactNode;
  onOpenPassport?: () => void;
  onNavigate?: (actionUrl?: string) => void;
  pendingApprovalsCount?: number;
  applicationsCount?: number;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  activeRole,
  activeTab,
  onTabChange,
  children,
  onOpenPassport,
  onNavigate,
  pendingApprovalsCount = 0,
  applicationsCount = 0,
}) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const showSidebar = activeRole !== 'INSTITUTION';

  return (
    <div className="min-h-screen bg-[#F8FBFE] text-[#15243D] flex font-sans antialiased relative selection:bg-[#20BDF3]/20 selection:text-[#1457D9]">

      {/* Persistent Desktop Sidebar & Mobile Drawer (removed for Institution 3-column portal) */}
      {showSidebar && (
        <AppSidebar
          activeRole={activeRole}
          activeTab={activeTab}
          onTabChange={onTabChange}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          isMobileOpen={isMobileSidebarOpen}
          onMobileClose={() => setIsMobileSidebarOpen(false)}
          pendingApprovalsCount={pendingApprovalsCount}
          applicationsCount={applicationsCount}
        />
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden relative z-10">
        {/* Top Header */}
        <AppHeader
          activeRole={activeRole}
          activeTab={activeTab}
          onTabChange={onTabChange}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onOpenPassport={onOpenPassport}
          onNavigate={onNavigate}
          pendingApprovalsCount={pendingApprovalsCount}
        />

        {/* Dynamic Module Content View Area */}
        <main
          className={`flex-1 w-full space-y-5 min-w-0 ${
            showSidebar
              ? 'p-4 sm:p-5 lg:p-6 max-w-[1440px] mx-auto'
              : 'p-4 sm:p-6 lg:px-8 lg:py-6'
          }`}
        >
          {children}
        </main>

        {/* Global Platform Subdued Footer */}
        <footer className="border-t border-[#DBE8F7] bg-white py-3.5 px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#52627A]">
          <p className="font-medium">
            <span className="font-semibold text-[#15243D]">SkillBridge</span> &middot; Education, Skill Verification &amp; Career Pathways
          </p>
          <div className="flex items-center gap-4 font-medium">
            <a
              href="/privacy-policy"
              onClick={(e) => { e.preventDefault(); navigateTo('/privacy-policy'); }}
              className="hover:text-[#1457D9] transition-colors"
            >
              Privacy
            </a>
            <a
              href="/terms-and-conditions"
              onClick={(e) => { e.preventDefault(); navigateTo('/terms-and-conditions'); }}
              className="hover:text-[#1457D9] transition-colors"
            >
              Terms
            </a>
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); navigateTo('/contact'); }}
              className="hover:text-[#1457D9] transition-colors"
            >
              Support
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
};

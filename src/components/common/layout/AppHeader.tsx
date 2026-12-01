/**
 * AppHeader Component
 * SkillBridge Platform
 *
 * Universal top navigation header for all modules.
 * Provides mobile sidebar drawer toggle, dynamic breadcrumbs, system status indicator,
 * notification center, role badges, and user profile management.
 */

import React from 'react';
import {
  Menu,
  ChevronRight,
  Compass,
  MessageSquare,
  LogOut,
} from 'lucide-react';
import { UserRole } from '../../../types/user';
import { useFirebaseAuth } from '../../../context/AuthContext';
import { NotificationCenter } from '../NotificationCenter';

export interface AppHeaderProps {
  activeRole: UserRole;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onToggleMobileSidebar: () => void;
  onOpenPassport?: () => void;
  onNavigate?: (actionUrl?: string) => void;
  pendingApprovalsCount?: number;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  activeRole,
  activeTab,
  onTabChange,
  onToggleMobileSidebar,
  onOpenPassport,
  onNavigate,
}) => {
  const { currentUser, logout } = useFirebaseAuth();

  // Dynamic breadcrumb section title
  const getSectionTitle = (tab: string): string => {
    switch (tab) {
      // Student Tabs
      case 'dashboard':
        return 'Student Dashboard';
      case 'passport':
        return 'Skill Passport';
      case 'profile':
        return 'Profile & Academic Records';
      case 'student-career':
        return 'Career Roadmap & Milestones';
      case 'opportunities':
        return 'Explore Opportunities';
      case 'applications':
        return 'My Applications';
      case 'student-placements':
        return 'Placement Offers & Interviews';
      case 'assessments':
        return 'Skills Verification & Tests';
      case 'intelligence':
        return 'Skill Intelligence & Labor Demands';
      case 'learning':
        return 'Curated Learning Hub';
      case 'certifications':
        return 'Credentials & Certifications';
      case 'student-mentorship':
        return 'Student Mentorship Hub';
      case 'student-mentors':
        return 'Mentor Discovery';

      // Industry Tabs
      case 'industry-dashboard':
        return 'Recruitment Hub & Postings';
      case 'industry-pipeline':
        return 'Candidate Hiring Pipeline';
      case 'industry-matrix':
        return 'Candidate Comparison Matrix';
      case 'opportunity-candidates':
        return 'Opportunity Applicants Review';
      case 'industry-analytics':
        return 'Recruitment Analytics & Insights';
      case 'industry-mentorship':
        return 'Industry Mentorship Sessions';
      case 'industry-postings':
        return 'Opportunity Postings Management';

      // Institution Tabs
      case 'inst-overview':
        return 'Institution Dashboard';
      case 'inst-readiness':
        return 'Readiness & Cohorts';
      case 'inst-skills':
        return 'Skill Intelligence';
      case 'inst-gaps':
        return 'Curriculum Alignment & Skill Gaps';
      case 'inst-demand':
        return 'Industry Demand Analytics';
      case 'inst-supply-demand':
        return 'Supply vs Demand Analysis';
      case 'inst-internships':
        return 'Internship Programs & Cohorts';
      case 'inst-applications':
        return 'Student Applications Pipeline';
      case 'inst-recruitment':
        return 'Industry Recruitment Status';
      case 'inst-placements':
        return 'Student Placements & Outcomes';
      case 'inst-learning':
        return 'Cohort Learning Progress';
      case 'inst-career-targets':
        return 'Student Career Targets & Trends';
      case 'inst-certifications':
        return 'Accreditation & Certifications';
      case 'institution-collaborations':
        return 'Faculty & Industry Collaborations';

      // Admin Tabs
      case 'admin-overview':
      case 'admin-portal':
        return 'Overview & Operational Metrics';
      case 'admin-institutions':
        return 'Institution Accreditation & Directory';
      case 'admin-industries':
        return 'Industry Partners & Employers';
      case 'admin-students':
        return 'Student Directory & Passports';
      case 'admin-users':
        return 'All Users & RBAC Governance';
      case 'admin-approvals':
        return 'Accreditation & Approval Center';
      case 'admin-opportunities':
        return 'Opportunity Moderation';
      case 'admin-applications':
        return 'Application Oversight';
      case 'admin-reports':
        return 'Platform Analytics & Reports';
      case 'admin-audit-logs':
        return 'Administrative Audit Logs';
      case 'admin-settings':
        return 'Platform Governance Settings';

      // Shared Tabs
      case 'discover':
        return 'Directory Search & Talent Hub';
      case 'messages':
        return 'Direct Communications';

      default:
        return 'Platform Operations';
    }
  };

  const getRoleLabel = (role: UserRole): string => {
    switch (role) {
      case 'ADMIN':
        return 'Platform Admin';
      case 'STUDENT':
        return 'Student';
      case 'INDUSTRY':
        return 'Industry Partner';
      case 'INSTITUTION':
        return 'Academic Institution';
      default:
        return 'User';
    }
  };

  const isInstitutionPortal = activeRole === 'INSTITUTION';

  return (
    <header className="h-16 bg-white border-b border-[#DBE8F7] px-4 sm:px-6 flex items-center justify-between select-none shrink-0 sticky top-0 z-30 shadow-2xs">
      {/* Left: Mobile Drawer Button (non-Institution) & Branding / Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        {!isInstitutionPortal && (
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="lg:hidden p-2 -ml-2 text-[#4B5F7B] hover:text-[#15243D] hover:bg-[#F1F6FC] rounded-lg transition-colors cursor-pointer"
            aria-label="Toggle navigation drawer"
          >
            <Menu className="w-5 h-5 text-[#1457D9]" />
          </button>
        )}

        <div className="flex items-center gap-2 text-xs min-w-0">
          {isInstitutionPortal ? (
            <button
              type="button"
              onClick={() => onTabChange('inst-overview')}
              className="font-bold text-[#1457D9] hover:text-[#1048B8] transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] rounded"
            >
              SkillBridge
            </button>
          ) : (
            <span className="font-semibold text-[#52627A] hidden sm:inline">
              SkillBridge
            </span>
          )}
          <ChevronRight
            className={`w-3.5 h-3.5 text-[#A5B4C7] shrink-0 ${
              isInstitutionPortal ? 'inline' : 'hidden sm:inline'
            }`}
          />
          <span className="font-bold text-[#15243D] text-sm sm:text-base tracking-tight truncate max-w-[180px] sm:max-w-xs md:max-w-md">
            {getSectionTitle(activeTab)}
          </span>
        </div>
      </div>

      {/* Right: Quick Actions, Notifications & Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick Tabs (Desktop) */}
        <div className="hidden xl:flex items-center gap-1.5 mr-1">
          <button
            type="button"
            onClick={() => onTabChange('discover')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'discover'
                ? 'bg-[#EFF6FF] text-[#1457D9] border border-[#BFDBFE]'
                : 'text-[#52627A] hover:text-[#15243D] hover:bg-[#F1F6FC]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[#1457D9]" />
            <span>Discover</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('messages')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'messages'
                ? 'bg-[#EFF6FF] text-[#1457D9] border border-[#BFDBFE]'
                : 'text-[#52627A] hover:text-[#15243D] hover:bg-[#F1F6FC]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#1457D9]" />
            <span>Messages</span>
          </button>

        </div>

        {/* Notifications Popover */}
        <NotificationCenter
          activeRole={activeRole}
          currentUserId={currentUser?.uid}
          onNavigate={onNavigate}
        />

        {/* User Profile Chip */}
        <div className="flex items-center gap-2 pl-2 border-l border-[#DBE8F7]">
          <div className="w-8 h-8 rounded-lg bg-[#1457D9] flex items-center justify-center text-white font-semibold text-xs overflow-hidden border border-[#1048B8]">
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || 'User'}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              currentUser?.displayName?.[0] ||
              currentUser?.email?.[0]?.toUpperCase() ||
              'U'
            )}
          </div>

          <div className="hidden xl:flex flex-col text-left">
            <span className="text-xs font-semibold text-[#15243D] truncate max-w-[120px]">
              {currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User'}
            </span>
            <span className="text-[10px] text-[#52627A] font-medium">
              {getRoleLabel(activeRole)}
            </span>
          </div>

          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className="p-1.5 text-[#52627A] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

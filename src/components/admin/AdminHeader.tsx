/**
 * AdminHeader Component
 * SkillBridge Platform
 *
 * Professional top bar with breadcrumbs, system status indicator,
 * notification icon, and operator profile.
 */

import React from 'react';
import { Menu, Shield, User, Bell, ChevronRight, Activity } from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';

interface AdminHeaderProps {
  activeTab: string;
  onToggleMobileSidebar: () => void;
  pendingApprovalsCount?: number;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  activeTab,
  onToggleMobileSidebar,
  pendingApprovalsCount = 0,
}) => {
  const { currentUser } = useFirebaseAuth();

  const getPageTitle = (tab: string) => {
    switch (tab) {
      case 'admin-overview':
        return 'Overview & Metrics';
      case 'admin-institutions':
        return 'Institution Directory & Verification';
      case 'admin-industries':
        return 'Industry Partners & Companies';
      case 'admin-students':
        return 'Student Directory & Passports';
      case 'admin-users':
        return 'All Users & Access Governance';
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
        return 'Platform Settings';
      default:
        return 'Administration';
    }
  };

  return (
    <header className="h-16 bg-white border-b border-[#DBE8F7] px-4 sm:px-6 flex items-center justify-between select-none shrink-0 sticky top-0 z-30 shadow-2xs">
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobileSidebar}
          className="lg:hidden p-2 -ml-2 text-[#4B5F7B] hover:text-[#15243D] hover:bg-[#F1F6FC] rounded-lg transition-colors cursor-pointer"
          aria-label="Toggle navigation drawer"
        >
          <Menu className="w-5 h-5 text-[#1457D9]" />
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#52627A] hidden sm:inline">SkillBridge</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#A5B4C7] hidden sm:inline" />
          <span className="font-bold text-[#15243D] text-sm sm:text-base tracking-tight truncate max-w-[200px] sm:max-w-none">
            {getPageTitle(activeTab)}
          </span>
        </div>
      </div>

      {/* Right: Profile */}
      <div className="flex items-center gap-3">
        {/* Admin User Chip */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1457D9] font-semibold flex items-center justify-center text-xs border border-[#DBE8F7]">
            <Shield className="w-4 h-4 text-[#1457D9]" />
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-semibold text-[#15243D] truncate max-w-[140px]">
              {currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Administrator'}
            </span>
            <span className="text-[11px] font-medium text-[#1457D9]">
              Platform Admin
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

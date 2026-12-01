import React from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCheck,
  GraduationCap,
  Layers,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { UserRole } from '../../../types/user';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export interface NavGroup {
  title?: string;
  items: NavItem[];
}

interface SidebarProps {
  activeRole: UserRole;
  activeTab: string;
  onTabChange: (tab: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeRole,
  activeTab,
  onTabChange,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen = false,
  onMobileClose,
}) => {
  const getNavGroups = (): NavGroup[] => {
    if (activeRole === 'STUDENT') {
      return [
        {
          title: 'Core',
          items: [
            { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
            { id: 'student-career', label: 'Career Guidance', icon: <Compass className="w-4 h-4 shrink-0" /> },
            { id: 'profile', label: 'My Profile', icon: <User className="w-4 h-4 shrink-0" /> },
            { id: 'passport', label: 'Skill Passport', icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
          ],
        },
        {
          title: 'Skills & Learning',
          items: [
            { id: 'intelligence', label: 'Skill Intelligence', icon: <TrendingUp className="w-4 h-4 shrink-0" /> },
            { id: 'assessments', label: 'Assessments', icon: <FileCheck className="w-4 h-4 shrink-0" /> },
            { id: 'learning', label: 'Learning Resources', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
            { id: 'certifications', label: 'Certifications', icon: <Award className="w-4 h-4 shrink-0" /> },
          ],
        },
        {
          title: 'Opportunities',
          items: [
            { id: 'opportunities', label: 'Opportunities', icon: <Briefcase className="w-4 h-4 shrink-0" /> },
            { id: 'applications', label: 'Applications', icon: <Layers className="w-4 h-4 shrink-0" /> },
            { id: 'student-placements', label: 'Offers & Interviews', icon: <UserCheck className="w-4 h-4 shrink-0" /> },
            { id: 'student-analytics', label: 'My Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
          ],
        },
        {
          title: 'Community',
          items: [
            { id: 'student-mentors', label: 'Find Mentors', icon: <Users className="w-4 h-4 shrink-0" /> },
            { id: 'student-mentorship', label: 'My Mentorship', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
            { id: 'discover', label: 'Discover Hub', icon: <Compass className="w-4 h-4 shrink-0" /> },
            { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
          ],
        },
      ];
    }

    if (activeRole === 'INDUSTRY') {
      return [
        {
          title: 'Hiring & Recruitment',
          items: [
            { id: 'industry-dashboard', label: 'Recruitment Hub', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
            { id: 'industry-pipeline', label: 'Candidate Pipeline', icon: <Layers className="w-4 h-4 shrink-0" /> },
            { id: 'industry-matrix', label: 'Comparison Matrix', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
            { id: 'industry-postings', label: 'Manage Postings', icon: <Briefcase className="w-4 h-4 shrink-0" /> },
          ],
        },
        {
          title: 'Ecosystem',
          items: [
            { id: 'industry-mentorship', label: 'Mentorship Hub', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
            { id: 'industry-analytics', label: 'Talent Analytics', icon: <TrendingUp className="w-4 h-4 shrink-0" /> },
            { id: 'discover', label: 'Discover Hub', icon: <Compass className="w-4 h-4 shrink-0" /> },
            { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
          ],
        },
      ];
    }

    if (activeRole === 'INSTITUTION') {
      return [
        {
          title: 'Institutional Telemetry',
          items: [
            { id: 'inst-overview', label: 'Readiness & Overview', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
            { id: 'inst-gaps', label: 'Curriculum Gaps', icon: <TrendingUp className="w-4 h-4 shrink-0" /> },
            { id: 'institution-collaborations', label: 'Faculty Collaborations', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
          ],
        },
        {
          title: 'Ecosystem',
          items: [
            { id: 'discover', label: 'Discover Hub', icon: <Compass className="w-4 h-4 shrink-0" /> },
            { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
          ],
        },
      ];
    }

    if (activeRole === 'ADMIN') {
      return [
        {
          title: 'Platform Administration',
          items: [
            { id: 'admin-portal', label: 'Admin Portal', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
            { id: 'discover', label: 'Discover Hub', icon: <Compass className="w-4 h-4 shrink-0" /> },
            { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
          ],
        },
      ];
    }

    return [];
  };

  const navGroups = getNavGroups();

  const handleItemClick = (id: string) => {
    onTabChange(id);
    if (onMobileClose) {
      onMobileClose();
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#DBE8F7] select-none">
      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group, gIdx) => (
          <div key={gIdx} className="space-y-1">
            {group.title && !isCollapsed && (
              <p className="px-3 text-xs font-semibold text-[#52627A] mb-1.5">
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleItemClick(item.id)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-[#1457D9] text-white'
                        : 'text-[#4B5F7B] hover:text-[#15243D] hover:bg-[#F2F7FF]'
                    } ${isCollapsed ? 'justify-center px-2' : ''}`}
                  >
                    <span className={isActive ? 'text-white' : 'text-[#70819B] group-hover:text-[#1457D9]'}>
                      {item.icon}
                    </span>
                    {!isCollapsed && (
                      <span className="truncate text-left flex-1">{item.label}</span>
                    )}
                    {!isCollapsed && item.badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Collapse Toggle Footer */}
      <div className="p-2 border-t border-[#DBE8F7] hidden lg:block bg-[#F8FBFF]">
        <button
          onClick={onToggleCollapse}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs text-[#52627A] hover:text-[#15243D] hover:bg-white rounded-md border border-transparent hover:border-[#DBE8F7] transition cursor-pointer"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4 text-[#1457D9]" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4 text-[#1457D9]" />
              <span className="text-[11px] font-bold tracking-tight">Collapse Navigation</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ease-in-out h-[calc(100vh-3.75rem)] sticky top-[3.75rem] z-30 ${
          isCollapsed ? 'w-20' : 'w-60'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-[#0F2347]/45 z-50 lg:hidden"
          onClick={onMobileClose}
        >
          <div
            className="w-72 max-w-[85vw] h-full bg-white shadow-md"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

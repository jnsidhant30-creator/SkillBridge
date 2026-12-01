/**
 * AppSidebar Component
 * SkillBridge Platform
 *
 * Universal, role-aware collapsible navigation sidebar.
 * Uses the Admin sidebar as the canonical visual and interaction standard across
 * Student, Industry, Institution, and Admin modules.
 */

import React from 'react';
import {
  LayoutDashboard,
  Building2,
  Briefcase,
  GraduationCap,
  Users,
  CheckCircle2,
  FolderKanban,
  FileText,
  BarChart3,
  History,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X,
  Compass,
  Award,
  BookOpen,
  Search,
  MessageSquare,
  Layers,
  TrendingUp,
} from 'lucide-react';
import { UserRole } from '../../../types/user';
import { useFirebaseAuth } from '../../../context/AuthContext';
import { BrandMark } from '../BrandMark';
import { SidebarNavigationItem, NavItemConfig } from './SidebarNavigationItem';

export interface AppNavGroup {
  title: string;
  items: NavItemConfig[];
}

export interface AppSidebarProps {
  activeRole: UserRole;
  activeTab: string;
  onTabChange: (tab: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
  pendingApprovalsCount?: number;
  applicationsCount?: number;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeRole,
  activeTab,
  onTabChange,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen = false,
  onMobileClose,
  pendingApprovalsCount = 0,
  applicationsCount = 0,
}) => {
  const { logout } = useFirebaseAuth();

  // Role-specific navigation hierarchies
  const getNavGroups = (): AppNavGroup[] => {
    // 1. ADMIN MODULE NAVIGATION
    if (activeRole === 'ADMIN') {
      return [
        {
          title: 'Platform Overview',
          items: [
            {
              id: 'admin-overview',
              label: 'Overview & Metrics',
              icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'admin-approvals',
              label: 'Approvals & Accreditation',
              icon: <CheckCircle2 className="w-4 h-4 shrink-0" />,
              badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
              badgeVariant: 'warning',
            },
          ],
        },
        {
          title: 'Directory & Management',
          items: [
            {
              id: 'admin-institutions',
              label: 'Institutions',
              icon: <Building2 className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'admin-industries',
              label: 'Industries & Companies',
              icon: <Briefcase className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'admin-students',
              label: 'Students & Passports',
              icon: <GraduationCap className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'admin-users',
              label: 'All Users & RBAC',
              icon: <Users className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Workflows & Moderation',
          items: [
            {
              id: 'admin-opportunities',
              label: 'Opportunities',
              icon: <FolderKanban className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'admin-applications',
              label: 'Applications',
              icon: <FileText className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Analytics & Governance',
          items: [
            {
              id: 'admin-reports',
              label: 'Reports & Analytics',
              icon: <BarChart3 className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'admin-audit-logs',
              label: 'Audit Logs',
              icon: <History className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'admin-settings',
              label: 'Settings',
              icon: <Settings className="w-4 h-4 shrink-0" />,
            },
          ],
        },
      ];
    }

    // 2. STUDENT MODULE NAVIGATION
    if (activeRole === 'STUDENT') {
      return [
        {
          title: 'Overview & Identity',
          items: [
            {
              id: 'dashboard',
              label: 'Dashboard',
              icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'passport',
              label: 'Skill Passport',
              icon: <Award className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'profile',
              label: 'Profile & Academics',
              icon: <GraduationCap className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'student-career',
              label: 'Career Roadmap',
              icon: <Compass className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Opportunities & Placement',
          items: [
            {
              id: 'opportunities',
              label: 'Explore Opportunities',
              icon: <Briefcase className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'applications',
              label: 'My Applications',
              icon: <FileText className="w-4 h-4 shrink-0" />,
              badge: applicationsCount > 0 ? applicationsCount : undefined,
              badgeVariant: 'brand',
            },
            {
              id: 'student-placements',
              label: 'Placements & Offers',
              icon: <CheckCircle2 className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Skills & Verification',
          items: [
            {
              id: 'assessments',
              label: 'Assessments & Tests',
              icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'intelligence',
              label: 'Skill Intelligence',
              icon: <BarChart3 className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'learning',
              label: 'Learning Hub',
              icon: <BookOpen className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'certifications',
              label: 'Certifications',
              icon: <Award className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Network & Community',
          items: [
            {
              id: 'student-mentorship',
              label: 'Mentorship Hub',
              icon: <Users className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'student-mentors',
              label: 'Find Mentors',
              icon: <Search className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'discover',
              label: 'Directory Search',
              icon: <Compass className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'messages',
              label: 'Messages',
              icon: <MessageSquare className="w-4 h-4 shrink-0" />,
            },
          ],
        },
      ];
    }

    // 3. INDUSTRY MODULE NAVIGATION
    if (activeRole === 'INDUSTRY') {
      return [
        {
          title: 'Hiring & Pipelines',
          items: [
            {
              id: 'industry-dashboard',
              label: 'Recruitment Hub',
              icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'industry-pipeline',
              label: 'Candidate Pipeline',
              icon: <FolderKanban className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'industry-matrix',
              label: 'Comparison Matrix',
              icon: <Layers className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'industry-postings',
              label: 'Manage Postings',
              icon: <Briefcase className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Analytics & Sourcing',
          items: [
            {
              id: 'industry-analytics',
              label: 'Talent Analytics',
              icon: <TrendingUp className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'discover',
              label: 'Candidate Search',
              icon: <Search className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Engagement & Network',
          items: [
            {
              id: 'industry-mentorship',
              label: 'Mentorship Sessions',
              icon: <Users className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'messages',
              label: 'Candidate Messages',
              icon: <MessageSquare className="w-4 h-4 shrink-0" />,
            },
          ],
        },
      ];
    }

    // 4. INSTITUTION MODULE NAVIGATION
    if (activeRole === 'INSTITUTION') {
      return [
        {
          title: 'Institutional Oversight',
          items: [
            {
              id: 'inst-overview',
              label: 'Institution Dashboard',
              icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-readiness',
              label: 'Readiness & Cohorts',
              icon: <BarChart3 className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-skills',
              label: 'Skill Intelligence',
              icon: <BarChart3 className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-gaps',
              label: 'Curriculum & Skill Gaps',
              icon: <Layers className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-demand',
              label: 'Industry Demand',
              icon: <TrendingUp className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-supply-demand',
              label: 'Supply vs Demand',
              icon: <BarChart3 className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Internships & Recruitment',
          items: [
            {
              id: 'inst-internships',
              label: 'Internship Opportunities',
              icon: <Briefcase className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-applications',
              label: 'Applications',
              icon: <FileText className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-recruitment',
              label: 'Recruitment Pipeline',
              icon: <FolderKanban className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-placements',
              label: 'Placements',
              icon: <CheckCircle2 className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Academic Progress & Targets',
          items: [
            {
              id: 'inst-learning',
              label: 'Learning Progress',
              icon: <BookOpen className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-career-targets',
              label: 'Career Targets & Trends',
              icon: <Compass className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'inst-certifications',
              label: 'Certifications',
              icon: <Award className="w-4 h-4 shrink-0" />,
            },
          ],
        },
        {
          title: 'Ecosystem & Connect',
          items: [
            {
              id: 'institution-collaborations',
              label: 'Faculty Collaborations',
              icon: <Building2 className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'discover',
              label: 'Student Directory',
              icon: <Search className="w-4 h-4 shrink-0" />,
            },
            {
              id: 'messages',
              label: 'Messages',
              icon: <MessageSquare className="w-4 h-4 shrink-0" />,
            },
          ],
        },
      ];
    }

    return [];
  };

  const navGroups = getNavGroups();

  const handleSelect = (id: string) => {
    onTabChange(id);
    if (onMobileClose) {
      onMobileClose();
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white select-none border-r border-[#DBE8F7]">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#DBE8F7]">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <BrandMark size={34} className="shrink-0" />
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-[15px] tracking-tight text-[#15243D] truncate">
                SkillBridge
              </span>
            </div>
          )}
        </div>

        {/* Mobile close button */}
        <button
          onClick={onMobileClose}
          className="lg:hidden p-1.5 text-[#52627A] hover:text-[#15243D] rounded-lg cursor-pointer transition"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Groups List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group, gIdx) => (
          <div key={gIdx} className="space-y-1">
            {!isCollapsed && (
              <p className="px-3 text-xs font-semibold text-[#52627A] mb-1.5">
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => (
                <SidebarNavigationItem
                  key={item.id}
                  item={item}
                  isActive={activeTab === item.id}
                  isCollapsed={isCollapsed}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Controls */}
      <div className="p-3 border-t border-[#DBE8F7] space-y-1 bg-[#F8FBFE]">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#52627A] hover:text-[#15243D] hover:bg-white rounded-lg border border-transparent hover:border-[#DBE8F7] transition-colors cursor-pointer"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4 text-[#1457D9]" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4 text-[#1457D9]" />
              <span>Collapse Sidebar</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            logout?.();
            window.history.pushState(null, '', '/login');
            window.dispatchEvent(new Event('popstate'));
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 z-30 transition-all duration-200 ${
          isCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={onMobileClose}
            className="fixed inset-0 bg-[#0F2347]/45 transition-opacity"
          />
          <div className="relative w-64 max-w-[85vw] h-full shadow-md z-10 bg-white">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

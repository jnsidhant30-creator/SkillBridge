/**
 * AdminSidebar Component
 * SkillBridge Platform
 *
 * Professional, collapsible navigation sidebar for platform administration.
 * Backed by the unified AppSidebar architecture with full backward compatibility.
 */

import React from 'react';
import { AppSidebar } from '../common/layout/AppSidebar';
import { NavItemConfig } from '../common/layout/SidebarNavigationItem';

export type AdminNavItem = NavItemConfig;

export interface AdminSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
  pendingApprovalsCount?: number;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = (props) => {
  return <AppSidebar activeRole="ADMIN" {...props} />;
};

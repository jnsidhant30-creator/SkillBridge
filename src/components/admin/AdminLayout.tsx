/**
 * AdminLayout Component
 * SkillBridge Platform
 *
 * Master shell layout for platform administration.
 * Provides responsive sidebar drawer, top header, breadcrumb routing,
 * and accessible scrollable content container.
 * Powered by the unified AppLayout architecture.
 */

import React from 'react';
import { AppLayout } from '../common/layout/AppLayout';

export interface AdminLayoutProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  children: React.ReactNode;
  pendingApprovalsCount?: number;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeTab,
  onTabChange,
  children,
  pendingApprovalsCount = 0,
}) => {
  return (
    <AppLayout
      activeRole="ADMIN"
      activeTab={activeTab}
      onTabChange={onTabChange}
      pendingApprovalsCount={pendingApprovalsCount}
    >
      {children}
    </AppLayout>
  );
};

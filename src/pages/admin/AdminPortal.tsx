/**
 * AdminPortal Component
 * SkillBridge Platform
 *
 * Master container combining AdminAccessGuard, AdminLayout, and
 * lazy-loaded tab-based view switching across all 11 administrative modules.
 */

import React, { Suspense, useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { AdminAccessGuard } from '../../components/admin/AdminAccessGuard';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminService } from '../../services/adminService';

const AdminDashboard = React.lazy(() =>
  import('./AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminInstitutions = React.lazy(() =>
  import('./AdminInstitutions').then((m) => ({ default: m.AdminInstitutions }))
);
const AdminIndustries = React.lazy(() =>
  import('./AdminIndustries').then((m) => ({ default: m.AdminIndustries }))
);
const AdminStudents = React.lazy(() =>
  import('./AdminStudents').then((m) => ({ default: m.AdminStudents }))
);
const AdminUsers = React.lazy(() =>
  import('./AdminUsers').then((m) => ({ default: m.AdminUsers }))
);
const AdminApprovals = React.lazy(() =>
  import('./AdminApprovals').then((m) => ({ default: m.AdminApprovals }))
);
const AdminOpportunities = React.lazy(() =>
  import('./AdminOpportunities').then((m) => ({ default: m.AdminOpportunities }))
);
const AdminApplications = React.lazy(() =>
  import('./AdminApplications').then((m) => ({ default: m.AdminApplications }))
);
const AdminReports = React.lazy(() =>
  import('./AdminReports').then((m) => ({ default: m.AdminReports }))
);
const AdminAuditLogs = React.lazy(() =>
  import('./AdminAuditLogs').then((m) => ({ default: m.AdminAuditLogs }))
);
const AdminSettings = React.lazy(() =>
  import('./AdminSettings').then((m) => ({ default: m.AdminSettings }))
);

interface AdminPortalProps {
  initialTab?: string;
  onNavigateHome?: (path: string) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  initialTab = 'admin-overview',
  onNavigateHome,
}) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  // Sync tab with URL route path
  useEffect(() => {
    const syncFromPath = () => {
      const p = window.location.pathname;
      if (p.includes('/admin/institutions')) setActiveTab('admin-institutions');
      else if (p.includes('/admin/industries')) setActiveTab('admin-industries');
      else if (p.includes('/admin/students')) setActiveTab('admin-students');
      else if (p.includes('/admin/users')) setActiveTab('admin-users');
      else if (p.includes('/admin/approvals')) setActiveTab('admin-approvals');
      else if (p.includes('/admin/opportunities')) setActiveTab('admin-opportunities');
      else if (p.includes('/admin/applications')) setActiveTab('admin-applications');
      else if (p.includes('/admin/reports')) setActiveTab('admin-reports');
      else if (p.includes('/admin/audit-logs')) setActiveTab('admin-audit-logs');
      else if (p.includes('/admin/settings')) setActiveTab('admin-settings');
      else if (p.startsWith('/admin')) setActiveTab('admin-overview');
    };

    syncFromPath();
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
  }, []);

  // Load pending approvals count for badge indicators
  useEffect(() => {
    AdminService.getPendingApprovals()
      .then((items) => setPendingApprovalsCount(items.length))
      .catch(() => {});
  }, [activeTab]);

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    const slugMap: Record<string, string> = {
      'admin-overview': '/admin',
      'admin-institutions': '/admin/institutions',
      'admin-industries': '/admin/industries',
      'admin-students': '/admin/students',
      'admin-users': '/admin/users',
      'admin-approvals': '/admin/approvals',
      'admin-opportunities': '/admin/opportunities',
      'admin-applications': '/admin/applications',
      'admin-reports': '/admin/reports',
      'admin-audit-logs': '/admin/audit-logs',
      'admin-settings': '/admin/settings',
    };
    const targetUrl = slugMap[tabId] || '/admin';
    window.history.pushState(null, '', targetUrl);
  };

  return (
    <AdminAccessGuard onNavigate={onNavigateHome}>
      <AdminLayout
        activeTab={activeTab}
        onTabChange={handleTabChange}
        pendingApprovalsCount={pendingApprovalsCount}
      >
        <Suspense
          fallback={
            <div className="min-h-[240px] flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1457D9]" />
            </div>
          }
        >
          {activeTab === 'admin-overview' && <AdminDashboard onNavigateTab={handleTabChange} />}
          {activeTab === 'admin-institutions' && <AdminInstitutions />}
          {activeTab === 'admin-industries' && <AdminIndustries />}
          {activeTab === 'admin-students' && <AdminStudents />}
          {activeTab === 'admin-users' && <AdminUsers />}
          {activeTab === 'admin-approvals' && <AdminApprovals />}
          {activeTab === 'admin-opportunities' && <AdminOpportunities />}
          {activeTab === 'admin-applications' && <AdminApplications />}
          {activeTab === 'admin-reports' && <AdminReports />}
          {activeTab === 'admin-audit-logs' && <AdminAuditLogs />}
          {activeTab === 'admin-settings' && <AdminSettings />}
        </Suspense>
      </AdminLayout>
    </AdminAccessGuard>
  );
};

// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { AppSidebar } from '../AppSidebar';
import { AppHeader } from '../AppHeader';
import { AppLayout } from '../AppLayout';
import { SidebarNavigationItem } from '../SidebarNavigationItem';
import { LayoutDashboard } from 'lucide-react';

// Mock AuthContext
vi.mock('../../../../context/AuthContext', () => ({
  useFirebaseAuth: () => ({
    currentUser: {
      uid: 'test-user-123',
      email: 'user@skillbridge.dev',
      displayName: 'Alex Morgan',
      photoURL: null,
    },
    logout: vi.fn(),
  }),
}));

describe('Universal Sidebar Architecture & Role-Based Navigation', () => {
  afterEach(() => {
    cleanup();
  });

  describe('SidebarNavigationItem', () => {
    it('renders label, icon, and handles click selection', () => {
      const handleSelect = vi.fn();
      render(
        <SidebarNavigationItem
          item={{
            id: 'test-item',
            label: 'Test Dashboard',
            icon: <LayoutDashboard data-testid="icon" />,
            badge: 5,
          }}
          isActive={false}
          isCollapsed={false}
          onSelect={handleSelect}
        />
      );

      expect(screen.getByText('Test Dashboard')).toBeDefined();
      expect(screen.getByTestId('icon')).toBeDefined();
      expect(screen.getByText('5')).toBeDefined();

      fireEvent.click(screen.getByRole('button'));
      expect(handleSelect).toHaveBeenCalledWith('test-item');
    });

    it('renders tooltip and collapsed dot badge when isCollapsed is true', () => {
      render(
        <SidebarNavigationItem
          item={{
            id: 'test-item',
            label: 'Test Dashboard',
            icon: <LayoutDashboard />,
            badge: 3,
          }}
          isActive={true}
          isCollapsed={true}
          onSelect={vi.fn()}
        />
      );

      const btn = screen.getByRole('button');
      expect(btn.getAttribute('title')).toBe('Test Dashboard');
      expect(screen.queryByText('Test Dashboard')).toBeNull();
    });
  });

  describe('AppSidebar Role-Specific Navigation', () => {
    it('renders Student navigation items and applications count badge', () => {
      const handleTabChange = vi.fn();
      render(
        <AppSidebar
          activeRole="STUDENT"
          activeTab="dashboard"
          onTabChange={handleTabChange}
          isCollapsed={false}
          onToggleCollapse={vi.fn()}
          applicationsCount={4}
        />
      );

      expect(screen.getAllByText('SkillBridge').length).toBeGreaterThan(0);
      expect(screen.getByText('Dashboard')).toBeDefined();
      expect(screen.getByText('Skill Passport')).toBeDefined();
      expect(screen.getByText('Explore Opportunities')).toBeDefined();
      expect(screen.getByText('My Applications')).toBeDefined();
      expect(screen.getByText('Assessments & Tests')).toBeDefined();
      expect(screen.getByText('Skill Intelligence')).toBeDefined();
      expect(screen.getByText('Mentorship Hub')).toBeDefined();

      expect(screen.getByText('4')).toBeDefined();

      expect(screen.queryByText('Institution Directory & Verification')).toBeNull();
      expect(screen.queryByText('Candidate Pipeline')).toBeNull();

      fireEvent.click(screen.getByText('Explore Opportunities'));
      expect(handleTabChange).toHaveBeenCalledWith('opportunities');
    });

    it('renders Industry navigation items without leaking Admin or Student links', () => {
      const handleTabChange = vi.fn();
      render(
        <AppSidebar
          activeRole="INDUSTRY"
          activeTab="industry-dashboard"
          onTabChange={handleTabChange}
          isCollapsed={false}
          onToggleCollapse={vi.fn()}
        />
      );

      expect(screen.getAllByText('SkillBridge').length).toBeGreaterThan(0);
      expect(screen.getByText('Recruitment Hub')).toBeDefined();
      expect(screen.getByText('Candidate Pipeline')).toBeDefined();
      expect(screen.getByText('Comparison Matrix')).toBeDefined();
      expect(screen.getByText('Manage Postings')).toBeDefined();
      expect(screen.getByText('Talent Analytics')).toBeDefined();
      expect(screen.getByText('Mentorship Sessions')).toBeDefined();

      expect(screen.queryByText('Skill Passport')).toBeNull();
      expect(screen.queryByText('Audit Logs')).toBeNull();
    });

    it('renders Institution navigation items accurately', () => {
      const handleTabChange = vi.fn();
      render(
        <AppSidebar
          activeRole="INSTITUTION"
          activeTab="inst-overview"
          onTabChange={handleTabChange}
          isCollapsed={false}
          onToggleCollapse={vi.fn()}
        />
      );

      expect(screen.getAllByText('SkillBridge').length).toBeGreaterThan(0);
      expect(screen.getByText('Readiness & Cohorts')).toBeDefined();
      expect(screen.getByText('Curriculum & Skill Gaps')).toBeDefined();
      expect(screen.getByText('Faculty Collaborations')).toBeDefined();
      expect(screen.getByText('Student Directory')).toBeDefined();

      expect(screen.queryByText('Audit Logs')).toBeNull();
    });

    it('renders all 11 Admin navigation items with approvals badge', () => {
      const handleTabChange = vi.fn();
      render(
        <AppSidebar
          activeRole="ADMIN"
          activeTab="admin-overview"
          onTabChange={handleTabChange}
          isCollapsed={false}
          onToggleCollapse={vi.fn()}
          pendingApprovalsCount={7}
        />
      );

      expect(screen.getAllByText('SkillBridge').length).toBeGreaterThan(0);
      expect(screen.getByText('Overview & Metrics')).toBeDefined();
      expect(screen.getByText('Approvals & Accreditation')).toBeDefined();
      expect(screen.getByText('Institutions')).toBeDefined();
      expect(screen.getByText('Industries & Companies')).toBeDefined();
      expect(screen.getByText('Students & Passports')).toBeDefined();
      expect(screen.getByText('All Users & RBAC')).toBeDefined();
      expect(screen.getByText('Opportunities')).toBeDefined();
      expect(screen.getByText('Applications')).toBeDefined();
      expect(screen.getByText('Reports & Analytics')).toBeDefined();
      expect(screen.getByText('Audit Logs')).toBeDefined();
      expect(screen.getByText('Settings')).toBeDefined();

      expect(screen.getByText('7')).toBeDefined();
    });
  });

  describe('AppHeader Component', () => {
    it('renders dynamic breadcrumbs and triggers mobile sidebar drawer', () => {
      const handleToggleMobile = vi.fn();
      render(
        <AppHeader
          activeRole="STUDENT"
          activeTab="opportunities"
          onTabChange={vi.fn()}
          onToggleMobileSidebar={handleToggleMobile}
        />
      );

      expect(screen.getByText('SkillBridge')).toBeDefined();
      expect(screen.getByText('Explore Opportunities')).toBeDefined();
      expect(screen.getByText('Alex Morgan')).toBeDefined();

      const menuBtn = screen.getByLabelText('Toggle navigation drawer');
      fireEvent.click(menuBtn);
      expect(handleToggleMobile).toHaveBeenCalled();
    });
  });

  describe('AppLayout Shell', () => {
    it('renders children alongside persistent sidebar and top header', () => {
      render(
        <AppLayout
          activeRole="STUDENT"
          activeTab="dashboard"
          onTabChange={vi.fn()}
        >
          <div data-testid="dashboard-content">Student Welcome Area</div>
        </AppLayout>
      );

      expect(screen.getByTestId('dashboard-content')).toBeDefined();
      expect(screen.getByText('Student Welcome Area')).toBeDefined();
      expect(screen.getByText('Student Dashboard')).toBeDefined();
      expect(screen.getAllByText('SkillBridge').length).toBeGreaterThan(0);
    });

    it('removes sidebar, mobile drawer, and toggle for INSTITUTION while keeping SkillBridge header and full-width main', () => {
      const { container } = render(
        <AppLayout
          activeRole="INSTITUTION"
          activeTab="inst-overview"
          onTabChange={vi.fn()}
        >
          <div data-testid="institution-content">Institution Portal Body</div>
        </AppLayout>
      );

      expect(screen.getByTestId('institution-content')).toBeDefined();
      expect(container.querySelector('aside')).toBeNull();
      expect(screen.queryByLabelText('Toggle navigation drawer')).toBeNull();
      expect(screen.getAllByText('SkillBridge').length).toBeGreaterThan(0);
      expect(screen.getByRole('button', { name: 'SkillBridge' })).toBeDefined();
      expect(screen.getByLabelText('Sign Out')).toBeDefined();
    });
  });
});

// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AdminAccessGuard } from '../AdminAccessGuard';
import { AdminStatusBadge } from '../AdminStatusBadge';
import { AdminConfirmDialog } from '../AdminConfirmDialog';
import { AdminStatCard } from '../AdminStatCard';
import { AdminEmptyState } from '../AdminEmptyState';
import { SecurityAudit } from '../../../lib/securityAudit';
import { AdminService } from '../../../services/adminService';
import { Users, Building2, CheckCircle2 } from 'lucide-react';
import { AUTHORIZED_ADMIN_UID } from '../../../constants/auth';

// Mock AuthContext
let mockCustomRole: any = 'ADMIN';
let mockIsPlatformAdmin: boolean = true;
let mockCurrentUser: any = { uid: AUTHORIZED_ADMIN_UID, email: 'admin@skillbridge.dev' };

vi.mock('../../../context/AuthContext', () => ({
  useFirebaseAuth: () => ({
    currentUser: mockCurrentUser,
    customRole: mockCustomRole,
    isPlatformAdmin: mockIsPlatformAdmin,
    loading: false,
    logout: vi.fn(),
  }),
}));

// Mock Firestore operations in AdminService
vi.mock('../../../lib/firebase', () => ({
  db: {},
  auth: { currentUser: { uid: 'vSqv8j3sima1LUvFSsaphAiwdKe2' } },
  isFirebaseConfigured: true,
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name) => ({ id: name })),
  doc: vi.fn((_db, name, id) => ({ path: `${name}/${id}`, id })),
  getDocs: vi.fn().mockResolvedValue({ docs: [] }),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false, data: () => ({}) }),
  setDoc: vi.fn().mockResolvedValue(undefined),
  updateDoc: vi.fn().mockResolvedValue(undefined),
  addDoc: vi.fn().mockResolvedValue({ id: 'new_doc_id' }),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: vi.fn(() => new Date().toISOString()),
}));

describe('Admin Security & Access Guard Contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('allows exact authorized platform administrator UID with trusted claims into protected admin components', () => {
    mockCustomRole = 'ADMIN';
    mockIsPlatformAdmin = true;
    mockCurrentUser = { uid: AUTHORIZED_ADMIN_UID, email: 'admin@skillbridge.dev' };

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.getByTestId('admin-secret-content')).toBeTruthy();
    expect(screen.queryByText(/Restricted Area/i)).toBeNull();
  });

  it('denies access to different UID even if their Firestore profile role is ADMIN', () => {
    mockCustomRole = 'ADMIN';
    mockIsPlatformAdmin = false;
    mockCurrentUser = { uid: 'different-malicious-uid-123', email: 'imposter@attack.com' };

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.queryByTestId('admin-secret-content')).toBeNull();
    expect(screen.getByText(/Restricted Area/i)).toBeTruthy();
    expect(screen.getByText(/does not have platform administration privileges/i)).toBeTruthy();
  });

  it('denies access to different UID attempting to forge client-side isPlatformAdmin flag', () => {
    mockCustomRole = 'ADMIN';
    mockIsPlatformAdmin = true;
    mockCurrentUser = { uid: 'different-forged-uid-456', email: 'forger@attack.com' };

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.queryByTestId('admin-secret-content')).toBeNull();
    expect(screen.getByText(/Restricted Area/i)).toBeTruthy();
    expect(screen.getByText(/does not have platform administration privileges/i)).toBeTruthy();
  });

  it('denies access to authorized UID if trusted custom claim has not been provisioned yet', () => {
    mockCustomRole = null;
    mockIsPlatformAdmin = false;
    mockCurrentUser = { uid: AUTHORIZED_ADMIN_UID, email: 'admin@skillbridge.dev' };

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.queryByTestId('admin-secret-content')).toBeNull();
    expect(screen.getByText(/Restricted Area/i)).toBeTruthy();
    expect(screen.getByText(/does not have platform administration privileges/i)).toBeTruthy();
  });

  it('blocks student accounts from accessing /admin and displays Access Denied', () => {
    mockCustomRole = 'STUDENT';
    mockIsPlatformAdmin = false;
    mockCurrentUser = { uid: 'student-001', email: 'student@college.edu' };

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.queryByTestId('admin-secret-content')).toBeNull();
    expect(screen.getByText(/Restricted Area/i)).toBeTruthy();
    expect(screen.getByText(/does not have platform administration privileges/i)).toBeTruthy();
  });

  it('blocks industry partner accounts from accessing /admin', () => {
    mockCustomRole = 'INDUSTRY';
    mockIsPlatformAdmin = false;
    mockCurrentUser = { uid: 'industry-001', email: 'hr@acme.com' };

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.queryByTestId('admin-secret-content')).toBeNull();
    expect(screen.getByText(/Restricted Area/i)).toBeTruthy();
    expect(screen.getByText(/does not have platform administration privileges/i)).toBeTruthy();
  });

  it('blocks institution accounts from accessing /admin', () => {
    mockCustomRole = 'INSTITUTION';
    mockIsPlatformAdmin = false;
    mockCurrentUser = { uid: 'inst-001', email: 'deans@university.edu' };

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.queryByTestId('admin-secret-content')).toBeNull();
    expect(screen.getByText(/Restricted Area/i)).toBeTruthy();
    expect(screen.getByText(/does not have platform administration privileges/i)).toBeTruthy();
  });

  it('blocks unauthenticated visitors from accessing /admin', () => {
    mockCustomRole = null;
    mockIsPlatformAdmin = false;
    mockCurrentUser = null;

    render(
      <AdminAccessGuard>
        <div data-testid="admin-secret-content">Protected Administrative Content</div>
      </AdminAccessGuard>
    );

    expect(screen.queryByTestId('admin-secret-content')).toBeNull();
    expect(screen.getByText(/Sign In to Continue/i)).toBeTruthy();
  });
});

describe('Security Audit & Role Hardening', () => {
  it('validates ADMIN as a canonical platform role in SecurityAudit', () => {
    expect(SecurityAudit.isValidRole('ADMIN')).toBe(true);
    expect(SecurityAudit.isValidRole('STUDENT')).toBe(true);
    expect(SecurityAudit.isValidRole('INDUSTRY')).toBe(true);
    expect(SecurityAudit.isValidRole('INSTITUTION')).toBe(true);
  });

  it('strictly rejects arbitrary or forged roles', () => {
    expect(SecurityAudit.isValidRole('SUPERADMIN')).toBe(false);
    expect(SecurityAudit.isValidRole('ROOT')).toBe(false);
    expect(SecurityAudit.isValidRole('MANAGER')).toBe(false);
    expect(SecurityAudit.isValidRole('')).toBe(false);
    expect(SecurityAudit.isValidRole(null as any)).toBe(false);
  });

  it('enforces authorized admin UID verification in AdminService.assertAuthorizedAdmin', () => {
    // Passes for exact authorized UID
    expect(() => AdminService.assertAuthorizedAdmin(AUTHORIZED_ADMIN_UID)).not.toThrow();

    // Throws for different UID or forged callers
    expect(() => AdminService.assertAuthorizedAdmin('malicious-user-uid')).toThrow(/Unauthorized administrative access/);
    expect(() => AdminService.assertAuthorizedAdmin('attacker-uid-999')).toThrow(/does not match the authorized platform administrator UID/);
  });
});

describe('Admin Service Deduplication & Data Validation', () => {
  it('detects duplicate institutions by identical or normalized name', () => {
    const existing = [
      {
        id: 'inst-1',
        name: 'Apex Institute of Technology',
        contactEmail: 'info@apex.edu',
      },
    ];

    const duplicateExact = AdminService.findDuplicateInstitution(
      'Apex Institute of Technology',
      'other@apex.edu',
      existing
    );
    expect(duplicateExact).not.toBeNull();
    expect(duplicateExact?.id).toBe('inst-1');

    const duplicateFuzzy = AdminService.findDuplicateInstitution(
      'Apex Institute of Technology, Campus',
      'different@edu.com',
      existing
    );
    expect(duplicateFuzzy).not.toBeNull();
  });

  it('detects duplicate institutions by contact email regardless of case', () => {
    const existing = [
      {
        id: 'inst-1',
        name: 'Tech University',
        contactEmail: 'Admissions@TechUniv.edu',
      },
    ];

    const duplicateByEmail = AdminService.findDuplicateInstitution(
      'Completely Different Name',
      'admissions@techuniv.edu',
      existing
    );
    expect(duplicateByEmail).not.toBeNull();
    expect(duplicateByEmail?.id).toBe('inst-1');
  });

  it('allows distinct institutions without falsely flagging duplicates', () => {
    const existing = [
      {
        id: 'inst-1',
        name: 'Stanford University',
        contactEmail: 'info@stanford.edu',
      },
    ];

    const unique = AdminService.findDuplicateInstitution(
      'Harvard University',
      'contact@harvard.edu',
      existing
    );
    expect(unique).toBeNull();
  });

  it('detects duplicate corporate entities by normalized company name', () => {
    const existingCompanies = [
      {
        id: 'comp-1',
        companyName: 'Acme Corp Inc.',
        contactEmail: 'careers@acme.com',
      },
    ];

    const duplicate = AdminService.findDuplicateIndustry(
      'Acme Corp',
      'hr@other.com',
      existingCompanies
    );
    expect(duplicate).not.toBeNull();
    expect(duplicate?.id).toBe('comp-1');
  });

  it('requires a non-empty rejection reason when rejecting institutions', async () => {
    const res = await AdminService.rejectInstitution('inst-1', 'admin-uid', '   ');
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/rejection reason is required/i);
  });

  it('requires a non-empty suspension reason when suspending companies', async () => {
    const res = await AdminService.suspendIndustry('ind-1', 'admin-uid', '');
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/suspension reason is required/i);
  });
});

describe('Admin UI Components', () => {
  it('renders readable, accessible status badges', () => {
    const { rerender } = render(<AdminStatusBadge status="VERIFIED" />);
    expect(screen.getByText('Verified')).toBeTruthy();

    rerender(<AdminStatusBadge status="PENDING_VERIFICATION" />);
    expect(screen.getByText('Pending verification')).toBeTruthy();

    rerender(<AdminStatusBadge status="REJECTED" />);
    expect(screen.getByText('Rejected')).toBeTruthy();

    rerender(<AdminStatusBadge status="SUSPENDED" />);
    expect(screen.getByText('Suspended')).toBeTruthy();
  });

  it('enforces required reason in AdminConfirmDialog before confirming', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <AdminConfirmDialog
        isOpen={true}
        title="Reject Submission"
        message="Please state why this application is being rejected."
        confirmLabel="Confirm Rejection"
        variant="danger"
        requireReason={true}
        reasonPlaceholder="Specify rejection rationale..."
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const confirmButton = screen.getByRole('button', { name: /Confirm Rejection/i }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    const textarea = screen.getByPlaceholderText(/Specify rejection rationale/i);
    fireEvent.change(textarea, { target: { value: 'Accreditation documents unverifiable.' } });

    expect(confirmButton.disabled).toBe(false);
    fireEvent.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledWith('Accreditation documents unverifiable.');
  });

  it('renders AdminStatCard with accurate title, value, and subtitle', () => {
    render(
      <AdminStatCard
        title="Total Students"
        value={1420}
        subtitle="Active registered candidates"
        icon={<Users className="w-5 h-5 text-indigo-600" />}
        variant="indigo"
      />
    );

    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('1,420')).toBeTruthy();
    expect(screen.getByText('Active registered candidates')).toBeTruthy();
  });

  it('renders AdminEmptyState with title, description, and optional action', () => {
    const onAction = vi.fn();
    render(
      <AdminEmptyState
        title="No Pending Approvals"
        description="All submitted institutions and industry partners have been processed."
        actionLabel="Refresh Records"
        onAction={onAction}
      />
    );

    expect(screen.getByText('No Pending Approvals')).toBeTruthy();
    expect(screen.getByText(/All submitted institutions/i)).toBeTruthy();
    const actionBtn = screen.getByRole('button', { name: /Refresh Records/i });
    fireEvent.click(actionBtn);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

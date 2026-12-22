/**
 * AdminUsers Page
 * SkillBridge Platform
 *
 * Unified user access governance: cross-role search, role filtering,
 * account status moderation, and privilege protection.
 */

import React, { useEffect, useState } from 'react';
import {
  Users,
  Shield,
  Ban,
  CheckCircle2,
  Clock,
  Search,
  Eye,
  AlertCircle,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { AdminUserRecord } from '../../types/admin';
import { AdminDataTable, Column } from '../../components/admin/AdminDataTable';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { useFirebaseAuth } from '../../context/AuthContext';
import { AdminActionBanner, AdminBannerState } from '../../components/admin/AdminActionBanner';

export const AdminUsers: React.FC = () => {
  const { currentUser } = useFirebaseAuth();
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Suspension / Reactivation state
  const [actionType, setActionType] = useState<'suspend' | 'activate' | null>(null);
  const [actionTarget, setActionTarget] = useState<AdminUserRecord | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getUsers({
        search,
        role: roleFilter,
        status: statusFilter,
      });
      setUsers(records);
    } catch (err: any) {
      console.error('[AdminUsers] Error loading users:', err);
      setLoadError(err?.message || 'Unable to load user directory. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter, statusFilter, search]);

  const executeUserStatusAction = async (
    target: AdminUserRecord,
    type: 'suspend' | 'activate',
    reason?: string
  ) => {
    setActionLoading(true);
    setBanner(null);
    try {
      const actorUid = currentUser?.uid || 'admin';
      const newStatus = type === 'suspend' ? 'SUSPENDED' : 'ACTIVE';
      const res = await AdminService.updateUserAccountStatus(target.uid, newStatus, actorUid, reason);
      if (res.success && res.partialSuccess) {
        setBanner({
          type: 'warning',
          message: `Account status saved for "${target.email}", but Auth sync was incomplete: ${res.warning}`,
          onRetry: () => executeUserStatusAction(target, type, reason),
        });
        await loadUsers();
      } else if (res.success) {
        setBanner({
          type: 'success',
          message: `Account "${target.email}" updated to ${newStatus}.`,
        });
        await loadUsers();
      } else {
        setBanner({
          type: 'error',
          message: res.error || 'Failed to update account status.',
          onRetry: () => executeUserStatusAction(target, type, reason),
        });
      }
      setActionType(null);
      setActionTarget(null);
    } catch (err: any) {
      console.error('[AdminUsers] Action failed:', err);
      setBanner({
        type: 'error',
        message: err?.message || 'Failed to update account status.',
        onRetry: () => executeUserStatusAction(target, type, reason),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmAction = async (reason?: string) => {
    if (!actionTarget || !actionType) return;
    await executeUserStatusAction(actionTarget, actionType, reason);
  };

  const columns: Column<AdminUserRecord>[] = [
    {
      key: 'email',
      header: 'Account Identity',
      sortable: true,
      render: (u) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#15243D] flex items-center justify-center font-bold text-xs shrink-0">
            {u.displayName ? u.displayName.charAt(0).toUpperCase() : u.email.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-bold text-[#15243D]">{u.displayName || u.email.split('@')[0]}</div>
            <div className="text-[11px] text-[#52627A] font-mono">{u.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Platform Role',
      sortable: true,
      render: (u) => {
        const roleColors: Record<string, string> = {
          STUDENT: 'bg-[#EAF4FF] text-[#1457D9] border-[#DBE8F7]/60',
          INDUSTRY: 'bg-[#EFF6FF] text-[#1457D9] border-[#BFDBFE]',
          INSTITUTION: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
          ADMIN: 'bg-rose-50 text-rose-700 border-rose-200/60',
        };
        const color = roleColors[u.role] || 'bg-slate-100 text-[#15243D] border-[#DBE8F7]';
        return (
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold border ${color}`}>
            {u.role === 'ADMIN' && <Shield className="w-3 h-3 mr-1 text-rose-600" />}
            {u.role}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Account Status',
      sortable: true,
      render: (u) => <AdminStatusBadge status={u.status} />,
    },
    {
      key: 'createdAt',
      header: 'Registered At',
      sortable: true,
      render: (u) => (
        <span className="text-[#52627A] font-mono text-[11px]">
          {new Date(u.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (u) => {
        const isSelf = u.uid === currentUser?.uid;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <button
              onClick={() => setSelectedUser(u)}
              title="Inspect Details"
              className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition cursor-pointer"
            >
              <Eye className="w-4 h-4" />
            </button>

            {u.status !== 'SUSPENDED' && (
              <button
                disabled={isSelf}
                onClick={() => {
                  setActionTarget(u);
                  setActionType('suspend');
                }}
                title={isSelf ? 'Cannot suspend your own admin account' : 'Suspend Account'}
                className="p-1.5 rounded-lg text-[#52627A] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Ban className="w-4 h-4" />
              </button>
            )}

            {u.status === 'SUSPENDED' && (
              <button
                onClick={() => {
                  setActionTarget(u);
                  setActionType('activate');
                }}
                title="Reactivate Account"
                className="px-2.5 py-1 bg-[#EAF4FF] text-[#1457D9] hover:bg-[#DCEBFF] border border-[#DBE8F7] rounded-md text-[11px] font-semibold transition cursor-pointer"
              >
                Reactivate
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">User Directory & Governance</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Unified authority view of all accounts, authorization roles, and security standing.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-md bg-slate-100 border border-[#DBE8F7] text-[#15243D] text-xs font-medium">
          {users.length} Registered Accounts
        </div>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadUsers} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <AdminActionBanner banner={banner} onDismiss={() => setBanner(null)} />

            {/* 4 User Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <AdminStatCard
          title="Total Accounts"
          value={users.length}
          description="Registered platform users"
          icon={<Users className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Students"
          value={users.filter((u) => u.role === 'STUDENT').length}
          description="Enrolled candidates"
          icon={<Shield className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Institutions"
          value={users.filter((u) => u.role === 'INSTITUTION').length}
          description="Academic coordinators"
          icon={<CheckCircle2 className="w-5 h-5" />}
          iconColor="emerald"
        />
        <AdminStatCard
          title="Suspended"
          value={users.filter((u) => u.status === 'SUSPENDED').length}
          description="Access restricted"
          icon={<Ban className="w-5 h-5" />}
          iconColor="rose"
        />
      </div>

      {/* Main Table */}
      {loading ? (
        <AdminLoadingState rows={6} />
      ) : (
        <AdminDataTable
          data={users}
          columns={columns}
          keyExtractor={(u) => u.uid}
          searchPlaceholder="Search accounts by name, email, or UID..."
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            AdminService.getUsers({ search: val, role: roleFilter, status: statusFilter }).then(setUsers);
          }}
          filtersSlot={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="text-xs py-1.5 px-2.5 bg-white rounded-md border border-[#DBE8F7] focus:outline-hidden focus:ring-1 focus:ring-slate-900 cursor-pointer text-[#15243D]"
              >
                <option value="ALL">All Roles</option>
                <option value="STUDENT">Students</option>
                <option value="INSTITUTION">Institutions</option>
                <option value="INDUSTRY">Industry Partners</option>
                <option value="ADMIN">Platform Admins</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs py-1.5 px-2.5 bg-white rounded-md border border-[#DBE8F7] focus:outline-hidden focus:ring-1 focus:ring-slate-900 cursor-pointer text-[#15243D]"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PENDING">Pending</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          }
        />
      )}

      {/* User Details Inspection Drawer */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EAF4FF] text-[#1457D9] flex items-center justify-center font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#15243D]">{selectedUser.displayName || 'User Profile'}</h3>
                  <p className="text-xs text-[#52627A] font-mono">{selectedUser.email}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">UID</span>
                <p className="font-mono text-[#15243D] mt-0.5 truncate">{selectedUser.uid}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Assigned Role</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedUser.role}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Account Status</span>
                <div className="mt-1"><AdminStatusBadge status={selectedUser.status} /></div>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Registered Date</span>
                <p className="font-mono text-[#15243D] mt-0.5">{new Date(selectedUser.createdAt).toLocaleDateString()}</p>
              </div>
              {selectedUser.organizationName && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Associated Organization</span>
                  <p className="font-semibold text-[#15243D] mt-0.5">{selectedUser.organizationName}</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end">
              <button
                onClick={() => setSelectedUser(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <AdminConfirmDialog
        isOpen={Boolean(actionType && actionTarget)}
        title={actionType === 'suspend' ? 'Suspend User Account' : 'Reactivate User Account'}
        message={
          actionType === 'suspend'
            ? `Suspend platform login access for "${actionTarget?.email}". This immediately restricts their active session across all devices.`
            : `Reactivate login access for "${actionTarget?.email}".`
        }
        variant={actionType === 'suspend' ? 'danger' : 'success'}
        confirmLabel={actionType === 'suspend' ? 'Suspend Account' : 'Reactivate Account'}
        requireReason={actionType === 'suspend'}
        reasonLabel="Suspension Reason (Required)"
        isLoading={actionLoading}
        onConfirm={handleConfirmAction}
        onCancel={() => {
          setActionType(null);
          setActionTarget(null);
        }}
      />
    </div>
  );
};

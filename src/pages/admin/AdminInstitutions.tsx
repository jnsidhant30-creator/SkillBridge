/**
 * AdminInstitutions Page
 * SkillBridge Platform
 *
 * Full institution lifecycle management: search, filter, canonical duplicate
 * detection, creation, accreditation approval, rejection, and suspension.
 */

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Plus,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  RefreshCw,
  ExternalLink,
  Edit,
  Eye,
  AlertCircle,
  Search,
  Filter,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { AdminInstitutionRecord } from '../../types/admin';
import { AdminDataTable, Column } from '../../components/admin/AdminDataTable';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { useFirebaseAuth } from '../../context/AuthContext';
import { sanitizeExternalUrl } from '../../lib/urlSafety';
import { AdminActionBanner, AdminBannerState } from '../../components/admin/AdminActionBanner';

export const AdminInstitutions: React.FC = () => {
  const { currentUser } = useFirebaseAuth();
  const [institutions, setInstitutions] = useState<AdminInstitutionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals & Dialogs State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedInst, setSelectedInst] = useState<AdminInstitutionRecord | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'suspend' | 'reactivate' | null>(null);
  const [actionTarget, setActionTarget] = useState<AdminInstitutionRecord | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Form State for Add Institution
  const [formData, setFormData] = useState({
    name: '',
    type: 'University',
    location: 'Rajasthan, India',
    city: 'Jaipur',
    website: '',
    contactEmail: '',
    contactPhone: '',
    description: '',
  });
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  const loadInstitutions = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getInstitutions({
        search,
        status: statusFilter,
      });
      setInstitutions(records);
    } catch (err: any) {
      console.error('[AdminInstitutions] Error loading institutions:', err);
      setLoadError(err?.message || 'Unable to load institution directory. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstitutions();
  }, [statusFilter, search]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSubmitting(true);
    try {
      const res = await AdminService.createInstitution(formData, currentUser?.uid || 'admin');
      if (!res.success) {
        setFormError(res.error || 'Failed to create institution record.');
      } else {
        setShowCreateModal(false);
        setFormData({
          name: '',
          type: 'University',
          location: 'Rajasthan, India',
          city: 'Jaipur',
          website: '',
          contactEmail: '',
          contactPhone: '',
          description: '',
        });
        await loadInstitutions();
      }
    } catch (err: any) {
      setFormError(err?.message || 'Network error occurred while submitting.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const executeInstitutionAction = async (
    target: AdminInstitutionRecord,
    type: 'approve' | 'reject' | 'suspend' | 'reactivate',
    reason?: string
  ) => {
    setActionLoading(true);
    setBanner(null);
    try {
      const actorUid = currentUser?.uid || 'admin';
      const targetUid = target.userId || target.id;
      const res =
        type === 'approve'
          ? await AdminService.approveInstitution(target.id, actorUid, reason, targetUid)
          : type === 'reject'
          ? await AdminService.rejectInstitution(target.id, actorUid, reason || '', targetUid)
          : type === 'suspend'
          ? await AdminService.suspendInstitution(target.id, actorUid, reason || '', targetUid)
          : await AdminService.reactivateInstitution(target.id, actorUid, targetUid);

      if (res.success && res.partialSuccess) {
        setBanner({
          type: 'warning',
          message: `Updated "${target.name}", but synchronization was partial: ${res.warning}`,
          onRetry: () => executeInstitutionAction(target, type, reason),
        });
        await loadInstitutions();
      } else if (res.success) {
        setBanner({
          type: 'success',
          message: `Updated institution "${target.name}" (${type}).`,
        });
        await loadInstitutions();
      } else {
        setBanner({
          type: 'error',
          message: res.error || 'Institution action failed. Please try again.',
          onRetry: () => executeInstitutionAction(target, type, reason),
        });
      }
      setActionType(null);
      setActionTarget(null);
    } catch (err: any) {
      console.error('[AdminInstitutions] Action failed:', err);
      setBanner({
        type: 'error',
        message: err?.message || 'Institution action failed.',
        onRetry: () => executeInstitutionAction(target, type, reason),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmAction = async (reason?: string) => {
    if (!actionTarget || !actionType) return;
    await executeInstitutionAction(actionTarget, actionType, reason);
  };

  const columns: Column<AdminInstitutionRecord>[] = [
    {
      key: 'name',
      header: 'Institution',
      sortable: true,
      render: (inst) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#EAF4FF] border border-[#DBE8F7] text-[#1457D9] flex items-center justify-center font-bold text-xs shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-[#15243D] hover:text-[#1457D9] transition flex items-center gap-1.5">
              <span>{inst.name}</span>
              {sanitizeExternalUrl(inst.website, true) && (
                <a
                  href={sanitizeExternalUrl(inst.website, true)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[#52627A] hover:text-[#1457D9]"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="text-[11px] text-[#52627A]">{inst.type} · {inst.location}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'contactEmail',
      header: 'Official Contact',
      sortable: true,
      render: (inst) => (
        <div>
          <span className="font-medium text-[#15243D]">{inst.contactEmail}</span>
          {inst.contactPhone && <div className="text-[11px] text-[#52627A]">{inst.contactPhone}</div>}
        </div>
      ),
    },
    {
      key: 'approvalStatus',
      header: 'Status',
      sortable: true,
      render: (inst) => <AdminStatusBadge status={inst.approvalStatus} />,
    },
    {
      key: 'totalStudentsCount',
      header: 'Students',
      sortable: true,
      render: (inst) => (
        <span className="font-semibold text-[#15243D]">
          {(inst.totalStudentsCount || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (inst) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setSelectedInst(inst)}
            title="Inspect Details"
            className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>

          {inst.approvalStatus === 'PENDING' && (
            <>
              <button
                onClick={() => {
                  setActionTarget(inst);
                  setActionType('approve');
                }}
                title="Approve Institution"
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
              >
                Approve
              </button>
              <button
                onClick={() => {
                  setActionTarget(inst);
                  setActionType('reject');
                }}
                title="Reject Institution"
                className="px-2.5 py-1 bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/60 rounded-lg text-[11px] font-semibold transition cursor-pointer"
              >
                Reject
              </button>
            </>
          )}

          {inst.approvalStatus === 'APPROVED' && (
            <button
              onClick={() => {
                setActionTarget(inst);
                setActionType('suspend');
              }}
              title="Suspend Institution"
              className="p-1.5 rounded-lg text-[#52627A] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}

          {inst.approvalStatus === 'SUSPENDED' && (
            <button
              onClick={() => {
                setActionTarget(inst);
                setActionType('reactivate');
              }}
              title="Reactivate Institution"
              className="px-2.5 py-1 bg-[#EAF4FF] text-[#1457D9] hover:bg-[#DCEBFF] border border-[#DBE8F7] rounded-md text-[11px] font-semibold transition cursor-pointer"
            >
              Reactivate
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Academic Institutions</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Manage university and college accreditation, verification status, and canonical directory entries.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-md text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Institution</span>
        </button>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadInstitutions} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <AdminActionBanner banner={banner} onDismiss={() => setBanner(null)} />

            {/* 4 Institution Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <AdminStatCard
          title="Total Institutions"
          value={institutions.length}
          description="Universities and colleges"
          icon={<Building2 className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Approved"
          value={institutions.filter((i) => i.approvalStatus === 'APPROVED').length}
          description="Accredited & verified"
          icon={<CheckCircle2 className="w-5 h-5" />}
          iconColor="emerald"
        />
        <AdminStatCard
          title="Pending Review"
          value={institutions.filter((i) => i.approvalStatus === 'PENDING').length}
          description="Awaiting evaluation"
          badgeText={institutions.filter((i) => i.approvalStatus === 'PENDING').length > 0 ? 'Action Needed' : undefined}
          icon={<Clock className="w-5 h-5" />}
          iconColor="amber"
        />
        <AdminStatCard
          title="Suspended"
          value={institutions.filter((i) => i.approvalStatus === 'SUSPENDED').length}
          description="Access paused"
          icon={<Ban className="w-5 h-5" />}
          iconColor="rose"
        />
      </div>

      {/* Main Table */}
      {loading ? (
        <AdminLoadingState rows={6} />
      ) : (
        <AdminDataTable
          data={institutions}
          columns={columns}
          keyExtractor={(item) => item.id}
          searchPlaceholder="Search institutions by name, location, or email..."
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            AdminService.getInstitutions({ search: val, status: statusFilter }).then(setInstitutions);
          }}
          filtersSlot={
            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs py-1.5 px-2.5 bg-white rounded-md border border-[#DBE8F7] focus:outline-hidden focus:ring-1 focus:ring-slate-900 cursor-pointer text-[#15243D]"
              >
                <option value="ALL">All Statuses</option>
                <option value="APPROVED">Approved / Verified</option>
                <option value="PENDING">Pending Review</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
          }
        />
      )}

      {/* Institution Details Drawer / Modal */}
      {selectedInst && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EAF4FF] border border-[#DBE8F7] text-[#1457D9] flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#15243D]">{selectedInst.name}</h3>
                  <p className="text-xs text-[#52627A]">{selectedInst.type} · {selectedInst.location}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedInst(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">Approval Status</span>
                <div className="mt-1"><AdminStatusBadge status={selectedInst.approvalStatus} /></div>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Enrolled Students</span>
                <p className="font-semibold text-[#15243D] mt-1">{(selectedInst.totalStudentsCount || 0).toLocaleString()}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Official Email</span>
                <p className="font-medium text-[#15243D] mt-1">{selectedInst.contactEmail || 'N/A'}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Contact Phone</span>
                <p className="font-medium text-[#15243D] mt-1">{selectedInst.contactPhone || 'N/A'}</p>
              </div>
              {selectedInst.website && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Website URL</span>
                  <p className="mt-1">
                    <a
                      href={selectedInst.website.startsWith('http') ? selectedInst.website : `https://${selectedInst.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#15243D] hover:underline flex items-center gap-1"
                    >
                      <span>{selectedInst.website}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </p>
                </div>
              )}
              {selectedInst.description && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Description</span>
                  <p className="text-[#52627A] mt-1 leading-relaxed">{selectedInst.description}</p>
                </div>
              )}
              {selectedInst.rejectionReason && (
                <div className="col-span-2 bg-rose-50 border border-rose-200 p-3 rounded-lg">
                  <span className="font-semibold text-rose-800">Rejection Reason</span>
                  <p className="text-rose-700 mt-1">{selectedInst.rejectionReason}</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end">
              <button
                onClick={() => setSelectedInst(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Institution Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-xl w-full p-6 shadow-md border border-[#DBE8F7] max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DBE8F7]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EAF4FF] text-[#1457D9] flex items-center justify-center shrink-0 border border-[#DBE8F7]">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#15243D]">Add Academic Institution</h3>
                  <p className="text-[11px] text-[#52627A]">Autonomous canonical normalization & deduplication check</p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-[#52627A] hover:text-[#52627A] p-1.5 rounded-md hover:bg-slate-100 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="mt-3.5 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4 text-xs">
              {/* Fieldset: Identity */}
              <div className="space-y-3">
                <div className="border-b border-[#DBE8F7] pb-1">
                  <span className="text-[11px] font-bold text-[#52627A]">1. Institution Identity</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#15243D] mb-1">
                    Official Institution Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Rajasthan Technical University"
                    className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Institution Type</label>
                    <select
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    >
                      <option value="University">University</option>
                      <option value="Autonomous College">Autonomous College</option>
                      <option value="Engineering College">Engineering College</option>
                      <option value="Polytechnic Institute">Polytechnic Institute</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">City / Campus Location</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="e.g. Kota or Jaipur"
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Fieldset: Contact & Portal */}
              <div className="space-y-3">
                <div className="border-b border-[#DBE8F7] pb-1">
                  <span className="text-[11px] font-bold text-[#52627A]">2. Administrative Contact</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">
                      Official Registrar / Admin Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.contactEmail}
                      onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                      placeholder="admin@univ.ac.in"
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Contact Phone</label>
                    <input
                      type="tel"
                      value={formData.contactPhone}
                      onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                      placeholder="+91 141 270 0000"
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Official Website URL</label>
                  <input
                    type="url"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://www.rtu.ac.in"
                    className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                  />
                </div>
              </div>

              {/* Fieldset: Summary */}
              <div className="space-y-3">
                <div className="border-b border-[#DBE8F7] pb-1">
                  <span className="text-[11px] font-bold text-[#52627A]">3. Accreditation & Overview</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Institution Summary</label>
                  <textarea
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Key departments, accreditation status, or campus notes..."
                    className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors resize-none"
                  />
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3.5 border-t border-[#DBE8F7] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 border border-[#DBE8F7] rounded-md text-[#15243D] hover:bg-[#F8FBFE] font-medium transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-4 py-1.5 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-lg font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {formSubmitting ? 'Verifying & Saving...' : 'Create Institution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Sensitive Actions */}
      <AdminConfirmDialog
        isOpen={Boolean(actionType && actionTarget)}
        title={
          actionType === 'approve'
            ? 'Approve Institution Accreditation'
            : actionType === 'reject'
            ? 'Reject Institution Application'
            : actionType === 'suspend'
            ? 'Suspend Institution Account'
            : 'Reactivate Institution'
        }
        message={
          actionType === 'approve'
            ? `Grant verified accreditation to "${actionTarget?.name}". This enables official student verification and placement services.`
            : actionType === 'reject'
            ? `Reject the registration for "${actionTarget?.name}". You must provide an explicit reason to notify the institution.`
            : actionType === 'suspend'
            ? `Suspend access for "${actionTarget?.name}". All associated faculty logins will be paused until reactivated.`
            : `Reactivate access for "${actionTarget?.name}".`
        }
        variant={actionType === 'reject' || actionType === 'suspend' ? 'danger' : 'success'}
        confirmLabel={
          actionType === 'approve'
            ? 'Confirm Approval'
            : actionType === 'reject'
            ? 'Reject Application'
            : actionType === 'suspend'
            ? 'Suspend Account'
            : 'Reactivate'
        }
        requireReason={actionType === 'reject' || actionType === 'suspend'}
        reasonLabel={actionType === 'reject' ? 'Rejection Reason *' : 'Suspension Reason *'}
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

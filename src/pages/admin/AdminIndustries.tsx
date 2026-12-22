/**
 * AdminIndustries Page
 * SkillBridge Platform
 *
 * Full industry partner and company management: search, filter,
 * creation with duplicate detection, accreditation, rejection, and suspension.
 */

import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Plus,
  ExternalLink,
  Ban,
  Eye,
  AlertCircle,
  Building,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { AdminIndustryRecord } from '../../types/admin';
import { AdminDataTable, Column } from '../../components/admin/AdminDataTable';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { useFirebaseAuth } from '../../context/AuthContext';
import { sanitizeExternalUrl } from '../../lib/urlSafety';
import { AdminActionBanner, AdminBannerState } from '../../components/admin/AdminActionBanner';

export const AdminIndustries: React.FC = () => {
  const { currentUser } = useFirebaseAuth();
  const [industries, setIndustries] = useState<AdminIndustryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals & Action States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedInd, setSelectedInd] = useState<AdminIndustryRecord | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'suspend' | 'reactivate' | null>(null);
  const [actionTarget, setActionTarget] = useState<AdminIndustryRecord | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    companyName: '',
    industry: 'Technology & IT Services',
    companySize: '50-200 Employees',
    location: 'Jaipur, Rajasthan',
    website: '',
    contactEmail: '',
    contactPhone: '',
    description: '',
  });
  const [formError, setFormError] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [banner, setBanner] = useState<AdminBannerState | null>(null);

  const loadIndustries = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getIndustries({
        search,
        status: statusFilter,
      });
      setIndustries(records);
    } catch (err: any) {
      console.error('[AdminIndustries] Error loading industries:', err);
      setLoadError(err?.message || 'Unable to load industry directory. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIndustries();
  }, [statusFilter, search]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSubmitting(true);
    try {
      const res = await AdminService.createIndustry(formData, currentUser?.uid || 'admin');
      if (!res.success) {
        setFormError(res.error || 'Failed to create company record.');
      } else {
        setShowCreateModal(false);
        setFormData({
          companyName: '',
          industry: 'Technology & IT Services',
          companySize: '50-200 Employees',
          location: 'Jaipur, Rajasthan',
          website: '',
          contactEmail: '',
          contactPhone: '',
          description: '',
        });
        await loadIndustries();
      }
    } catch (err: any) {
      setFormError(err?.message || 'Error communicating with database.');
    } finally {
      setFormSubmitting(false);
    }
  };

  const executeIndustryAction = async (
    target: AdminIndustryRecord,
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
          ? await AdminService.approveIndustry(target.id, actorUid, reason, targetUid)
          : type === 'reject'
          ? await AdminService.rejectIndustry(target.id, actorUid, reason || '', targetUid)
          : type === 'suspend'
          ? await AdminService.suspendIndustry(target.id, actorUid, reason || '', targetUid)
          : await AdminService.reactivateIndustry(target.id, actorUid, targetUid);

      if (res.success && res.partialSuccess) {
        setBanner({
          type: 'warning',
          message: `Updated "${target.companyName}", but synchronization was partial: ${res.warning}`,
          onRetry: () => executeIndustryAction(target, type, reason),
        });
        await loadIndustries();
      } else if (res.success) {
        setBanner({
          type: 'success',
          message: `Updated partner "${target.companyName}" (${type}).`,
        });
        await loadIndustries();
      } else {
        setBanner({
          type: 'error',
          message: res.error || 'Industry action failed. Please try again.',
          onRetry: () => executeIndustryAction(target, type, reason),
        });
      }
      setActionType(null);
      setActionTarget(null);
    } catch (err: any) {
      console.error('[AdminIndustries] Action failed:', err);
      setBanner({
        type: 'error',
        message: err?.message || 'Industry action failed.',
        onRetry: () => executeIndustryAction(target, type, reason),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmAction = async (reason?: string) => {
    if (!actionTarget || !actionType) return;
    await executeIndustryAction(actionTarget, actionType, reason);
  };

  const columns: Column<AdminIndustryRecord>[] = [
    {
      key: 'companyName',
      header: 'Company Name',
      sortable: true,
      render: (ind) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1457D9] flex items-center justify-center font-bold text-xs shrink-0">
            <Building className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-[#15243D] flex items-center gap-1.5">
              <span>{ind.companyName}</span>
              {sanitizeExternalUrl(ind.website, true) && (
                <a
                  href={sanitizeExternalUrl(ind.website, true)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[#52627A] hover:text-[#1457D9]"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="text-[11px] text-[#52627A]">{ind.industry} · {ind.location}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'contactEmail',
      header: 'Business Contact',
      sortable: true,
      render: (ind) => (
        <div>
          <span className="font-medium text-[#15243D]">{ind.contactEmail}</span>
          {ind.companySize && <div className="text-[11px] text-[#52627A]">{ind.companySize}</div>}
        </div>
      ),
    },
    {
      key: 'approvalStatus',
      header: 'Status',
      sortable: true,
      render: (ind) => <AdminStatusBadge status={ind.approvalStatus} />,
    },
    {
      key: 'activeOpportunitiesCount',
      header: 'Open Postings',
      sortable: true,
      render: (ind) => (
        <span className="font-semibold text-[#15243D]">
          {(ind.activeOpportunitiesCount || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (ind) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setSelectedInd(ind)}
            title="Inspect Details"
            className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>

          {ind.approvalStatus === 'PENDING' && (
            <>
              <button
                onClick={() => {
                  setActionTarget(ind);
                  setActionType('approve');
                }}
                title="Approve Company"
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
              >
                Approve
              </button>
              <button
                onClick={() => {
                  setActionTarget(ind);
                  setActionType('reject');
                }}
                title="Reject Company"
                className="px-2.5 py-1 bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200/60 rounded-lg text-[11px] font-semibold transition cursor-pointer"
              >
                Reject
              </button>
            </>
          )}

          {ind.approvalStatus === 'APPROVED' && (
            <button
              onClick={() => {
                setActionTarget(ind);
                setActionType('suspend');
              }}
              title="Suspend Company"
              className="p-1.5 rounded-lg text-[#52627A] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}

          {ind.approvalStatus === 'SUSPENDED' && (
            <button
              onClick={() => {
                setActionTarget(ind);
                setActionType('reactivate');
              }}
              title="Reactivate Company"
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Industry & Corporate Partners</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Review corporate recruiters, evaluate internship sponsorships, and manage employer verification.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-md text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Company</span>
        </button>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadIndustries} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <AdminActionBanner banner={banner} onDismiss={() => setBanner(null)} />

            {/* 4 Industry Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <AdminStatCard
          title="Total Companies"
          value={industries.length}
          description="Corporate employers"
          icon={<Briefcase className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Approved Partners"
          value={industries.filter((i) => i.approvalStatus === 'APPROVED').length}
          description="Verified corporate partners"
          icon={<CheckCircle2 className="w-5 h-5" />}
          iconColor="emerald"
        />
        <AdminStatCard
          title="Pending Review"
          value={industries.filter((i) => i.approvalStatus === 'PENDING').length}
          description="Awaiting evaluation"
          badgeText={industries.filter((i) => i.approvalStatus === 'PENDING').length > 0 ? 'Action Needed' : undefined}
          icon={<Clock className="w-5 h-5" />}
          iconColor="amber"
        />
        <AdminStatCard
          title="Suspended"
          value={industries.filter((i) => i.approvalStatus === 'SUSPENDED').length}
          description="Recruitment restricted"
          icon={<Ban className="w-5 h-5" />}
          iconColor="rose"
        />
      </div>

      {/* Main Table */}
      {loading ? (
        <AdminLoadingState rows={6} />
      ) : (
        <AdminDataTable
          data={industries}
          columns={columns}
          keyExtractor={(item) => item.id}
          searchPlaceholder="Search companies by name, email, or sector..."
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            AdminService.getIndustries({ search: val, status: statusFilter }).then(setIndustries);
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

      {/* Company Details Modal */}
      {selectedInd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1457D9] flex items-center justify-center font-bold">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#15243D]">{selectedInd.companyName}</h3>
                  <p className="text-xs text-[#52627A]">{selectedInd.industry} · {selectedInd.location}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedInd(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">Approval Status</span>
                <div className="mt-1"><AdminStatusBadge status={selectedInd.approvalStatus} /></div>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Company Size</span>
                <p className="font-semibold text-[#15243D] mt-1">{selectedInd.companySize || 'N/A'}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Contact Email</span>
                <p className="font-medium text-[#15243D] mt-1">{selectedInd.contactEmail}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Contact Phone</span>
                <p className="font-medium text-[#15243D] mt-1">{selectedInd.contactPhone || 'N/A'}</p>
              </div>
              {selectedInd.website && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Website URL</span>
                  <p className="mt-1">
                    <a
                      href={selectedInd.website.startsWith('http') ? selectedInd.website : `https://${selectedInd.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#15243D] hover:underline flex items-center gap-1"
                    >
                      <span>{selectedInd.website}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </p>
                </div>
              )}
              {selectedInd.description && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Company Description</span>
                  <p className="text-[#52627A] mt-1 leading-relaxed">{selectedInd.description}</p>
                </div>
              )}
              {selectedInd.rejectionReason && (
                <div className="col-span-2 bg-rose-50 border border-rose-200 p-3 rounded-lg">
                  <span className="font-semibold text-rose-800">Rejection Reason</span>
                  <p className="text-rose-700 mt-1">{selectedInd.rejectionReason}</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end">
              <button
                onClick={() => setSelectedInd(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Corporate Partner Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-xl w-full p-6 shadow-md border border-[#DBE8F7] max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#DBE8F7]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1457D9] flex items-center justify-center shrink-0 border border-[#BFDBFE]">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#15243D]">Add Corporate Partner</h3>
                  <p className="text-[11px] text-[#52627A]">Corporate identity verification & duplicate validation</p>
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
              {/* Fieldset: Corporate Identity */}
              <div className="space-y-3">
                <div className="border-b border-[#DBE8F7] pb-1">
                  <span className="text-[11px] font-bold text-[#52627A]">1. Corporate Identity</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#15243D] mb-1">
                    Company Legal Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    placeholder="e.g. Infosys, TCS, or Genpact"
                    className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Industry Sector</label>
                    <select
                      value={formData.industry}
                      onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    >
                      <option value="Technology & IT Services">Technology & IT Services</option>
                      <option value="Financial Services & FinTech">Financial Services & FinTech</option>
                      <option value="Healthcare & BioTech">Healthcare & BioTech</option>
                      <option value="Manufacturing & Auto">Manufacturing & Auto</option>
                      <option value="Renewable Energy">Renewable Energy</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Company Size</label>
                    <select
                      value={formData.companySize}
                      onChange={(e) => setFormData({ ...formData, companySize: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    >
                      <option value="1-10 Employees">1-10 Employees</option>
                      <option value="10-50 Employees">10-50 Employees</option>
                      <option value="50-200 Employees">50-200 Employees</option>
                      <option value="200-1000 Employees">200-1000 Employees</option>
                      <option value="1000+ Employees">1000+ Employees</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Fieldset: Recruitment & Contact */}
              <div className="space-y-3">
                <div className="border-b border-[#DBE8F7] pb-1">
                  <span className="text-[11px] font-bold text-[#52627A]">2. Recruitment Contact & Web</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">
                      Corporate / Talent Acquisition Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.contactEmail}
                      onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                      placeholder="recruitment@company.com"
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Headquarters / Location</label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      placeholder="e.g. Jaipur or Bangalore"
                      className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Official Career / Corporate Website</label>
                  <input
                    type="url"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://www.company.com"
                    className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-md text-[#15243D] placeholder:text-[#52627A] focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-slate-900 focus:border-slate-900 transition-colors"
                  />
                </div>
              </div>

              {/* Fieldset: Summary */}
              <div className="space-y-3">
                <div className="border-b border-[#DBE8F7] pb-1">
                  <span className="text-[11px] font-bold text-[#52627A]">3. Corporate Overview</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#15243D] mb-1">Overview & Hiring Scope</label>
                  <textarea
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Brief description of enterprise focus, internship opportunities, or domain..."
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
                  {formSubmitting ? 'Verifying & Saving...' : 'Create Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <AdminConfirmDialog
        isOpen={Boolean(actionType && actionTarget)}
        title={
          actionType === 'approve'
            ? 'Approve Corporate Partner'
            : actionType === 'reject'
            ? 'Reject Company Registration'
            : actionType === 'suspend'
            ? 'Suspend Company Account'
            : 'Reactivate Company'
        }
        message={
          actionType === 'approve'
            ? `Approve "${actionTarget?.companyName}" for recruitment on SkillBridge. They can immediately publish internships and jobs.`
            : actionType === 'reject'
            ? `Reject the application for "${actionTarget?.companyName}". You must provide an explicit explanation.`
            : actionType === 'suspend'
            ? `Suspend access for "${actionTarget?.companyName}". All existing job postings will be paused.`
            : `Reactivate recruitment privileges for "${actionTarget?.companyName}".`
        }
        variant={actionType === 'reject' || actionType === 'suspend' ? 'danger' : 'success'}
        confirmLabel={
          actionType === 'approve'
            ? 'Confirm Approval'
            : actionType === 'reject'
            ? 'Reject Company'
            : actionType === 'suspend'
            ? 'Suspend Company'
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

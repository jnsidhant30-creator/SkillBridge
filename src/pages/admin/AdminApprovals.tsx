/**
 * AdminApprovals Page (Approval Center)
 * SkillBridge Platform
 *
 * Dedicated verification queue for pending educational institutions and
 * corporate recruitment partners. Includes audited approval/rejection workflows.
 */

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Building2,
  Briefcase,
  ExternalLink,
  Clock,
  Eye,
  AlertCircle,
  Check,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { AdminApprovalItem } from '../../types/admin';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminEmptyState } from '../../components/admin/AdminEmptyState';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { useFirebaseAuth } from '../../context/AuthContext';
import { sanitizeExternalUrl } from '../../lib/urlSafety';
import { AdminActionBanner, AdminBannerState } from '../../components/admin/AdminActionBanner';

export const AdminApprovals: React.FC = () => {
  const { currentUser } = useFirebaseAuth();
  const [items, setItems] = useState<AdminApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ALL' | 'INSTITUTION' | 'INDUSTRY'>('ALL');

  // Review & Action State
  const [selectedItem, setSelectedItem] = useState<AdminApprovalItem | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [actionTarget, setActionTarget] = useState<AdminApprovalItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notification, setNotification] = useState<AdminBannerState | null>(null);

  const loadApprovals = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getPendingApprovals();
      setItems(records);
    } catch (err: any) {
      console.error('[AdminApprovals] Error loading pending approvals:', err);
      setLoadError(err?.message || 'Unable to load pending approvals. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, []);

  const executeApprovalAction = async (
    target: AdminApprovalItem,
    type: 'approve' | 'reject',
    reason?: string
  ) => {
    setActionLoading(true);
    setNotification(null);

    try {
      const actorUid = currentUser?.uid || 'admin';
      const targetUid = target.targetUid || target.id;
      const res =
        target.entityType === 'INSTITUTION'
          ? type === 'approve'
            ? await AdminService.approveInstitution(target.id, actorUid, reason, targetUid)
            : await AdminService.rejectInstitution(target.id, actorUid, reason || '', targetUid)
          : type === 'approve'
          ? await AdminService.approveIndustry(target.id, actorUid, reason, targetUid)
          : await AdminService.rejectIndustry(target.id, actorUid, reason || '', targetUid);

      if (res.success && res.partialSuccess) {
        setNotification({
          type: 'warning',
          message: `Record updated for "${target.name}", but synchronization was incomplete: ${res.warning}`,
          onRetry: () => executeApprovalAction(target, type, reason),
        });
        await loadApprovals();
      } else if (res.success) {
        setNotification({
          type: 'success',
          message: `Successfully ${type === 'approve' ? 'approved' : 'rejected'} "${target.name}".`,
        });
        await loadApprovals();
      } else {
        setNotification({
          type: 'error',
          message: res.error || 'Operation failed. Please try again.',
          onRetry: () => executeApprovalAction(target, type, reason),
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err?.message || 'Network error executing approval.',
        onRetry: () => executeApprovalAction(target, type, reason),
      });
    } finally {
      setActionLoading(false);
      setActionType(null);
      setActionTarget(null);
    }
  };

  const handleConfirmAction = async (reason?: string) => {
    if (!actionTarget || !actionType) return;
    await executeApprovalAction(actionTarget, actionType, reason);
  };

  const filteredItems = items.filter((item) => {
    if (activeTab === 'ALL') return true;
    return item.entityType === activeTab;
  });

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div>
        <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Accreditation & Approval Queue</h2>
        <p className="text-xs text-[#52627A] mt-0.5">
          Verify and approve pending university affiliations and corporate recruiter accounts.
        </p>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadApprovals} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <AdminActionBanner banner={notification} onDismiss={() => setNotification(null)} />

            {/* 3 Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <AdminStatCard
          title="Total Pending"
          value={items.length}
          description="Organizations awaiting review"
          icon={<Clock className="w-5 h-5" />}
          iconColor="amber"
        />
        <AdminStatCard
          title="Institutions"
          value={items.filter((i) => i.entityType === 'INSTITUTION').length}
          description="Universities and colleges"
          icon={<Building2 className="w-5 h-5" />}
          iconColor="emerald"
        />
        <AdminStatCard
          title="Industry Partners"
          value={items.filter((i) => i.entityType === 'INDUSTRY').length}
          description="Corporate employers"
          icon={<Briefcase className="w-5 h-5" />}
          iconColor="blue"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#DBE8F7] pb-2">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'ALL'
              ? 'bg-[#1457D9] text-white shadow-2xs'
              : 'text-[#52627A] hover:bg-[#F1F6FC]'
          }`}
        >
          All Pending ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('INSTITUTION')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'INSTITUTION'
              ? 'bg-[#1457D9] text-white shadow-2xs'
              : 'text-[#52627A] hover:bg-[#F1F6FC]'
          }`}
        >
          Institutions ({items.filter((i) => i.entityType === 'INSTITUTION').length})
        </button>
        <button
          onClick={() => setActiveTab('INDUSTRY')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            activeTab === 'INDUSTRY'
              ? 'bg-[#1457D9] text-white shadow-2xs'
              : 'text-[#52627A] hover:bg-[#F1F6FC]'
          }`}
        >
          Industry Partners ({items.filter((i) => i.entityType === 'INDUSTRY').length})
        </button>
      </div>

      {/* Main Review Cards Feed */}
      {loading ? (
        <AdminLoadingState rows={4} />
      ) : filteredItems.length === 0 ? (
        <AdminEmptyState
          title="All Caught Up!"
          description="There are currently no pending institutional or corporate partner applications awaiting administrative review."
          icon={<CheckCircle2 className="w-8 h-8 text-emerald-600" />}
        />
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs hover:border-[#9DBFE8] transition-colors flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 flex-1">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${
                    item.entityType === 'INSTITUTION'
                      ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                      : 'bg-[#EFF6FF] text-[#1457D9] border-[#BFDBFE]'
                  }`}
                >
                  {item.entityType === 'INSTITUTION' ? (
                    <Building2 className="w-5 h-5" />
                  ) : (
                    <Briefcase className="w-5 h-5" />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#15243D]">{item.name}</span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-[#52627A] border border-[#DBE8F7]">
                      {item.entityType}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                      Pending Review
                    </span>
                  </div>

                  <div className="text-xs text-[#52627A] flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>Email: <strong className="text-[#15243D] font-medium">{item.contactEmail}</strong></span>
                    <span>Location: <strong className="text-[#15243D] font-medium">{item.location}</strong></span>
                    {sanitizeExternalUrl(item.website, true) && (
                      <a
                        href={sanitizeExternalUrl(item.website, true)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#15243D] hover:text-[#15243D] underline flex items-center gap-0.5"
                      >
                        <span>Website</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="text-[11px] text-[#52627A] flex items-center gap-1 mt-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Submitted on {new Date(item.submittedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                <button
                  onClick={() => setSelectedItem(item)}
                  className="px-3 py-1.5 rounded-md border border-[#DBE8F7] hover:bg-[#F8FBFE] text-xs font-medium text-[#15243D] transition cursor-pointer flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect</span>
                </button>

                <button
                  onClick={() => {
                    setActionTarget(item);
                    setActionType('reject');
                  }}
                  className="px-3 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-medium transition cursor-pointer flex items-center gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Reject</span>
                </button>

                <button
                  onClick={() => {
                    setActionTarget(item);
                    setActionType('approve');
                  }}
                  className="px-3.5 py-1.5 rounded-md bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Approve & Verify</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inspect Item Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#15243D]">{selectedItem.name}</h3>
                <p className="text-xs text-[#52627A]">{selectedItem.entityType} Application Details</p>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">Entity Category</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedItem.entityType}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Submission Date</span>
                <p className="font-mono text-[#15243D] mt-0.5">{new Date(selectedItem.submittedAt).toLocaleDateString()}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Official Contact</span>
                <p className="font-medium text-[#15243D] mt-0.5">{selectedItem.contactEmail}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Headquarters / Location</span>
                <p className="font-medium text-[#15243D] mt-0.5">{selectedItem.location}</p>
              </div>
              {selectedItem.website && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Official Web Domain</span>
                  <p className="mt-0.5 font-medium text-[#15243D] underline">{selectedItem.website}</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end gap-2">
              <button
                onClick={() => setSelectedItem(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog with Required Reason for Rejection */}
      <AdminConfirmDialog
        isOpen={Boolean(actionType && actionTarget)}
        title={
          actionType === 'approve'
            ? `Approve ${actionTarget?.entityType === 'INSTITUTION' ? 'Institution Accreditation' : 'Corporate Partner'}`
            : `Reject ${actionTarget?.entityType === 'INSTITUTION' ? 'Institution Application' : 'Company Registration'}`
        }
        message={
          actionType === 'approve'
            ? `Verify and activate "${actionTarget?.name}". Their authorized representatives will receive accredited platform status immediately.`
            : `Reject the application for "${actionTarget?.name}". An authoritative reason must be recorded for accreditation compliance.`
        }
        variant={actionType === 'approve' ? 'success' : 'danger'}
        confirmLabel={actionType === 'approve' ? 'Approve & Activate' : 'Reject Application'}
        requireReason={actionType === 'reject'}
        reasonLabel="Rejection Justification *"
        reasonPlaceholder="e.g. Incomplete accreditation documents or unverified institutional domain."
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

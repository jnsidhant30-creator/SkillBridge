/**
 * AdminOpportunities Page
 * SkillBridge Platform
 *
 * Opportunity moderation: search, status filter, application metrics,
 * and audited moderation (archive, suspend, restore).
 */

import React, { useEffect, useState } from 'react';
import {
  FolderKanban,
  Building,
  MapPin,
  Clock,
  Eye,
  Archive,
  Ban,
  RotateCcw,
  ExternalLink,
  Users,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { Opportunity, OpportunityStatus } from '../../types/opportunity';
import { AdminDataTable, Column } from '../../components/admin/AdminDataTable';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { useFirebaseAuth } from '../../context/AuthContext';

export const AdminOpportunities: React.FC = () => {
  const { currentUser } = useFirebaseAuth();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Moderation action states
  const [actionType, setActionType] = useState<OpportunityStatus | null>(null);
  const [actionTarget, setActionTarget] = useState<Opportunity | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);

  const loadOpportunities = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getOpportunities({
        search,
        status: statusFilter === 'ALL' ? undefined : (statusFilter as OpportunityStatus),
      });
      setOpportunities(records);
    } catch (err: any) {
      console.error('[AdminOpportunities] Error loading opportunities:', err);
      setLoadError(err?.message || 'Unable to load opportunities. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOpportunities();
  }, [statusFilter, search]);

  const handleConfirmModeration = async (reason?: string) => {
    if (!actionTarget || !actionType) return;
    setActionLoading(true);
    try {
      const actorUid = currentUser?.uid || 'admin';
      await AdminService.moderateOpportunity(actionTarget.id, actionType, actorUid, reason);
      setActionType(null);
      setActionTarget(null);
      await loadOpportunities();
    } catch (err) {
      console.error('[AdminOpportunities] Moderation failed:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const columns: Column<Opportunity>[] = [
    {
      key: 'title',
      header: 'Posting Title',
      sortable: true,
      render: (opp) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0">
            <FolderKanban className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-[#15243D]">{opp.title}</div>
            <div className="text-[11px] text-[#52627A] flex items-center gap-1.5">
              <span>{opp.companyName}</span>
              <span>·</span>
              <span className="font-semibold text-[#1457D9]">{opp.type}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location & Mode',
      sortable: true,
      render: (opp) => (
        <div className="text-xs text-[#15243D] flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-[#52627A]" />
          <span>{opp.location}</span>
          {opp.workplaceType && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-[#52627A] ml-1">
              {opp.workplaceType}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Moderation Status',
      sortable: true,
      render: (opp) => <AdminStatusBadge status={opp.status} />,
    },
    {
      key: 'appliedCount',
      header: 'Applicants',
      sortable: true,
      render: (opp) => (
        <span className="font-semibold text-[#15243D] flex items-center gap-1 text-xs">
          <Users className="w-3.5 h-3.5 text-[#52627A]" />
          <span>{(opp.appliedCount || 0).toLocaleString()}</span>
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (opp) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setSelectedOpp(opp)}
            title="Inspect Details"
            className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>

          {opp.status !== 'ARCHIVED' && (
            <button
              onClick={() => {
                setActionTarget(opp);
                setActionType('ARCHIVED');
              }}
              title="Archive Opportunity"
              className="p-1.5 rounded-lg text-[#52627A] hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer"
            >
              <Archive className="w-4 h-4" />
            </button>
          )}

          {opp.status !== 'CLOSED' && opp.status !== 'ARCHIVED' && (
            <button
              onClick={() => {
                setActionTarget(opp);
                setActionType('CLOSED');
              }}
              title="Close Opportunity"
              className="p-1.5 rounded-lg text-[#52627A] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <Ban className="w-4 h-4" />
            </button>
          )}

          {opp.status !== 'PUBLISHED' && (
            <button
              onClick={() => {
                setActionTarget(opp);
                setActionType('PUBLISHED');
              }}
              title="Restore / Publish Opportunity"
              className="px-2.5 py-1 bg-[#EAF4FF] text-[#1457D9] hover:bg-[#DCEBFF] border border-[#DBE8F7] rounded-md text-[11px] font-semibold transition cursor-pointer"
            >
              Publish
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
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Opportunity Moderation</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Audit published internships and employment opportunities across all corporate recruiters.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-md bg-slate-100 border border-[#DBE8F7] text-[#15243D] text-xs font-semibold">
          {opportunities.length} Postings
        </div>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadOpportunities} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

            {/* 4 Opportunity Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <AdminStatCard
          title="Total Opportunities"
          value={opportunities.length}
          description="All corporate listings"
          icon={<FolderKanban className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Published & Open"
          value={opportunities.filter((o) => o.status === 'PUBLISHED' || o.status === 'OPEN').length}
          description="Actively accepting applicants"
          icon={<Users className="w-5 h-5" />}
          iconColor="emerald"
        />
        <AdminStatCard
          title="Closed Postings"
          value={opportunities.filter((o) => o.status === 'CLOSED').length}
          description="Concluded recruitment"
          icon={<Ban className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Archived & Draft"
          value={opportunities.filter((o) => o.status === 'ARCHIVED' || o.status === 'DRAFT').length}
          description="Inactive listings"
          icon={<Archive className="w-5 h-5" />}
          iconColor="slate"
        />
      </div>

      {/* Main Table */}
      {loading ? (
        <AdminLoadingState rows={6} />
      ) : (
        <AdminDataTable
          data={opportunities}
          columns={columns}
          keyExtractor={(opp) => opp.id}
          searchPlaceholder="Search opportunities by title, employer, or location..."
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            AdminService.getOpportunities({
              search: val,
              status: statusFilter === 'ALL' ? undefined : (statusFilter as OpportunityStatus),
            })
              .then(setOpportunities)
              .catch((err) => setLoadError(err?.message || 'Search failed.'));
          }}
          filtersSlot={
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs py-2 px-3 bg-white rounded-md border border-[#DBE8F7] focus:outline-hidden focus:ring-2 focus:ring-[#20BDF3] cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
              <option value="ARCHIVED">Archived</option>
              <option value="DRAFT">Draft</option>
            </select>
          }
        />
      )}

      {/* Detail Inspection Modal */}
      {selectedOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold text-[#15243D] bg-slate-100 px-2 py-0.5 rounded">
                  {selectedOpp.type}
                </span>
                <h3 className="text-base font-semibold text-[#15243D] mt-1">{selectedOpp.title}</h3>
                <p className="text-xs text-[#52627A]">{selectedOpp.companyName} · {selectedOpp.location}</p>
              </div>
              <button
                onClick={() => setSelectedOpp(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">Current Status</span>
                <div className="mt-1"><AdminStatusBadge status={selectedOpp.status} /></div>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Openings Count</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedOpp.openingsCount || 1}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Total Applicants</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedOpp.appliedCount || 0}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Stipend / Salary</span>
                <p className="font-medium text-[#15243D] mt-0.5">{selectedOpp.stipend || 'Unspecified'}</p>
              </div>
              {selectedOpp.description && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Job Description</span>
                  <p className="text-[#52627A] mt-1 leading-relaxed max-h-40 overflow-y-auto">{selectedOpp.description}</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end">
              <button
                onClick={() => setSelectedOpp(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Moderation Confirmation Dialog */}
      <AdminConfirmDialog
        isOpen={Boolean(actionType && actionTarget)}
        title={`Moderate Opportunity: ${actionType}`}
        message={`Update the status of "${actionTarget?.title}" to ${actionType}. This change will be permanently logged in the moderation audit trail.`}
        variant={actionType === 'ARCHIVED' || actionType === 'CLOSED' ? 'warning' : 'success'}
        confirmLabel={`Confirm ${actionType}`}
        requireReason={actionType === 'ARCHIVED' || actionType === 'CLOSED'}
        reasonLabel="Moderation Justification *"
        reasonPlaceholder="e.g. Expired internship listing, employer request, or guideline policy review."
        isLoading={actionLoading}
        onConfirm={handleConfirmModeration}
        onCancel={() => {
          setActionType(null);
          setActionTarget(null);
        }}
      />
    </div>
  );
};

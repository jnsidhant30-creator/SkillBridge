/**
 * AdminAuditLogs Page (Audit Trail)
 * SkillBridge Platform
 *
 * Immutable regulatory audit trail: chronological administrative events,
 * actor identity, target entities, status mutations, and justifications.
 */

import React, { useEffect, useState } from 'react';
import {
  History,
  ShieldAlert,
  Search,
  Filter,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { AdminAuditLog } from '../../types/admin';
import { AdminDataTable, Column } from '../../components/admin/AdminDataTable';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';

export const AdminAuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<AdminAuditLog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getAuditLogs({
        action: search,
        targetType: targetTypeFilter === 'ALL' ? undefined : targetTypeFilter,
        limitCount: 150,
      });
      setLogs(records);
    } catch (err: any) {
      console.error('[AdminAuditLogs] Error loading audit logs:', err);
      setLoadError(err?.message || 'Unable to load audit logs. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [targetTypeFilter, search]);

  const columns: Column<AdminAuditLog>[] = [
    {
      key: 'action',
      header: 'Administrative Action',
      sortable: true,
      render: (log) => {
        const isDestructive =
          log.action.includes('REJECT') || log.action.includes('SUSPEND') || log.action.includes('DELETE');
        const isApprove = log.action.includes('APPROVE') || log.action.includes('ACTIVE') || log.action.includes('CREATE');

        const badgeClass = isDestructive
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : isApprove
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-[#EAF4FF] text-[#1457D9] border-[#DBE8F7]';

        return (
          <div>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${badgeClass}`}>
              {log.action.replace(/_/g, ' ')}
            </span>
            {log.reason && (
              <p className="text-[11px] text-[#52627A] mt-1 italic max-w-sm truncate">
                “{log.reason}”
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'targetType',
      header: 'Target Entity',
      sortable: true,
      render: (log) => (
        <div>
          <span className="font-semibold text-[#15243D] text-xs">
            {log.targetType || 'ENTITY'}
          </span>
          {log.targetId && (
            <div className="text-[11px] text-[#52627A] font-mono truncate max-w-[150px]">
              {log.targetId}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'performedBy',
      header: 'Actor UID',
      sortable: true,
      render: (log) => (
        <span className="font-mono text-[#52627A] text-[11px] bg-slate-100 px-2 py-1 rounded">
          {log.performedBy ? (log.performedBy.length > 16 ? `${log.performedBy.slice(0, 14)}...` : log.performedBy) : 'System'}
        </span>
      ),
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      sortable: true,
      render: (log) => (
        <span className="text-[#52627A] font-mono text-[11px]">
          {new Date(log.timestamp).toLocaleDateString()} {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Details',
      className: 'text-right',
      render: (log) => (
        <button
          onClick={() => setSelectedLog(log)}
          title="Inspect Audit Entry"
          className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition cursor-pointer"
        >
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Administrative Activity Audit Logs</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Immutable, append-only record of all approvals, rejections, suspensions, and configuration mutations.
          </p>
        </div>
        <button
          onClick={loadLogs}
          className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[#DBE8F7] text-[#15243D] hover:bg-[#F8FBFE] rounded-md text-xs font-semibold shadow-2xs transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Feed</span>
        </button>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadLogs} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Main Table */}
      {loading ? (
        <AdminLoadingState rows={6} />
      ) : (
        <AdminDataTable
          data={logs}
          columns={columns}
          keyExtractor={(l) => l.id}
          searchPlaceholder="Search audit events by action..."
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            AdminService.getAuditLogs({
              action: val,
              targetType: targetTypeFilter === 'ALL' ? undefined : targetTypeFilter,
            })
              .then(setLogs)
              .catch((err) => setLoadError(err?.message || 'Search failed.'));
          }}
          filtersSlot={
            <select
              value={targetTypeFilter}
              onChange={(e) => setTargetTypeFilter(e.target.value)}
              className="text-xs py-2 px-3 bg-white rounded-md border border-[#DBE8F7] focus:outline-hidden focus:ring-2 focus:ring-[#20BDF3] cursor-pointer"
            >
              <option value="ALL">All Target Types</option>
              <option value="INSTITUTION">Institutions</option>
              <option value="INDUSTRY">Industry Partners</option>
              <option value="USER">User Accounts</option>
              <option value="OPPORTUNITY">Opportunities</option>
              <option value="SYSTEM">System Settings</option>
            </select>
          }
        />
      )}

      {/* Log Inspection Drawer */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold text-[#15243D] bg-slate-100 px-2 py-0.5 rounded">
                  Audit Entry
                </span>
                <h3 className="text-base font-semibold text-[#15243D] mt-1">{selectedLog.action}</h3>
                <p className="text-xs text-[#52627A] font-mono">ID: {selectedLog.id}</p>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">Actor UID</span>
                <p className="font-mono text-[#15243D] mt-0.5 truncate">{selectedLog.performedBy}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Target Type</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedLog.targetType || 'N/A'}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Target Record ID</span>
                <p className="font-mono text-[#15243D] mt-0.5 truncate">{selectedLog.targetId || 'N/A'}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Recorded Timestamp</span>
                <p className="font-mono text-[#15243D] mt-0.5">{new Date(selectedLog.timestamp).toLocaleString()}</p>
              </div>
              {selectedLog.reason && (
                <div className="col-span-2 bg-[#F8FBFE] p-2.5 rounded-md border border-[#DBE8F7]">
                  <span className="text-[#52627A] font-medium block mb-0.5">Stated Reason</span>
                  <p className="text-[#15243D]">{selectedLog.reason}</p>
                </div>
              )}
              {selectedLog.details && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium block mb-1">Payload Metadata</span>
                  <pre className="p-2.5 bg-[#F8FBFE] text-[#15243D] border border-[#DBE8F7] rounded-md text-[11px] overflow-x-auto font-mono">
                    {JSON.stringify(selectedLog.details, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * AdminApplications Page
 * SkillBridge Platform
 *
 * Administrative oversight of candidate applications across all employers.
 * Aggregates candidate match percentages, stage breakdowns, and status history.
 */

import React, { useEffect, useState } from 'react';
import {
  FileText,
  User,
  Briefcase,
  Eye,
  CheckCircle2,
  Clock,
  TrendingUp,
  Search,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { Application, ApplicationStatus } from '../../types/application';
import { AdminDataTable, Column } from '../../components/admin/AdminDataTable';
import { AdminStatusBadge } from '../../components/admin/AdminStatusBadge';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';

export const AdminApplications: React.FC = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadApplications = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getApplications({
        search,
        status: statusFilter === 'ALL' ? undefined : (statusFilter as ApplicationStatus),
      });
      setApplications(records);
    } catch (err: any) {
      console.error('[AdminApplications] Error loading applications:', err);
      setLoadError(err?.message || 'Unable to load application submissions. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, [statusFilter, search]);

  const columns: Column<Application>[] = [
    {
      key: 'studentName',
      header: 'Applicant',
      sortable: true,
      render: (app) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-[#EAF4FF] text-[#1457D9] font-bold flex items-center justify-center text-xs shrink-0">
            {app.studentName?.charAt(0) || 'A'}
          </div>
          <div>
            <div className="font-bold text-[#15243D]">{app.studentName}</div>
            <div className="text-[11px] text-[#52627A] font-mono">{app.studentEmail}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'opportunityTitle',
      header: 'Opportunity & Employer',
      sortable: true,
      render: (app) => (
        <div>
          <span className="font-semibold text-[#15243D]">{app.opportunityTitle}</span>
          <div className="text-[11px] text-[#52627A]">{app.companyName}</div>
        </div>
      ),
    },
    {
      key: 'matchScore',
      header: 'Match Compatibility',
      sortable: true,
      render: (app) => {
        const score = app.matchScore || 0;
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${
              score >= 75
                ? 'bg-emerald-50 text-emerald-700'
                : score >= 50
                ? 'bg-[#EAF4FF] text-[#1457D9]'
                : 'bg-slate-100 text-[#15243D]'
            }`}
          >
            {score}% Match
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Stage Status',
      sortable: true,
      render: (app) => <AdminStatusBadge status={app.status} />,
    },
    {
      key: 'appliedAt',
      header: 'Applied Date',
      sortable: true,
      render: (app) => (
        <span className="text-[#52627A] font-mono text-[11px]">
          {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : 'N/A'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (app) => (
        <button
          onClick={() => setSelectedApp(app)}
          title="Inspect Application"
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
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Application Pipeline Oversight</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Monitor applicant volumes, hiring velocities, and candidate status across all employer postings.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-md bg-slate-100 border border-[#DBE8F7] text-[#15243D] text-xs font-semibold">
          {applications.length} Total Submissions
        </div>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadApplications} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* Main Table */}
      {loading ? (
        <AdminLoadingState rows={6} />
      ) : (
        <AdminDataTable
          data={applications}
          columns={columns}
          keyExtractor={(app) => app.id}
          searchPlaceholder="Search by student, opportunity, or employer..."
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            AdminService.getApplications({
              search: val,
              status: statusFilter === 'ALL' ? undefined : (statusFilter as ApplicationStatus),
            })
              .then(setApplications)
              .catch((err) => setLoadError(err?.message || 'Search failed.'));
          }}
          filtersSlot={
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs py-2 px-3 bg-white rounded-md border border-[#DBE8F7] focus:outline-hidden focus:ring-2 focus:ring-[#20BDF3] cursor-pointer"
            >
              <option value="ALL">All Application Stages</option>
              <option value="APPLIED">Applied</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="SHORTLISTED">Shortlisted</option>
              <option value="INTERVIEW">Interview Scheduled</option>
              <option value="SELECTED">Selected / Hired</option>
              <option value="REJECTED">Rejected</option>
              <option value="WITHDRAWN">Withdrawn</option>
            </select>
          }
        />
      )}

      {/* Application Inspection Drawer */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold text-[#15243D] bg-slate-100 px-2 py-0.5 rounded">
                  Application Record
                </span>
                <h3 className="text-base font-semibold text-[#15243D] mt-1">{selectedApp.opportunityTitle}</h3>
                <p className="text-xs text-[#52627A]">{selectedApp.companyName}</p>
              </div>
              <button
                onClick={() => setSelectedApp(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">Candidate Name</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedApp.studentName}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Current Stage</span>
                <div className="mt-1"><AdminStatusBadge status={selectedApp.status} /></div>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Candidate Email</span>
                <p className="font-mono text-[#15243D] mt-0.5">{selectedApp.studentEmail}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Match Compatibility</span>
                <p className="font-bold text-[#1457D9] mt-0.5">{selectedApp.matchScore || 0}%</p>
              </div>

              {selectedApp.strengths && selectedApp.strengths.length > 0 && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium block mb-1">Identified Strengths</span>
                  <div className="flex flex-wrap gap-1">
                    {selectedApp.strengths.map((st, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-100">
                        {st}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end">
              <button
                onClick={() => setSelectedApp(null)}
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

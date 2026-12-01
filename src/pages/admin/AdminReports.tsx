/**
 * AdminReports Page (Reports & Analytics)
 * SkillBridge Platform
 *
 * Visual analytics, real aggregations, distribution charts,
 * and secure CSV data export.
 */

import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  Calendar,
  Layers,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { AdminService } from '../../services/adminService';
import { AdminStatOverview } from '../../types/admin';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';

const PALETTE = ['#1457D9', '#059669', '#D97706', '#20BDF3', '#4B5F7B', '#0284C7'];

export const AdminReports: React.FC = () => {
  const [stats, setStats] = useState<AdminStatOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);

  useEffect(() => {
    AdminService.getOverviewStats()
      .then(setStats)
      .finally(() => setLoading(false));
  }, []);

  const handleExport = async (type: 'institutions' | 'industries' | 'students' | 'opportunities' | 'audit_logs') => {
    setExporting(type);
    try {
      const csv = await AdminService.exportToCSV(type);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `skillbridge_${type}_export_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('[AdminReports] Export failed:', err);
    } finally {
      setExporting(null);
    }
  };

  if (loading) {
    return <AdminLoadingState rows={5} />;
  }

  const ecosystemData = [
    { name: 'Students', count: stats?.totalStudents || 0 },
    { name: 'Institutions', count: stats?.totalInstitutions || 0 },
    { name: 'Companies', count: stats?.totalIndustries || 0 },
    { name: 'Opportunities', count: stats?.totalActiveOpportunities || 0 },
    { name: 'Applications', count: stats?.totalApplications || 0 },
  ];

  const institutionVerificationData = [
    { name: 'Verified', value: stats?.verifiedInstitutions || 0 },
    { name: 'Pending Review', value: stats?.pendingInstitutionApprovals || 0 },
  ];

  const industryVerificationData = [
    { name: 'Verified', value: stats?.verifiedIndustries || 0 },
    { name: 'Pending Review', value: stats?.pendingIndustryApprovals || 0 },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Reports & Regulatory Analytics</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Real-time ecosystem metrics, accreditation distribution, and compliance data exports.
          </p>
        </div>
      </div>

      {/* CSV Export Quick Action Cards */}
      <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs">
        <div className="flex items-center gap-2 mb-2">
          <FileSpreadsheet className="w-4 h-4 text-[#15243D]" />
          <h3 className="text-sm font-semibold text-[#15243D]">Secure Compliance Data Exports</h3>
        </div>
        <p className="text-xs text-[#52627A] mb-4">
          Export authoritative registry snapshots to CSV. In compliance with security standards, all private passwords, authentication secrets, and sensitive tokens are permanently stripped.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <button
            onClick={() => handleExport('institutions')}
            disabled={exporting !== null}
            className="p-3 rounded-md border border-[#DBE8F7] hover:border-slate-300 hover:bg-[#F8FBFE] text-left transition cursor-pointer disabled:opacity-50"
          >
            <span className="text-xs font-semibold text-[#15243D] block truncate">Institutions</span>
            <span className="text-[11px] text-[#52627A] block mt-0.5">CSV Roster</span>
            <span className="text-[10px] text-[#15243D] font-medium mt-2 inline-flex items-center gap-1">
              <Download className="w-3 h-3" />
              {exporting === 'institutions' ? 'Exporting...' : 'Download'}
            </span>
          </button>

          <button
            onClick={() => handleExport('industries')}
            disabled={exporting !== null}
            className="p-3 rounded-md border border-[#DBE8F7] hover:border-slate-300 hover:bg-[#F8FBFE] text-left transition cursor-pointer disabled:opacity-50"
          >
            <span className="text-xs font-semibold text-[#15243D] block truncate">Companies</span>
            <span className="text-[11px] text-[#52627A] block mt-0.5">CSV Roster</span>
            <span className="text-[10px] text-[#15243D] font-medium mt-2 inline-flex items-center gap-1">
              <Download className="w-3 h-3" />
              {exporting === 'industries' ? 'Exporting...' : 'Download'}
            </span>
          </button>

          <button
            onClick={() => handleExport('students')}
            disabled={exporting !== null}
            className="p-3 rounded-md border border-[#DBE8F7] hover:border-slate-300 hover:bg-[#F8FBFE] text-left transition cursor-pointer disabled:opacity-50"
          >
            <span className="text-xs font-semibold text-[#15243D] block truncate">Candidates</span>
            <span className="text-[11px] text-[#52627A] block mt-0.5">Readiness CSV</span>
            <span className="text-[10px] text-[#15243D] font-medium mt-2 inline-flex items-center gap-1">
              <Download className="w-3 h-3" />
              {exporting === 'students' ? 'Exporting...' : 'Download'}
            </span>
          </button>

          <button
            onClick={() => handleExport('opportunities')}
            disabled={exporting !== null}
            className="p-3 rounded-md border border-[#DBE8F7] hover:border-slate-300 hover:bg-[#F8FBFE] text-left transition cursor-pointer disabled:opacity-50"
          >
            <span className="text-xs font-semibold text-[#15243D] block truncate">Opportunities</span>
            <span className="text-[11px] text-[#52627A] block mt-0.5">Jobs & Internships</span>
            <span className="text-[10px] text-[#15243D] font-medium mt-2 inline-flex items-center gap-1">
              <Download className="w-3 h-3" />
              {exporting === 'opportunities' ? 'Exporting...' : 'Download'}
            </span>
          </button>

          <button
            onClick={() => handleExport('audit_logs')}
            disabled={exporting !== null}
            className="p-3 rounded-md border border-[#DBE8F7] hover:border-slate-300 hover:bg-[#F8FBFE] text-left transition cursor-pointer disabled:opacity-50"
          >
            <span className="text-xs font-semibold text-[#15243D] block truncate">Audit Trail</span>
            <span className="text-[11px] text-[#52627A] block mt-0.5">Activity Logs</span>
            <span className="text-[10px] text-[#15243D] font-medium mt-2 inline-flex items-center gap-1">
              <Download className="w-3 h-3" />
              {exporting === 'audit_logs' ? 'Exporting...' : 'Download'}
            </span>
          </button>
        </div>
      </div>

      {/* Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Total Ecosystem Volumes */}
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-[#15243D] mb-1">Statewide Platform Volumes</h3>
          <p className="text-xs text-[#52627A] mb-4">Total records currently verified in the SkillBridge registry</p>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ecosystemData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderRadius: '6px',
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Institution Accreditation Breakdown */}
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-[#15243D] mb-1">Institution Accreditation Rate</h3>
          <p className="text-xs text-[#52627A] mb-4">Proportion of verified universities vs pending accreditation</p>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={institutionVerificationData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={5}
                  dataKey="value"
                >
                  <Cell fill="#10b981" />
                  <Cell fill="#f59e0b" />
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderRadius: '6px',
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Legend iconType="square" wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

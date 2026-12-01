/**
 * AdminDashboard Page (Overview)
 * SkillBridge Platform
 *
 * Real metric cards, system statistics, Recharts analytics,
 * pending review alerts, and recent audit activity feed.
 */

import React, { useEffect, useState } from 'react';
import {
  GraduationCap,
  Building2,
  Briefcase,
  CheckCircle2,
  Clock,
  FolderKanban,
  FileText,
  Users,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  RefreshCw,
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
import { AdminStatOverview, AdminAuditLog } from '../../types/admin';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { ActionCard } from '../../components/common/ui/ActionCard';

interface AdminDashboardProps {
  onNavigateTab: (tab: string) => void;
}

const COLORS = ['#1457D9', '#047857', '#B45309', '#0369A1', '#4B5F7B', '#334155'];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigateTab }) => {
  const [stats, setStats] = useState<AdminStatOverview | null>(null);
  const [recentLogs, setRecentLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewStats, logs] = await Promise.all([
        AdminService.getOverviewStats(),
        AdminService.getAuditLogs({ limitCount: 8 }),
      ]);
      setStats(overviewStats);
      setRecentLogs(logs);
    } catch (err: any) {
      console.error('[AdminDashboard] Failed to load overview data:', err);
      setError('Could not load overview metrics from the database. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <AdminLoadingState type="cards" />
        <AdminLoadingState rows={4} />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="bg-white rounded-lg border border-rose-200 p-8 text-center my-6 shadow-2xs">
        <div className="w-12 h-12 rounded-lg bg-rose-50 text-rose-600 mx-auto flex items-center justify-center mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-800">Connection Error</h3>
        <p className="text-xs text-slate-500 mt-1 mb-4">{error || 'Failed to fetch platform metrics.'}</p>
        <button
          onClick={loadData}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#1457D9] text-white rounded-lg text-xs font-semibold hover:bg-[#1048B8] transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry Request
        </button>
      </div>
    );
  }

  const roleDistributionData = [
    { name: 'Students', value: stats.totalStudents },
    { name: 'Institutions', value: stats.totalInstitutions },
    { name: 'Companies', value: stats.totalIndustries },
  ];

  const verificationBreakdownData = [
    { name: 'Verified Inst.', value: stats.verifiedInstitutions },
    { name: 'Pending Inst.', value: stats.pendingInstitutionApprovals },
    { name: 'Verified Ind.', value: stats.verifiedIndustries },
    { name: 'Pending Ind.', value: stats.pendingIndustryApprovals },
  ];

  return (
    <div className="space-y-4">
      {/* Admin Header Banner */}
      <div className="rounded-lg p-4 sm:p-5 bg-white border border-[#DBE8F7] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[#1457D9] font-semibold text-xs">
            Platform Operations
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-[#15243D] mt-1.5 mb-1 tracking-tight">
            Good morning, Administrator
          </h1>
          <p className="text-[#52627A] text-xs sm:text-sm max-w-2xl leading-relaxed">
            Everything important in one operational view: institutional accreditation, company partnerships, student candidate readiness, and platform governance.
          </p>
        </div>
      </div>

      {/* Pending Approvals Notice Banner if items are awaiting review */}
      {(stats.pendingInstitutionApprovals > 0 || stats.pendingIndustryApprovals > 0) && (
        <div className="bg-[#FFF8E6] border border-[#FFE08A] rounded-lg p-3 sm:p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#FFF0C2] text-[#7C5200] flex items-center justify-center shrink-0 border border-[#FFE08A]">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#15243D]">
                Action Required: {stats.pendingInstitutionApprovals + stats.pendingIndustryApprovals} Organizations Awaiting Approval
              </h4>
              <p className="text-xs text-[#52627A] mt-0.5">
                {stats.pendingInstitutionApprovals} academic institution{stats.pendingInstitutionApprovals !== 1 ? 's' : ''} and{' '}
                {stats.pendingIndustryApprovals} industry partner{stats.pendingIndustryApprovals !== 1 ? 's' : ''} submitted registration profiles.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('admin-approvals')}
            className="px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold rounded-md transition shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <span>Review Queue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard
          title="Total Students"
          value={stats.totalStudents}
          description="Enrolled student candidates"
          icon={<GraduationCap className="w-5 h-5" />}
          iconColor="blue"
          actionLabel="View Students"
          onClick={() => onNavigateTab('admin-students')}
        />
        <AdminStatCard
          title="Institutions"
          value={stats.totalInstitutions}
          description={`${stats.verifiedInstitutions} verified · ${stats.pendingInstitutionApprovals} pending`}
          icon={<Building2 className="w-5 h-5" />}
          iconColor="emerald"
          badgeText={stats.pendingInstitutionApprovals > 0 ? `${stats.pendingInstitutionApprovals} Pending` : undefined}
          actionLabel="Manage Directory"
          onClick={() => onNavigateTab('admin-institutions')}
        />
        <AdminStatCard
          title="Industry Partners"
          value={stats.totalIndustries}
          description={`${stats.verifiedIndustries} verified · ${stats.pendingIndustryApprovals} pending`}
          icon={<Briefcase className="w-5 h-5" />}
          iconColor="indigo"
          badgeText={stats.pendingIndustryApprovals > 0 ? `${stats.pendingIndustryApprovals} Pending` : undefined}
          actionLabel="Manage Companies"
          onClick={() => onNavigateTab('admin-industries')}
        />
        <AdminStatCard
          title="Active Opportunities"
          value={stats.totalActiveOpportunities}
          description={`${stats.totalApplications} total applications`}
          icon={<FolderKanban className="w-5 h-5" />}
          iconColor="blue"
          actionLabel="Moderate Postings"
          onClick={() => onNavigateTab('admin-opportunities')}
        />
      </div>

            {/* Quick Actions Bar */}
      <div>
        <div className="flex items-center justify-between mb-3 px-1">
          <h4 className="text-xs font-semibold text-[#52627A]">Quick Administrative Actions</h4>
          <span className="text-[11px] text-[#52627A]">One-tap shortcuts</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <ActionCard
            id="admin-action-users"
            icon={<Users className="w-4 h-4 text-[#1457D9]" />}
            title="Manage Users"
            description="Directory and role-based access governance across all stakeholders."
            metric={`${stats.totalStudents + stats.totalInstitutions + stats.totalIndustries} Accounts`}
            onClick={() => onNavigateTab('admin-users')}
          />
          <ActionCard
            id="admin-action-approvals"
            icon={<CheckCircle2 className="w-4 h-4 text-[#E2A619]" />}
            title="Approvals Center"
            description="Review pending partner registrations and institutional credentials."
            metric={`${stats.pendingInstitutionApprovals + stats.pendingIndustryApprovals} Pending`}
            badge={
              (stats.pendingInstitutionApprovals + stats.pendingIndustryApprovals > 0) ? (
                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                  Action Required
                </span>
              ) : undefined
            }
            onClick={() => onNavigateTab('admin-approvals')}
          />
          <ActionCard
            id="admin-action-reports"
            icon={<TrendingUp className="w-4 h-4 text-[#20BDF3]" />}
            title="Reports & Analytics"
            description="Inspect platform analytics, cohort metrics, and compliance exports."
            metric={`${stats.totalApplications} Submissions`}
            onClick={() => onNavigateTab('admin-reports')}
          />
          <ActionCard
            id="admin-action-settings"
            icon={<FileText className="w-4 h-4 text-[#16A268]" />}
            title="System Settings"
            description="Platform configurations, audit trail policies, and security parameters."
            metric="Active"
            onClick={() => onNavigateTab('admin-settings')}
          />
        </div>
      </div>

      {/* Visual Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Role Distribution Bar Chart */}
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-4.5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#15243D]">Ecosystem Distribution</h3>
              <p className="text-xs text-[#52627A] mt-0.5">Verified entities by platform stakeholder category</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-[#EAF4FF] text-[#1457D9] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleDistributionData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#52627A' }} stroke="#DBE8F7" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#52627A' }} stroke="#DBE8F7" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '8px',
                    border: '1px solid #DBE8F7',
                    color: '#15243D',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(21,36,61,0.08)',
                  }}
                />
                <Bar dataKey="value" fill="#1457D9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Accreditation Status Breakdown */}
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-4.5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#15243D]">Accreditation & Approval Status</h3>
              <p className="text-xs text-[#52627A] mt-0.5">Distribution of institutional and industry verification</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-[#E6F8F0] text-[#16A268] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={verificationBreakdownData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {verificationBreakdownData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '8px',
                    border: '1px solid #DBE8F7',
                    color: '#15243D',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(21,36,61,0.08)',
                  }}
                />
                <Legend iconType="square" wrapperStyle={{ fontSize: '11px', color: '#52627A' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Administrative Audit Activity Feed */}
      <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-4.5 shadow-sm">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#EDF3FA]">
          <div>
            <h3 className="text-sm font-bold text-[#15243D]">Recent Administrative Activity</h3>
            <p className="text-xs text-[#52627A] mt-0.5">Latest actions recorded in the immutable audit log</p>
          </div>
          <button
            onClick={() => onNavigateTab('admin-audit-logs')}
            className="text-xs font-bold text-[#1457D9] hover:text-[#0F2C5C] flex items-center gap-1 cursor-pointer"
          >
            <span>All Audit Logs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-xs text-[#52627A] py-8 text-center">No recent administrative activities recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#EDF3FA]">
            {recentLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#F8FBFF] px-2 rounded-lg transition">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#EAF4FF] text-[#1457D9] flex items-center justify-center font-bold text-xs shrink-0 border border-[#DBE8F7]">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#15243D]">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    {log.reason && (
                      <span className="text-xs text-[#52627A] ml-2 italic">“{log.reason}”</span>
                    )}
                    <div className="text-[11px] text-[#52627A] mt-0.5">
                      Target: <span className="font-semibold text-[#15243D]">{log.targetType || 'ENTITY'}</span> {log.targetId ? `(${log.targetId})` : ''} · By: {log.performedBy}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-[#52627A] shrink-0 self-end sm:self-auto font-mono bg-[#F0F6FF] px-2.5 py-1 rounded border border-[#DBE8F7]">
                  {new Date(log.timestamp).toLocaleDateString()} {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

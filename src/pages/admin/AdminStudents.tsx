/**
 * AdminStudents Page
 * SkillBridge Platform
 *
 * Student directory oversight: readiness evaluation, profile completeness,
 * verified Skill Passports, and reversible account status moderation.
 */

import React, { useEffect, useState } from 'react';
import {
  GraduationCap,
  ShieldCheck,
  Eye,
  Ban,
  RefreshCw,
  ExternalLink,
  Award,
  Layers,
  Search,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { Student } from '../../types/user';
import { AdminDataTable, Column } from '../../components/admin/AdminDataTable';
import { AdminStatCard } from '../../components/admin/AdminStatCard';
import { AdminConfirmDialog } from '../../components/admin/AdminConfirmDialog';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { useFirebaseAuth } from '../../context/AuthContext';

export const AdminStudents: React.FC = () => {
  const { currentUser } = useFirebaseAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  // Suspension / Reactivation state
  const [actionType, setActionType] = useState<'suspend' | 'reactivate' | null>(null);
  const [actionTarget, setActionTarget] = useState<Student | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadStudents = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await AdminService.getStudents({ search });
      setStudents(records);
    } catch (err: any) {
      console.error('[AdminStudents] Error loading students:', err);
      setLoadError(err?.message || 'Unable to load student records. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [search]);

  const handleConfirmAction = async (reason?: string) => {
    if (!actionTarget || !actionType) return;
    setActionLoading(true);
    try {
      const actorUid = currentUser?.uid || 'admin';
      if (actionType === 'suspend') {
        await AdminService.suspendStudent(actionTarget.uid, actorUid, reason || '');
      } else {
        await AdminService.reactivateStudent(actionTarget.uid, actorUid);
      }
      setActionType(null);
      setActionTarget(null);
      await loadStudents();
    } catch (err) {
      console.error('[AdminStudents] Action failed:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const columns: Column<Student>[] = [
    {
      key: 'fullName',
      header: 'Student Candidate',
      sortable: true,
      render: (st) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#EAF4FF] border border-[#DBE8F7] text-[#1457D9] flex items-center justify-center font-bold text-xs shrink-0">
            {st.fullName ? st.fullName.charAt(0).toUpperCase() : 'S'}
          </div>
          <div>
            <div className="font-bold text-[#15243D]">{st.fullName || 'Anonymous Student'}</div>
            <div className="text-[11px] text-[#52627A]">{st.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Academic Details',
      sortable: true,
      render: (st) => (
        <div>
          <span className="font-semibold text-[#15243D]">{st.department || 'General Studies'}</span>
          <div className="text-[11px] text-[#52627A]">
            {st.degree || 'B.Tech'} {st.graduationYear ? `· Class of ${st.graduationYear}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'readinessScore',
      header: 'Readiness Index',
      sortable: true,
      render: (st) => {
        const score = st.readinessScore || 0;
        const color =
          score >= 75 ? 'text-emerald-700 bg-emerald-50 border-emerald-200/60' :
          score >= 50 ? 'text-[#1457D9] bg-[#EAF4FF] border-[#DBE8F7]/60' :
          'text-amber-700 bg-amber-50 border-amber-200/60';
        return (
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${color}`}>
            {score}% Readiness
          </span>
        );
      },
    },
    {
      key: 'skills',
      header: 'Skill Passport',
      render: (st) => (
        <div className="flex items-center gap-1.5 text-xs text-[#52627A]">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>{st.skills?.length || 0} skills ({st.skills?.filter((s) => s.verified).length || 0} verified)</span>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (st) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => setSelectedStudent(st)}
            title="View Student Profile"
            className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setActionTarget(st);
              setActionType('suspend');
            }}
            title="Suspend Account"
            className="p-1.5 rounded-lg text-[#52627A] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          >
            <Ban className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Student Candidates</h2>
          <p className="text-xs text-[#52627A] mt-0.5">
            Oversight of student skill passports, assessment progress, and account access integrity.
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-md bg-[#EAF4FF] border border-[#DBE8F7] text-[#1457D9] text-xs font-semibold">
          {students.length} Candidates Enrolled
        </div>
      </div>

      {loadError && (
        <div role="alert" className="p-3.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button onClick={loadStudents} className="px-3 py-1 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

            {/* 4 Student Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <AdminStatCard
          title="Total Candidates"
          value={students.length}
          description="Enrolled student learners"
          icon={<GraduationCap className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Skill Passports"
          value={students.filter((s) => (s.skills || []).some((sk) => sk.verified)).length}
          description="With verified credentials"
          icon={<ShieldCheck className="w-5 h-5" />}
          iconColor="emerald"
        />
        <AdminStatCard
          title="Benchmark Ready"
          value={students.filter((s) => s.readinessScore >= 70).length}
          description="Score >= 70% threshold"
          icon={<Award className="w-5 h-5" />}
          iconColor="blue"
        />
        <AdminStatCard
          title="Active Profiles"
          value={students.filter((s) => s.profileCompletion >= 50).length}
          description=">= 50% completed profile"
          icon={<Layers className="w-5 h-5" />}
          iconColor="slate"
        />
      </div>

      {/* Main Table */}
      {loading ? (
        <AdminLoadingState rows={6} />
      ) : (
        <AdminDataTable
          data={students}
          columns={columns}
          keyExtractor={(st) => st.uid}
          searchPlaceholder="Search candidates by name, email, or department..."
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            AdminService.getStudents({ search: val })
              .then(setStudents)
              .catch((err) => setLoadError(err?.message || 'Search failed.'));
          }}
        />
      )}

      {/* Student Details Inspection Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
          <div className="bg-white rounded-lg max-w-lg w-full p-5 sm:p-6 shadow-md border border-[#DBE8F7] max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#EAF4FF] border border-[#DBE8F7] text-[#1457D9] flex items-center justify-center font-bold text-base">
                  {selectedStudent.fullName?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-semibold text-[#15243D]">{selectedStudent.fullName}</h3>
                  <p className="text-xs text-[#52627A]">{selectedStudent.email}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedStudent(null)}
                className="text-[#52627A] hover:text-[#52627A] text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="pt-3 border-t border-[#DBE8F7] grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#52627A] font-medium">Department</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedStudent.department || 'N/A'}</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Degree & Year</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedStudent.degree || 'B.Tech'} ({selectedStudent.graduationYear || '2026'})</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Readiness Score</span>
                <p className="font-bold text-[#1457D9] mt-0.5">{selectedStudent.readinessScore || 0}%</p>
              </div>
              <div>
                <span className="text-[#52627A] font-medium">Profile Completion</span>
                <p className="font-semibold text-[#15243D] mt-0.5">{selectedStudent.profileCompletion || 0}%</p>
              </div>

              {/* Skills breakdown */}
              <div className="col-span-2 pt-2 border-t border-[#DBE8F7]">
                <span className="font-medium text-[#15243D] block mb-2">Verified Skill Passport Inventory:</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedStudent.skills && selectedStudent.skills.length > 0 ? (
                    selectedStudent.skills.map((sk, idx) => (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                          sk.verified
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-[#F8FBFE] text-[#52627A] border-[#DBE8F7]'
                        }`}
                      >
                        {sk.name} ({sk.score}%) {sk.verified ? '✓' : ''}
                      </span>
                    ))
                  ) : (
                    <span className="text-[#52627A] italic">No skills registered yet.</span>
                  )}
                </div>
              </div>

              {selectedStudent.bio && (
                <div className="col-span-2">
                  <span className="text-[#52627A] font-medium">Bio</span>
                  <p className="text-[#52627A] mt-1 leading-relaxed">{selectedStudent.bio}</p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#DBE8F7] flex justify-end gap-2">
              <a
                href={`/passport/${selectedStudent.uid}`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs flex items-center gap-1.5 transition"
              >
                <span>Open Public Passport</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={() => setSelectedStudent(null)}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#15243D] rounded-md font-medium text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Suspension */}
      <AdminConfirmDialog
        isOpen={Boolean(actionType && actionTarget)}
        title={actionType === 'suspend' ? 'Suspend Student Account' : 'Reactivate Student Account'}
        message={
          actionType === 'suspend'
            ? `Suspend access for "${actionTarget?.fullName}". The student's assessment achievements and passport records will remain intact, but sign-in will be paused.`
            : `Reactivate access for "${actionTarget?.fullName}".`
        }
        variant={actionType === 'suspend' ? 'danger' : 'success'}
        confirmLabel={actionType === 'suspend' ? 'Suspend Access' : 'Reactivate Account'}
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

import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Columns,
  Filter,
  List,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { Application, ApplicationStatus } from '../../types/application';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';
import { CandidateDossierModal } from './CandidateDossierModal';

interface IndustryCandidatePipelineProps {
  opportunities: Opportunity[];
  applications: Application[];
  students: Student[];
  onStatusChange: (appId: string, status: ApplicationStatus, notes?: string) => void;
}

const STAGES: { id: ApplicationStatus; label: string; color: string }[] = [
  { id: 'APPLIED', label: 'Applied', color: 'border-slate-300 bg-slate-50' },
  { id: 'UNDER_REVIEW', label: 'Under Review', color: 'border-blue-300 bg-blue-50/50' },
  { id: 'SHORTLISTED', label: 'Shortlisted', color: 'border-emerald-300 bg-emerald-50/50' },
  { id: 'INTERVIEW', label: 'Interview', color: 'border-purple-300 bg-purple-50/50' },
  { id: 'SELECTED', label: 'Selected / Offer', color: 'border-indigo-300 bg-indigo-50/50' },
  { id: 'REJECTED', label: 'Archived', color: 'border-rose-200 bg-rose-50/30' },
];

export const IndustryCandidatePipeline: React.FC<IndustryCandidatePipelineProps> = ({
  opportunities,
  applications,
  students,
  onStatusChange,
}) => {
  const [selectedOppId, setSelectedOppId] = useState<string>(
    opportunities[0]?.id || ''
  );
  const [viewMode, setViewMode] = useState<'KANBAN' | 'LIST'>('KANBAN');
  const [inspectingApp, setInspectingApp] = useState<Application | null>(null);

  const selectedOpp =
    opportunities.find((o) => o.id === selectedOppId) || opportunities[0];

  const oppApplications = applications
    .filter((a) => a.opportunityId === selectedOpp?.id)
    .sort((a, b) => b.matchScore - a.matchScore);

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900">
              Deterministic Candidate Pipeline & Ranking
            </h1>
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold">
              Step 3
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Candidates ranked strictly by the deterministic 50/15/15/10/5/5 formula. Advance stages with full audit logging.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {/* Opportunity Dropdown */}
          <select
            value={selectedOppId}
            onChange={(e) => setSelectedOppId(e.target.value)}
            className="text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            {opportunities.map((opp) => (
              <option key={opp.id} value={opp.id}>
                {opp.title} ({opp.type})
              </option>
            ))}
          </select>

          {/* View Toggle */}
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setViewMode('KANBAN')}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded font-semibold transition ${
                viewMode === 'KANBAN'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
            <button
              onClick={() => setViewMode('LIST')}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded font-semibold transition ${
                viewMode === 'LIST'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Ranked List</span>
            </button>
          </div>
        </div>
      </div>

      {/* KANBAN BOARD VIEW */}
      {viewMode === 'KANBAN' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3.5 items-start">
          {STAGES.map((stage) => {
            const stageApps = oppApplications.filter(
              (a) => a.status === stage.id
            );
            return (
              <div
                key={stage.id}
                className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col min-h-[500px]"
              >
                {/* Column Header */}
                <div
                  className={`p-3 rounded-t-xl border-b flex items-center justify-between text-xs font-bold ${stage.color}`}
                >
                  <span className="text-slate-800">{stage.label}</span>
                  <span className="w-5 h-5 rounded-full bg-white/90 text-slate-700 flex items-center justify-center text-[10px] font-bold shadow-xs">
                    {stageApps.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="p-2 space-y-2.5 flex-1 overflow-y-auto">
                  {stageApps.map((app) => (
                    <div
                      key={app.id}
                      className="p-3 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 shadow-xs hover:shadow-md transition space-y-2 cursor-pointer"
                      onClick={() => setInspectingApp(app)}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-bold text-xs text-slate-900 leading-snug">
                          {app.studentName}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                            app.matchScore >= 80
                              ? 'bg-emerald-100 text-emerald-800'
                              : app.matchScore >= 70
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {app.matchScore}%
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500">
                        {app.studentDegree} · {app.studentBranch}
                      </p>

                      {app.strengths && app.strengths.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {app.strengths.slice(0, 2).map((s) => (
                            <span
                              key={s}
                              className="text-[9px] bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded font-medium"
                            >
                              ✓ {s}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Quick Move Trigger Buttons - Strictly Valid State Machine Transitions */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                        <span className="text-indigo-600 font-semibold hover:underline">
                          View Dossier →
                        </span>
                        {stage.id === 'APPLIED' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(app.id, 'UNDER_REVIEW');
                            }}
                            className="text-blue-700 font-bold hover:underline"
                          >
                            Under Review →
                          </button>
                        )}
                        {stage.id === 'UNDER_REVIEW' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(app.id, 'SHORTLISTED');
                            }}
                            className="text-emerald-700 font-bold hover:underline"
                          >
                            Shortlist →
                          </button>
                        )}
                        {stage.id === 'SHORTLISTED' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(app.id, 'INTERVIEW');
                            }}
                            className="text-purple-700 font-bold hover:underline"
                          >
                            Interview →
                          </button>
                        )}
                        {stage.id === 'INTERVIEW' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(app.id, 'SELECTED');
                            }}
                            className="text-indigo-700 font-bold hover:underline"
                          >
                            Select / Offer →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}

                  {stageApps.length === 0 && (
                    <div className="text-center py-10 text-slate-400 text-[11px]">
                      No candidates in {stage.label.toLowerCase()}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* RANKED LIST VIEW */
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Rank & Candidate</th>
                  <th className="py-3 px-4">Academic Background</th>
                  <th className="py-3 px-4 text-center">Deterministic Match</th>
                  <th className="py-3 px-4">Top Strengths</th>
                  <th className="py-3 px-4">Remediation Gaps</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {oppApplications.map((app, idx) => (
                  <tr
                    key={app.id}
                    className="hover:bg-slate-50/70 transition cursor-pointer"
                    onClick={() => setInspectingApp(app)}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px] flex items-center justify-center">
                          #{idx + 1}
                        </span>
                        <div>
                          <span className="font-bold text-slate-900 block">
                            {app.studentName}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {app.studentEmail}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium">
                      {app.studentDegree} in {app.studentBranch}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                          app.matchScore >= 80
                            ? 'bg-emerald-100 text-emerald-800'
                            : app.matchScore >= 70
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {app.matchScore}% Match
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(app.strengths || []).slice(0, 2).map((s) => (
                          <span
                            key={s}
                            className="px-1.5 py-0.2 bg-emerald-50 text-emerald-700 rounded text-[10px] font-medium"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {(app.gaps || []).slice(0, 2).map((g) => (
                          <span
                            key={g}
                            className="px-1.5 py-0.2 bg-rose-50 text-rose-700 rounded text-[10px] font-medium"
                          >
                            {g}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                        {app.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectingApp(app);
                        }}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-semibold text-[11px]"
                      >
                        View Dossier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Candidate Dossier Inspection Modal */}
      {inspectingApp && (
        <CandidateDossierModal
          application={inspectingApp}
          candidate={students.find((s) => s.uid === inspectingApp.studentId)}
          onClose={() => setInspectingApp(null)}
          onStatusChange={(appId, newStatus, notes) => {
            onStatusChange(appId, newStatus, notes);
            setInspectingApp(null);
          }}
        />
      )}
    </div>
  );
};

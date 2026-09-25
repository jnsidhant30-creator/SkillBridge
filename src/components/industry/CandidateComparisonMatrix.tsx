import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Filter,
  Layers,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { Application } from '../../types/application';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';

interface CandidateComparisonMatrixProps {
  opportunities: Opportunity[];
  applications: Application[];
  students: Student[];
  onSelectApplication: (app: Application) => void;
}

export const CandidateComparisonMatrix: React.FC<CandidateComparisonMatrixProps> = ({
  opportunities,
  applications,
  students,
  onSelectApplication,
}) => {
  const [selectedOppId, setSelectedOppId] = useState<string>(
    opportunities[0]?.id || ''
  );

  const selectedOpp =
    opportunities.find((o) => o.id === selectedOppId) || opportunities[0];

  // Get applications for this opportunity, sorted by match score descending (deterministic ranking)
  const oppApplications = applications
    .filter((a) => a.opportunityId === selectedOpp?.id)
    .sort((a, b) => b.matchScore - a.matchScore);

  const requiredSkills = selectedOpp?.requiredSkills || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900">
              Candidate Comparison Competency Matrix
            </h1>
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold">
              Step 3
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Side-by-side multi-candidate evaluation against {selectedOpp?.title} required skill thresholds.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">
            Selected Opportunity:
          </label>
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
        </div>
      </div>

      {/* Side-by-Side Matrix Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-700">
            Comparing {oppApplications.length} Applicants (Ranked by Deterministic Match %)
          </span>
          <span className="text-slate-500">
            Threshold values benchmarked by {selectedOpp?.companyName}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="py-3.5 px-4 font-bold text-slate-800 min-w-[200px] border-r border-slate-200">
                  Evaluation Criteria / Skill
                </th>
                <th className="py-3.5 px-4 font-bold text-indigo-700 min-w-[130px] border-r border-slate-200 bg-indigo-50/50">
                  Required Target
                </th>
                {oppApplications.map((app, idx) => (
                  <th
                    key={app.id}
                    className="py-3.5 px-4 min-w-[170px] border-r border-slate-200 last:border-r-0"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          #{idx + 1} {app.studentName}
                        </span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
                          {app.matchScore}% Match
                        </span>
                        <span className="text-[10px] uppercase font-semibold text-slate-500">
                          {app.status}
                        </span>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* Overall Match Row */}
              <tr className="bg-indigo-50/20 font-bold">
                <td className="py-3 px-4 text-slate-900 border-r border-slate-200">
                  Deterministic Match Score
                </td>
                <td className="py-3 px-4 text-indigo-700 border-r border-slate-200">
                  100% Target
                </td>
                {oppApplications.map((app) => (
                  <td
                    key={app.id}
                    className="py-3 px-4 border-r border-slate-200 last:border-r-0"
                  >
                    <span
                      className={`text-base font-extrabold ${
                        app.matchScore >= 80
                          ? 'text-emerald-600'
                          : app.matchScore >= 70
                          ? 'text-blue-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {app.matchScore}%
                    </span>
                  </td>
                ))}
              </tr>

              {/* Readiness Score Row */}
              <tr>
                <td className="py-2.5 px-4 text-slate-700 font-semibold border-r border-slate-200">
                  Overall Readiness Score
                </td>
                <td className="py-2.5 px-4 text-slate-500 border-r border-slate-200">
                  &gt; 70% Recommended
                </td>
                {oppApplications.map((app) => {
                  const student = students.find((s) => s.uid === app.studentId);
                  const readiness =
                    app.studentReadinessScore || student?.readinessScore || 70;
                  return (
                    <td
                      key={app.id}
                      className="py-2.5 px-4 font-semibold text-slate-800 border-r border-slate-200 last:border-r-0"
                    >
                      {readiness}%
                    </td>
                  );
                })}
              </tr>

              {/* Required Skills Rows */}
              {requiredSkills.map((req) => (
                <tr key={req.name} className="hover:bg-slate-50/50 transition">
                  <td className="py-2.5 px-4 text-slate-800 font-medium border-r border-slate-200">
                    <span className="font-semibold">{req.name}</span>
                    {req.mandatory && (
                      <span className="ml-1.5 text-[9px] font-bold text-rose-600 uppercase">
                        Mandatory
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-bold text-indigo-700 border-r border-slate-200 bg-indigo-50/20">
                    {req.score} pts
                  </td>
                  {oppApplications.map((app) => {
                    const skillMatch = app.skillMatchItems?.find(
                      (item) => item.name.toLowerCase() === req.name.toLowerCase()
                    );
                    const studentScore = skillMatch ? skillMatch.studentScore : 0;
                    const met = studentScore >= req.score;
                    const gap = Math.max(req.score - studentScore, 0);

                    return (
                      <td
                        key={app.id}
                        className="py-2.5 px-4 border-r border-slate-200 last:border-r-0"
                      >
                        <div className="flex items-center space-x-2">
                          <span
                            className={`font-bold ${
                              met ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {studentScore}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              met
                                ? 'bg-emerald-100 text-emerald-800'
                                : gap <= 15
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {met ? 'Met' : `-${gap}`}
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Action Buttons Row */}
              <tr className="bg-slate-50">
                <td className="py-3 px-4 font-bold text-slate-700 border-r border-slate-200">
                  Dossier Action
                </td>
                <td className="py-3 px-4 border-r border-slate-200 text-slate-400">
                  —
                </td>
                {oppApplications.map((app) => (
                  <td
                    key={app.id}
                    className="py-3 px-4 border-r border-slate-200 last:border-r-0"
                  >
                    <button
                      onClick={() => onSelectApplication(app)}
                      className="w-full py-1.5 px-2.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-[11px] transition shadow-sm"
                    >
                      Open Dossier
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

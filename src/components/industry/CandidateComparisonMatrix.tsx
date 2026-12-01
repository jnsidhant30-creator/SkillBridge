import React, { useState } from 'react';
import {
 Check,
 CheckCircle2,
 ChevronRight,
 Filter,
 Layers,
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
 <div className="space-y-4">
 {/* Header */}
 <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div>
 <div className="flex items-center space-x-2">
 <h1 className="text-xl font-bold text-[#15243D]">
 Candidate Comparison Matrix
 </h1>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Side-by-side multi-candidate evaluation against {selectedOpp?.title} required skill thresholds.
 </p>
 </div>

 <div className="flex items-center space-x-2">
 <label className="text-xs font-semibold text-[#52627A] whitespace-nowrap">
 Selected Opportunity:
 </label>
 <select
 value={selectedOppId}
 onChange={(e) => setSelectedOppId(e.target.value)}
 className="text-xs font-medium bg-[#F8FBFE] border border-slate-300 rounded-lg px-3 py-2 text-[#15243D] focus:ring-2 focus:ring-[#20BDF3] focus:outline-none"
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
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs overflow-hidden">
 <div className="p-4 border-b border-[#DBE8F7] bg-[#F8FBFE] flex items-center justify-between text-xs">
 <span className="font-bold text-[#15243D]">
 Comparing {oppApplications.length} Applicants (Ranked by Deterministic Match %)
 </span>
 <span className="text-[#52627A]">
 Threshold values benchmarked by {selectedOpp?.companyName}
 </span>
 </div>

 <div className="overflow-x-auto min-w-0">
 <table className="w-full text-left text-xs border-collapse">
 <thead>
 <tr className="border-b border-[#DBE8F7] bg-[#F8FBFE]">
 <th className="py-2 px-3 text-xs font-bold text-[#15243D] min-w-[200px] border-r border-[#DBE8F7]">
 Evaluation Criteria / Skill
 </th>
 <th className="py-2 px-3 text-xs font-bold text-[#1457D9] min-w-[130px] border-r border-[#DBE8F7] bg-[#EAF4FF]/50">
 Required Target
 </th>
 {oppApplications.map((app, idx) => (
 <th
 key={app.id}
 className="py-2 px-3 text-xs min-w-[170px] border-r border-[#DBE8F7] last:border-r-0"
 >
 <div className="space-y-1">
 <div className="flex items-center justify-between">
 <span className="font-bold text-[#15243D]">
 #{idx + 1} {app.studentName}
 </span>
 </div>
 <div className="flex items-center space-x-1.5">
 <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EAF4FF] text-[#1457D9]">
 {app.matchScore}% Match
 </span>
 <span className="text-[10px] uppercase font-semibold text-[#52627A]">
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
 <tr className="bg-[#EAF4FF]/20 font-bold">
 <td className="py-3 px-4 text-[#15243D] border-r border-[#DBE8F7]">
 Deterministic Match Score
 </td>
 <td className="py-3 px-4 text-[#1457D9] border-r border-[#DBE8F7]">
 100% Target
 </td>
 {oppApplications.map((app) => (
 <td
 key={app.id}
 className="py-3 px-4 border-r border-[#DBE8F7] last:border-r-0"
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
 <td className="py-2.5 px-4 text-[#15243D] font-semibold border-r border-[#DBE8F7]">
 Overall Readiness Score
 </td>
 <td className="py-2.5 px-4 text-[#52627A] border-r border-[#DBE8F7]">
 &gt; 70% Recommended
 </td>
 {oppApplications.map((app) => {
 const student = students.find((s) => s.uid === app.studentId);
 const readiness =
 app.studentReadinessScore || student?.readinessScore || 70;
 return (
 <td
 key={app.id}
 className="py-2.5 px-4 font-semibold text-[#15243D] border-r border-[#DBE8F7] last:border-r-0"
 >
 {readiness}%
 </td>
 );
 })}
 </tr>

 {/* Required Skills Rows */}
 {requiredSkills.map((req) => (
 <tr key={req.name} className="hover:bg-[#F8FBFE] transition">
 <td className="py-2.5 px-4 text-[#15243D] font-medium border-r border-[#DBE8F7]">
 <span className="font-semibold">{req.name}</span>
 {req.mandatory && (
 <span className="ml-1.5 text-[9px] font-bold text-rose-600 uppercase">
 Mandatory
 </span>
 )}
 </td>
 <td className="py-2.5 px-4 font-bold text-[#1457D9] border-r border-[#DBE8F7] bg-[#EAF4FF]/20">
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
 className="py-2.5 px-4 border-r border-[#DBE8F7] last:border-r-0"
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
 <tr className="bg-[#F8FBFE]">
 <td className="py-3 px-4 font-bold text-[#15243D] border-r border-[#DBE8F7]">
 Dossier Action
 </td>
 <td className="py-3 px-4 border-r border-[#DBE8F7] text-[#52627A]">
 -
 </td>
 {oppApplications.map((app) => (
 <td
 key={app.id}
 className="py-3 px-4 border-r border-[#DBE8F7] last:border-r-0"
 >
 <button
 onClick={() => onSelectApplication(app)}
 className="w-full py-1.5 px-2.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold text-[11px] transition-colors shadow-xs cursor-pointer"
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

import React, { useState } from 'react';
import {
 AlertCircle,
 Brain,
 CheckCircle2,
 FileText,
 Plus,
 Trash2,
 X,
} from 'lucide-react';
import { AiService } from '../../services/aiService';
import { Opportunity, OpportunityType, RequiredSkill } from '../../types/opportunity';

interface OpportunityArchitectModalProps {
 isOpen: boolean;
 onClose: () => void;
 onSave: (
 oppData: Omit<Opportunity, 'id' | 'createdAt' | 'updatedAt' | 'appliedCount'>
 ) => void;
 industryName?: string;
 industryId?: string;
}

export const OpportunityArchitectModal: React.FC<OpportunityArchitectModalProps> = ({
 isOpen,
 onClose,
 onSave,
 industryName = '',
 industryId = '',
}) => {
 const [company, setCompany] = useState(industryName);
 const [title, setTitle] = useState('');
 const [type, setType] = useState<OpportunityType>('INTERNSHIP');
 const [workplaceType, setWorkplaceType] = useState<'HYBRID' | 'REMOTE' | 'ON_SITE'>('HYBRID');
 const [location, setLocation] = useState('Bangalore, India');
 const [duration, setDuration] = useState('6 Months');
 const [stipend, setStipend] = useState('₹30,000 / month');
 const [openingsCount, setOpeningsCount] = useState(2);
 const [deadline, setDeadline] = useState('');
 const [description, setDescription] = useState('');
 const [minDegree, setMinDegree] = useState('B.Tech');
 const [branches, setBranches] = useState('Computer Science, Information Technology');
 const [minGraduationYear, setMinGraduationYear] = useState(2026);
 const [requiredSkills, setRequiredSkills] = useState<RequiredSkill[]>([
 { name: 'Java', score: 80, mandatory: true },
 { name: 'SQL', score: 75, mandatory: true },
 { name: 'Spring Boot', score: 70, mandatory: false },
 ]);

 const [saving, setSaving] = useState(false);
 const [saveError, setSaveError] = useState('');
 const [isAiGenerating, setIsAiGenerating] = useState(false);
 const [aiNotice, setAiNotice] = useState<string | null>(null);

 if (!isOpen) return null;

 const handleAddSkill = () => {
 setRequiredSkills([...requiredSkills, { name: '', score: 70, mandatory: false }]);
 };

 const handleRemoveSkill = (index: number) => {
 setRequiredSkills(requiredSkills.filter((_, i) => i !== index));
 };

 const handleSkillChange = (
 index: number,
 field: keyof RequiredSkill,
 value: any
 ) => {
 const copy = [...requiredSkills];
 copy[index] = { ...copy[index], [field]: value };
 setRequiredSkills(copy);
 };

 const handleAiDraft = async () => {
 if (!title) {
 setAiNotice('Please enter a role title first before generating a draft.');
 return;
 }
 setIsAiGenerating(true);
 setAiNotice(null);
 try {
 const result = await AiService.generateJobDescription(
 title,
 type,
 'Cloud Infrastructure & Software Engineering',
 'Student / Pre-final Graduate'
 );
 if (result.description) setDescription(result.description);
 if (result.suggestedSkills && result.suggestedSkills.length > 0) {
 setRequiredSkills(result.suggestedSkills);
 }
 setAiNotice('Draft generated. Review and adjust requirements below.');
 } catch {
 setAiNotice('Could not reach draft helper; starter template applied.');
 } finally {
 setIsAiGenerating(false);
 }
 };

 const handleSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 if (!title.trim()) {
 setAiNotice('Please provide an opportunity title.');
 return;
 }

 const validSkills = requiredSkills.filter((s) => s.name.trim() !== '');
 if (validSkills.length === 0) {
 setAiNotice('Please specify at least one required skill.');
 return;
 }

 if (saving) return;
 setSaving(true);
 setSaveError('');
 try {
 await onSave({
 industryId,
 companyName: company.trim(),
 title: title.trim(),
 description: description.trim() || `Exciting opportunity for ${title} at ${company.trim()}.`,
 type,
 location,
 workplaceType,
 duration,
 stipend,
 openingsCount: Number(openingsCount) || 1,
 deadline,
 status: 'PUBLISHED',
 requiredSkills: validSkills.map((s) => ({
 ...s,
 name: s.name.trim(),
 score: Number(s.score) || 60,
 })),
 eligibility: {
 minDegree,
 branches: branches.split(',').map((b) => b.trim()).filter(Boolean),
 minGraduationYear: Number(minGraduationYear) || 2026,
 minExperienceYears: 0,
 },
 });

 onClose();
 } catch (error) {
 setSaveError(error instanceof Error ? error.message : 'Could not publish. Please retry.');
 } finally {
 setSaving(false);
 }
 };

 return (
 <div className="fixed inset-0 z-50 bg-[#0F2347]/45 flex items-center justify-center p-4">
 <div
role="dialog"
aria-modal="true"
aria-label="Create Job or Internship Posting"
className="bg-white rounded-lg max-w-2xl w-full p-6 shadow-md border border-[#DBE8F7] max-h-[92vh] overflow-y-auto space-y-5"
>
 <div className="flex items-start justify-between pb-3 border-b border-[#DBE8F7]">
 <div>
 <div className="flex items-center space-x-2">
 <span className="text-[11px] uppercase font-semibold text-[#1457D9] tracking-wider">
 New Posting
 </span>
 </div>
 <h2 className="text-lg font-bold text-[#15243D]">
 Create Job or Internship Posting
 </h2>
 <p className="text-xs text-[#52627A]">
 Define required skills and target proficiency to enable candidate matching.
 </p>
 </div>
 <button
 onClick={onClose}
 className="p-1.5 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 cursor-pointer" aria-label="Close opportunity modal"
 >
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSubmit} className="space-y-4 text-xs">
 <label className="font-semibold text-[#15243D] block">Company name
 <input className="mt-1 block w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#20BDF3] text-[#15243D]" value={company} onChange={e => setCompany(e.target.value)} required pattern=".*\S.*" />
 </label>
 {/* Row 1: Title & Type */}
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
 <div className="sm:col-span-2">
 <label htmlFor="opp-architect-title" className="font-semibold text-[#15243D] block mb-1">
 Opportunity Title *
 </label>
 <input
 id="opp-architect-title"
 type="text"
 placeholder="e.g. Distributed Systems & Cloud Intern"
 value={title}
 onChange={(e) => setTitle(e.target.value)}
 required
 className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#20BDF3] text-[#15243D]"
 />
 </div>
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Role Type
 </label>
 <select
 value={type}
 onChange={(e) => setType(e.target.value as OpportunityType)} aria-label="Role Type"
 className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#20BDF3] text-[#15243D] font-medium"
 >
 <option value="INTERNSHIP">Internship</option>
 <option value="JOB">Full-Time Job</option>
 </select>
 </div>
 </div>

 {/* AI Helper Bar */}
 <div className="p-3 bg-[#EFF6FF] border border-[#DBE8F7] rounded-lg flex items-center justify-between">
 <div className="flex items-center space-x-2 text-[#15243D]">
 <FileText className="w-4 h-4 text-[#1457D9]" />
 <span className="font-semibold text-xs">
 Draft Description &amp; Suggested Skill Requirements
 </span>
 </div>
 <button
 type="button"
 onClick={handleAiDraft}
 disabled={isAiGenerating}
 className="px-3 py-1.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold text-xs disabled:opacity-50 transition-colors flex items-center space-x-1 cursor-pointer"
 >
 {isAiGenerating ? <span>Drafting...</span> : <span>Generate Draft</span>}
 </button>
 </div>

 {aiNotice && (
 <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-medium border border-emerald-200">
 {aiNotice}
 </div>
 )}

 {/* Description */}
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Role Description & Key Responsibilities
 </label>
 <textarea
 rows={3}
 placeholder="Outline primary technical deliverables, team culture, and mentorship..."
 value={description}
 onChange={(e) => setDescription(e.target.value)} aria-label="Role Description and Key Responsibilities"
 className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#20BDF3] text-[#15243D]"
 />
 </div>

 <label className="font-semibold text-[#15243D] block">Application deadline
 <input className="mt-1 block px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#20BDF3] text-[#15243D]" type="date" value={deadline} required
 min={new Date().toISOString().slice(0, 10)} onChange={e => setDeadline(e.target.value)} />
 </label>
 {saveError && <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">{saveError}</p>}
 {/* Location & Compensation */}
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Workplace
 </label>
 <select
 value={workplaceType}
 onChange={(e) => setWorkplaceType(e.target.value as any)} aria-label="Workplace"
 className="w-full px-2.5 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D] font-medium"
 >
 <option value="HYBRID">Hybrid</option>
 <option value="REMOTE">Remote</option>
 <option value="ON_SITE">On-Site</option>
 </select>
 </div>
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Location
 </label>
 <input
 type="text"
 value={location}
 onChange={(e) => setLocation(e.target.value)} aria-label="Location"
 className="w-full px-2.5 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
 />
 </div>
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Duration
 </label>
 <input
 type="text"
 value={duration}
 onChange={(e) => setDuration(e.target.value)} aria-label="Duration"
 className="w-full px-2.5 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
 />
 </div>
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Stipend / CTC
 </label>
 <input
 type="text"
 value={stipend}
 onChange={(e) => setStipend(e.target.value)} aria-label="Stipend or CTC"
 className="w-full px-2.5 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
 />
 </div>
 </div>

 {/* Required Skills Matrix (Critical for Deterministic Matching) */}
 <div className="space-y-2 pt-2 border-t border-[#DBE8F7]">
 <div className="flex items-center justify-between">
 <div>
 <span className="font-bold text-[#15243D] text-xs">
 Required Competencies & Target Benchmarks (0 - 100)
 </span>
 <p className="text-[11px] text-[#52627A]">
 Used directly by the deterministic 50% skill score calculator
 </p>
 </div>
 <button
 type="button"
 onClick={handleAddSkill}
 className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[#15243D] font-semibold text-xs"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>Add Skill</span>
 </button>
 </div>

 <div className="space-y-2">
 {requiredSkills.map((skill, index) => (
 <div
 key={index}
 className="flex items-center gap-2 p-2 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7]"
 >
 <input
 type="text"
 placeholder="Skill Name (e.g. Java, Docker)" aria-label={`Skill Name ${index + 1}`}
 value={skill.name}
 onChange={(e) =>
 handleSkillChange(index, 'name', e.target.value)
 }
 className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-[#15243D] font-medium"
 />
 <div className="flex items-center space-x-1">
 <span className="text-[11px] text-[#52627A] font-medium">
 Min Req:
 </span>
 <input
 type="number"
 min={10}
 max={100}
 value={skill.score}
 onChange={(e) =>
 handleSkillChange(index, 'score', Number(e.target.value))
 }
 aria-label={`Minimum score for ${skill.name || `skill ${index + 1}`}`}
 className="w-16 px-2 py-1.5 bg-white border border-slate-300 rounded text-center text-[#15243D] font-bold"
 />
 </div>
 <label className="flex items-center space-x-1 text-[11px] text-[#15243D] cursor-pointer">
 <input
 type="checkbox"
 checked={!!skill.mandatory}
 onChange={(e) =>
 handleSkillChange(index, 'mandatory', e.target.checked)
 }
 className="w-3.5 h-3.5 text-[#1457D9] rounded"
 />
 <span>Mandatory</span>
 </label>
 <button
 type="button"
 onClick={() => handleRemoveSkill(index)}
 className="p-1.5 text-[#52627A] hover:text-rose-600 rounded cursor-pointer" aria-label={`Remove skill ${skill.name || index + 1}`}
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 ))}
 </div>
 </div>

 {/* Eligibility Criteria */}
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#DBE8F7]">
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Minimum Degree
 </label>
 <input
 type="text"
 value={minDegree}
 onChange={(e) => setMinDegree(e.target.value)} aria-label="Minimum Degree"
 className="w-full px-2.5 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
 />
 </div>
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Allowed Branches (comma-separated)
 </label>
 <input
 type="text"
 value={branches}
 onChange={(e) => setBranches(e.target.value)} aria-label="Allowed Branches"
 className="w-full px-2.5 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
 />
 </div>
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Graduation Batch
 </label>
 <input
 type="number"
 value={minGraduationYear}
 onChange={(e) => setMinGraduationYear(Number(e.target.value))} aria-label="Graduation Batch"
 className="w-full px-2.5 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
 />
 </div>
 </div>

 {/* Submit / Cancel Footer */}
 <div className="pt-4 border-t border-[#DBE8F7] flex items-center justify-between">
 <span className="text-[11px] text-[#52627A]">
 Posting is immediately published to candidate matching pipelines.
 </span>
 <div className="flex gap-2">
 <button
 type="button"
 onClick={onClose}
 className="px-4 py-2 rounded-lg border border-slate-300 text-[#15243D] font-semibold hover:bg-[#F8FBFE]"
 >
 Cancel
 </button>
 <button
 id="opp-architect-submit-btn"
 type="submit" disabled={saving}
 className="px-5 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold transition-colors cursor-pointer"
 >
 Publish Opportunity
 </button>
 </div>
 </div>
 </form>
 </div>
 </div>
 );
};

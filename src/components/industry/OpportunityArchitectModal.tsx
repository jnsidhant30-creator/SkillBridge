import React, { useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Plus,
  Sparkles,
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
  industryName = 'CloudScale Systems',
  industryId = 'ind-cloudscale',
}) => {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<OpportunityType>('INTERNSHIP');
  const [workplaceType, setWorkplaceType] = useState<'HYBRID' | 'REMOTE' | 'ON_SITE'>('HYBRID');
  const [location, setLocation] = useState('Bangalore, India');
  const [duration, setDuration] = useState('6 Months');
  const [stipend, setStipend] = useState('₹30,000 / month');
  const [openingsCount, setOpeningsCount] = useState(2);
  const [deadline, setDeadline] = useState('2026-07-31');
  const [description, setDescription] = useState('');
  const [minDegree, setMinDegree] = useState('B.Tech');
  const [branches, setBranches] = useState('Computer Science, Information Technology');
  const [minGraduationYear, setMinGraduationYear] = useState(2026);
  const [requiredSkills, setRequiredSkills] = useState<RequiredSkill[]>([
    { name: 'Java', score: 80, mandatory: true },
    { name: 'SQL', score: 75, mandatory: true },
    { name: 'Spring Boot', score: 70, mandatory: false },
  ]);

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
      alert('Please enter a role title first (e.g., Cloud & DevOps Intern).');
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
      setAiNotice('AI draft generated! Review and fine-tune requirements below.');
    } catch {
      setAiNotice('Failed to reach AI service, fallback template applied.');
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('Please provide a title');
      return;
    }

    const validSkills = requiredSkills.filter((s) => s.name.trim() !== '');
    if (validSkills.length === 0) {
      alert('Please specify at least one required skill benchmark.');
      return;
    }

    onSave({
      industryId,
      companyName: industryName,
      title: title.trim(),
      description: description.trim() || `Exciting opportunity for ${title} at ${industryName}.`,
      type,
      location,
      workplaceType,
      duration,
      stipend,
      openingsCount: Number(openingsCount) || 1,
      deadline,
      status: 'OPEN',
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
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] uppercase font-bold text-indigo-600 tracking-wider">
                Opportunity Architect
              </span>
              <span className="px-2 py-0.2 rounded bg-indigo-100 text-indigo-800 text-[10px] font-semibold">
                Step 3
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Create Industry Job or Internship Posting
            </h2>
            <p className="text-xs text-slate-500">
              Define required skills and thresholds to trigger automated deterministic candidate matching.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Row 1: Title & Type */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">
                Opportunity Title *
              </label>
              <input
                id="opp-architect-title"
                type="text"
                placeholder="e.g. Distributed Systems & Cloud Intern"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-slate-900"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Role Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as OpportunityType)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-slate-900 font-medium"
              >
                <option value="INTERNSHIP">Internship</option>
                <option value="JOB">Full-Time Job</option>
              </select>
            </div>
          </div>

          {/* AI Helper Bar */}
          <div className="p-3 bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100 rounded-xl flex items-center justify-between">
            <div className="flex items-center space-x-2 text-indigo-900">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span className="font-semibold text-xs">
                Draft Description & Suggested Skill Benchmarks with Gemini AI
              </span>
            </div>
            <button
              type="button"
              onClick={handleAiDraft}
              disabled={isAiGenerating}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs disabled:opacity-50 transition flex items-center space-x-1"
            >
              {isAiGenerating ? <span>Drafting...</span> : <span>AI Assist</span>}
            </button>
          </div>

          {aiNotice && (
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-medium border border-emerald-200">
              {aiNotice}
            </div>
          )}

          {/* Description */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              Role Description & Key Responsibilities
            </label>
            <textarea
              rows={3}
              placeholder="Outline primary technical deliverables, team culture, and mentorship..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-slate-900"
            />
          </div>

          {/* Location & Compensation */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Workplace
              </label>
              <select
                value={workplaceType}
                onChange={(e) => setWorkplaceType(e.target.value as any)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium"
              >
                <option value="HYBRID">Hybrid</option>
                <option value="REMOTE">Remote</option>
                <option value="ON_SITE">On-Site</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Duration
              </label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Stipend / CTC
              </label>
              <input
                type="text"
                value={stipend}
                onChange={(e) => setStipend(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
          </div>

          {/* Required Skills Matrix (Critical for Deterministic Matching) */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 text-xs">
                  Required Competencies & Target Benchmarks (0 - 100)
                </span>
                <p className="text-[11px] text-slate-500">
                  Used directly by the deterministic 50% skill score calculator
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddSkill}
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Skill</span>
              </button>
            </div>

            <div className="space-y-2">
              {requiredSkills.map((skill, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <input
                    type="text"
                    placeholder="Skill Name (e.g. Java, Docker)"
                    value={skill.name}
                    onChange={(e) =>
                      handleSkillChange(index, 'name', e.target.value)
                    }
                    className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-slate-900 font-medium"
                  />
                  <div className="flex items-center space-x-1">
                    <span className="text-[11px] text-slate-500 font-medium">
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
                      className="w-16 px-2 py-1.5 bg-white border border-slate-300 rounded text-center text-slate-900 font-bold"
                    />
                  </div>
                  <label className="flex items-center space-x-1 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!skill.mandatory}
                      onChange={(e) =>
                        handleSkillChange(index, 'mandatory', e.target.checked)
                      }
                      className="w-3.5 h-3.5 text-indigo-600 rounded"
                    />
                    <span>Mandatory</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(index)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Eligibility Criteria */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Minimum Degree
              </label>
              <input
                type="text"
                value={minDegree}
                onChange={(e) => setMinDegree(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Allowed Branches (comma-separated)
              </label>
              <input
                type="text"
                value={branches}
                onChange={(e) => setBranches(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Graduation Batch
              </label>
              <input
                type="number"
                value={minGraduationYear}
                onChange={(e) => setMinGraduationYear(Number(e.target.value))}
                className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
          </div>

          {/* Submit / Cancel Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Posting is immediately published to candidate matching pipelines.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                id="opp-architect-submit-btn"
                type="submit"
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md transition"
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

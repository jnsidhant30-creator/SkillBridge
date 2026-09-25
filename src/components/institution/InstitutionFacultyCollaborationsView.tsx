import React, { useState } from 'react';
import { FacultyCollaboration, CollaborationType, CollaborationStatus } from '../../types/mentorship';
import { FacultyCollaborationService } from '../../services/facultyCollaborationService';
import { SkillBridgeStorage } from '../../services/storageService';
import {
  GraduationCap,
  Plus,
  Building,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Tag,
  Clock,
  Briefcase,
  Layers,
} from 'lucide-react';

export const InstitutionFacultyCollaborationsView: React.FC = () => {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [collaborationType, setCollaborationType] = useState<CollaborationType>('SKILL_DEVELOPMENT');
  const [industryId, setIndustryId] = useState('');
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [status, setStatus] = useState<CollaborationStatus>('ACTIVE');

  const institution = SkillBridgeStorage.getInstitutionProfile();
  const industryProfiles = SkillBridgeStorage.getIndustryProfiles();
  const collaborations = FacultyCollaborationService.getCollaborations({
    authUid: institution.userId,
    role: 'INSTITUTION',
    institutionId: institution.userId,
  });

  const handleAddSkill = () => {
    if (skillInput.trim() && !skills.includes(skillInput.trim())) {
      setSkills([...skills, skillInput.trim()]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleCreateCollaboration = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    if (!title.trim()) {
      setActionError('Collaboration title is required.');
      return;
    }

    try {
      await FacultyCollaborationService.createCollaboration(
        {
          title: title.trim(),
          description: description.trim() || undefined,
          collaborationType,
          industryId: industryId.trim() || undefined,
          skills,
          status,
        },
        {
          authUid: institution.userId,
          role: 'INSTITUTION',
          institutionId: institution.userId,
        }
      );

      setActionSuccess('Faculty collaboration created successfully!');
      setIsCreateModalOpen(false);
      // Reset form
      setTitle('');
      setDescription('');
      setCollaborationType('SKILL_DEVELOPMENT');
      setIndustryId('');
      setSkills([]);
      setStatus('ACTIVE');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to create faculty collaboration.');
    }
  };

  const handleStatusChange = async (collabId: string, nextStatus: CollaborationStatus) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await FacultyCollaborationService.updateCollaboration(
        collabId,
        { status: nextStatus },
        {
          authUid: institution.userId,
          role: 'INSTITUTION',
          institutionId: institution.userId,
        }
      );
      setActionSuccess(`Collaboration updated to ${nextStatus}.`);
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update collaboration.');
    }
  };

  const filteredCollaborations = collaborations.filter((c) => {
    const matchesType = filterType === 'ALL' || c.collaborationType === filterType;
    const matchesStatus = filterStatus === 'ALL' || c.status === filterStatus;
    return matchesType && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <GraduationCap className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900">Faculty & Industry Collaboration Hub</h1>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Coordinate joint curriculum reviews, co-delivered workshops, industrial capstone projects, and applied research with vetted industry partners.
          </p>
        </div>

        <button
          id="btn-create-faculty-collab"
          onClick={() => {
            setIsCreateModalOpen(true);
            setActionError(null);
            setActionSuccess(null);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Collaboration</span>
        </button>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Filter Row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <select
          id="filter-collab-type"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="ALL">All Collaboration Types</option>
          <option value="SKILL_DEVELOPMENT">Skill Development</option>
          <option value="CURRICULUM">Curriculum Co-Design</option>
          <option value="INDUSTRY_PROJECT">Industry Project / Capstone</option>
          <option value="WORKSHOP">Faculty & Student Workshop</option>
          <option value="RESEARCH">Applied Research</option>
          <option value="OTHER">Other Initiatives</option>
        </select>

        <select
          id="filter-collab-status"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="COMPLETED">Completed</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {/* Collaborations List */}
      {filteredCollaborations.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Layers className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No faculty collaborations found</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Establish partnerships with industry organizations to bridge academic curriculum and production technology trends.
          </p>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Collaboration</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredCollaborations.map((collab) => {
            const industry = industryProfiles.find((ind) => ind.userId === collab.industryId);

            return (
              <div
                key={collab.id}
                id={`faculty-collab-card-${collab.id}`}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {collab.collaborationType.replace('_', ' ')}
                    </span>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        collab.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : collab.status === 'COMPLETED'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {collab.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-base text-slate-900 leading-snug">{collab.title}</h3>
                    {collab.description && (
                      <p className="text-xs text-slate-600 mt-1.5 line-clamp-3 leading-relaxed">
                        {collab.description}
                      </p>
                    )}
                  </div>

                  {/* Industry Partner association */}
                  {collab.industryId && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2.5">
                      <Building className="w-4 h-4 text-slate-500" />
                      <div className="text-xs">
                        <span className="font-semibold text-slate-800">
                          {industry?.companyName || collab.industryId}
                        </span>
                        {industry?.industry && (
                          <span className="text-slate-500 ml-1.5">· {industry.industry}</span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Skills Involved */}
                  {collab.skills && collab.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {collab.skills.map((sk) => (
                        <span
                          key={sk}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] bg-slate-100 text-slate-700 font-medium"
                        >
                          <Tag className="w-3 h-3 text-slate-400" />
                          <span>{sk}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 text-[11px] flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(collab.createdAt).toLocaleDateString()}
                  </span>

                  <div className="flex items-center gap-2">
                    {collab.status === 'ACTIVE' && (
                      <button
                        onClick={() => handleStatusChange(collab.id, 'COMPLETED')}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
                      >
                        Mark Completed
                      </button>
                    )}
                    {collab.status === 'DRAFT' && (
                      <button
                        onClick={() => handleStatusChange(collab.id, 'ACTIVE')}
                        className="text-xs text-emerald-600 hover:text-emerald-800 font-semibold"
                      >
                        Activate
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Collaboration Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Create Faculty Collaboration</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Institution: {institution.name}
                </p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCollaboration} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initiative Title *
                </label>
                <input
                  id="collab-title-input"
                  type="text"
                  required
                  placeholder="e.g., Cloud Native & Microservices Curriculum Alignment"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Collaboration Type
                  </label>
                  <select
                    id="collab-type-select"
                    value={collaborationType}
                    onChange={(e) => setCollaborationType(e.target.value as CollaborationType)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="SKILL_DEVELOPMENT">Skill Development</option>
                    <option value="CURRICULUM">Curriculum Review</option>
                    <option value="INDUSTRY_PROJECT">Capstone / Project</option>
                    <option value="WORKSHOP">Faculty Workshop</option>
                    <option value="RESEARCH">Applied Research</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Industry Partner
                  </label>
                  <select
                    id="collab-partner-select"
                    value={industryId}
                    onChange={(e) => setIndustryId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">No Industry Partner Associated</option>
                    {industryProfiles.map((ind) => (
                      <option key={ind.userId} value={ind.userId}>
                        {ind.companyName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description & Academic Objectives
                </label>
                <textarea
                  id="collab-description-input"
                  rows={3}
                  placeholder="Outline the collaboration goals, industry faculty involvement, and expected student outcomes..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Skills / Domains
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    id="collab-skill-input"
                    type="text"
                    placeholder="e.g., Kubernetes, Kafka"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSkill();
                      }
                    }}
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={handleAddSkill}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                  >
                    Add
                  </button>
                </div>
                {skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {skills.map((sk) => (
                      <span
                        key={sk}
                        className="px-2 py-0.5 rounded text-xs bg-indigo-50 text-indigo-700 font-medium flex items-center gap-1"
                      >
                        {sk}
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(sk)}
                          className="hover:text-rose-600 font-bold"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  id="btn-submit-faculty-collab"
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Initiative</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

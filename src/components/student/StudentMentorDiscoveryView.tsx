import React, { useState } from 'react';
import { IndustryProfile, Student } from '../../types/user';
import { MentorshipService } from '../../services/mentorshipService';
import { Search, Compass, CheckCircle2, Building, Sparkles, Send, Clock, AlertCircle } from 'lucide-react';

interface StudentMentorDiscoveryViewProps {
  student: Student;
  onNavigateToMentorships: () => void;
}

export const StudentMentorDiscoveryView: React.FC<StudentMentorDiscoveryViewProps> = ({
  student,
  onNavigateToMentorships,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState<string>('ALL');
  const [requestModalMentor, setRequestModalMentor] = useState<IndustryProfile | null>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [selectedSharedSkills, setSelectedSharedSkills] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const mentors = MentorshipService.getEligibleMentors();

  // Collect distinct skills across mentors for filtering
  const allMentorSkills = Array.from(
    new Set(mentors.flatMap((m) => m.mentorSkills || []))
  );

  const filteredMentors = mentors.filter((m) => {
    const matchesSearch =
      m.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.industry.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.mentorBio && m.mentorBio.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (m.mentorSkills && m.mentorSkills.some((s) => s.toLowerCase().includes(searchTerm.toLowerCase())));

    const matchesSkill =
      selectedSkillFilter === 'ALL' ||
      (m.mentorSkills && m.mentorSkills.includes(selectedSkillFilter));

    return matchesSearch && matchesSkill;
  });

  const handleOpenRequestModal = (mentor: IndustryProfile) => {
    setRequestModalMentor(mentor);
    setRequestMessage('');
    // Pre-select overlapping skills from student's profile and mentor's skills
    const mentorSkillsSet = new Set((mentor.mentorSkills || []).map((s) => s.toLowerCase()));
    const matchingStudentSkills = (student.skills || [])
      .filter((s) => mentorSkillsSet.has(s.name.toLowerCase()))
      .map((s) => s.name);

    setSelectedSharedSkills(matchingStudentSkills);
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const toggleSharedSkill = (skillName: string) => {
    setSelectedSharedSkills((prev) =>
      prev.includes(skillName) ? prev.filter((s) => s !== skillName) : [...prev, skillName]
    );
  };

  const handleSendRequest = async () => {
    if (!requestModalMentor) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await MentorshipService.createMentorshipRequest({
        industryId: requestModalMentor.userId,
        message: requestMessage.trim() || undefined,
        sharedSkills: selectedSharedSkills.length > 0 ? selectedSharedSkills : undefined,
      });

      setSubmitSuccess(`Mentorship request successfully submitted to ${requestModalMentor.companyName}!`);
      setTimeout(() => {
        setRequestModalMentor(null);
        setIsSubmitting(false);
      }, 1200);
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to submit mentorship request.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Navigation */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Compass className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-900">Industry Mentor Discovery</h1>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Connect with verified enterprise leaders and technical architects for tailored career guidance, architecture discussions, and industry mentorship.
          </p>
        </div>

        <button
          id="btn-view-my-mentorships"
          onClick={onNavigateToMentorships}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition whitespace-nowrap self-start md:self-auto"
        >
          <Clock className="w-4 h-4 text-slate-400" />
          <span>My Mentorship Requests</span>
        </button>
      </div>

      {/* Search and Skill Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="mentor-search-input"
            type="text"
            placeholder="Search by company, mentor expertise, or technology domain..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
          />
        </div>

        <select
          id="mentor-skill-filter"
          value={selectedSkillFilter}
          onChange={(e) => setSelectedSkillFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
        >
          <option value="ALL">All Mentorship Domains</option>
          {allMentorSkills.map((sk) => (
            <option key={sk} value={sk}>
              {sk}
            </option>
          ))}
        </select>
      </div>

      {/* Mentors Directory Grid */}
      {filteredMentors.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Compass className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No mentors match your filter</h3>
          <p className="text-xs text-slate-500 mt-1">Try clearing your search query or selecting All Mentorship Domains.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMentors.map((mentor) => {
            const activeReq = MentorshipService.getActiveRequestBetween(student.uid, mentor.userId);

            return (
              <div
                key={mentor.userId}
                id={`mentor-card-${mentor.userId}`}
                className="bg-white rounded-xl border border-slate-200/90 hover:border-slate-300 p-5 shadow-sm hover:shadow transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {mentor.logoUrl ? (
                        <img
                          src={mentor.logoUrl}
                          alt={mentor.companyName}
                          className="w-11 h-11 rounded-lg object-cover border border-slate-100"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
                          {mentor.companyName.charAt(0)}
                        </div>
                      )}
                      <div>
                        <h3 className="font-semibold text-slate-900 text-sm">{mentor.companyName}</h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building className="w-3 h-3 text-slate-400" />
                          <span>{mentor.industry}</span>
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Verified Mentor</span>
                    </span>
                  </div>

                  {mentor.mentorBio && (
                    <p className="text-xs text-slate-600 mt-3 line-clamp-3 leading-relaxed">
                      {mentor.mentorBio}
                    </p>
                  )}

                  {/* Skills / Expertise */}
                  {mentor.mentorSkills && mentor.mentorSkills.length > 0 && (
                    <div className="mt-4">
                      <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                        Mentorship Expertise
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {mentor.mentorSkills.map((sk) => (
                          <span
                            key={sk}
                            className="px-2 py-0.5 rounded-md text-[11px] bg-slate-100 text-slate-700 font-medium"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Mentorship Focus Areas */}
                  {mentor.mentorInterests && mentor.mentorInterests.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                        Focus Areas
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {mentor.mentorInterests.map((interest) => (
                          <span
                            key={interest}
                            className="px-2 py-0.5 rounded-md text-[11px] bg-indigo-50/70 text-indigo-700 font-medium"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Action */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    Location: {mentor.location}
                  </span>

                  {activeReq ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Request {activeReq.status === 'ACCEPTED' ? 'Active' : 'Pending'}</span>
                    </div>
                  ) : (
                    <button
                      id={`btn-request-mentor-${mentor.userId}`}
                      onClick={() => handleOpenRequestModal(mentor)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition"
                    >
                      <Send className="w-3 h-3" />
                      <span>Send Request</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mentorship Request Modal */}
      {requestModalMentor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Request Mentorship from {requestModalMentor.companyName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Propose a mentorship relationship with contextual skills and an introductory note.
                </p>
              </div>
              <button
                onClick={() => setRequestModalMentor(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            {submitError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            {submitSuccess && (
              <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submitSuccess}</span>
              </div>
            )}

            <div className="mt-4 space-y-4">
              {/* Optional Shared Skills from Student's Actual Profile */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Shared Skills Context (Optional)
                </label>
                <p className="text-[11px] text-slate-500 mb-2">
                  Select relevant skills from your profile to highlight for this mentor's review:
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-1 border border-slate-100 rounded-lg">
                  {(student.skills || []).map((sk) => {
                    const isSelected = selectedSharedSkills.includes(sk.name);
                    return (
                      <button
                        key={sk.name}
                        type="button"
                        onClick={() => toggleSharedSkill(sk.name)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {sk.name} ({sk.score}%)
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Request Message */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Introductory Message (Optional)
                </label>
                <textarea
                  id="mentorship-request-message-input"
                  rows={3}
                  value={requestMessage}
                  onChange={(e) => setRequestMessage(e.target.value)}
                  placeholder="Introduce yourself, your technical interests, and what you hope to learn or work on during mentorship..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-[11px] text-amber-800">
                <p className="font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Privacy & Scope Assurance
                </p>
                <p className="mt-0.5">
                  Only your name, validated skill summaries, and introductory note will be shared with the mentor. Private assessment answers and resumes remain strictly confidential.
                </p>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRequestModalMentor(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                id="btn-confirm-send-mentorship"
                type="button"
                disabled={isSubmitting || Boolean(submitSuccess)}
                onClick={handleSendRequest}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition"
              >
                {isSubmitting ? (
                  <span>Sending...</span>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Confirm & Send Request</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import {
 Shield,
 ShieldCheck,
 Globe,
 Lock,
 Copy,
 Check,
 ExternalLink,
 Plus,
 Trash2,
 Edit2,
 BookOpen,
 Award,
 FileText,
 AlertCircle,
 Eye,
 RefreshCw,
 Code2,
 CheckCircle2,
} from 'lucide-react';
import { Student } from '../../types/user';
import { PublicPassport, StudentPassportSettings, PassportSkill } from '../../types/passport';
import { Project } from '../../types/project';
import { PassportService } from '../../services/passportService';

interface StudentPassportManagerProps {
 student: Student;
 onNavigateToPublic?: (studentId: string) => void;
}

export const StudentPassportManager: React.FC<StudentPassportManagerProps> = ({
 student,
 onNavigateToPublic,
}) => {
 const [loading, setLoading] = useState(true);
 const [saving, setSaving] = useState(false);
 const [copied, setCopied] = useState(false);
 const [activeTab, setActiveTab] = useState<'overview' | 'skills' | 'certs' | 'projects' | 'evidence'>('overview');

 // Passport state
 const [settings, setSettings] = useState<StudentPassportSettings>({
 isPublic: true,
 showProjects: true,
 showAssessments: true,
 showLearning: true,
 updatedAt: new Date().toISOString(),
 });
 const [publicPassport, setPublicPassport] = useState<PublicPassport | null>(null);
 const [projects, setProjects] = useState<Project[]>([]);

 // Project modal / form state
 const [showProjectModal, setShowProjectModal] = useState(false);
 const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
 const [projectForm, setProjectForm] = useState({
 title: '',
 description: '',
 technologies: '',
 githubUrl: '',
 liveUrl: '',
 });

 const shareableUrl = `${window.location.origin}/passport/${student.uid}`;

 const loadData = async () => {
 if (!student.uid) {
 setLoading(false);
 return;
 }
 setLoading(true);
 try {
 const data = await PassportService.getMyPassport(student.uid);
 setSettings(data.settings);
 setPublicPassport(data.publicPassport);
 setProjects(data.projects);
 } catch (err) {
 console.error('Failed to load passport data:', err);
 } finally {
 setLoading(false);
 }
 };

 useEffect(() => {
 loadData();
 }, [student.uid, student.updatedAt]);

 const handleToggleVisibility = async () => {
 setSaving(true);
 try {
 const newVisibility = !settings.isPublic;
 await PassportService.updatePassportVisibility(student.uid, newVisibility);
 setSettings((prev) => ({ ...prev, isPublic: newVisibility }));
 if (publicPassport) {
 setPublicPassport({ ...publicPassport, isPublic: newVisibility });
 }
 } catch (err) {
 console.error('Failed to update visibility:', err);
 } finally {
 setSaving(false);
 }
 };

 const handleToggleSection = async (section: 'showProjects' | 'showAssessments' | 'showLearning') => {
 const updated = { ...settings, [section]: !settings[section] };
 setSettings(updated);
 try {
 await PassportService.updatePassportSettings(student.uid, updated);
 const data = await PassportService.getMyPassport(student.uid);
 setPublicPassport(data.publicPassport);
 } catch (err) {
 console.error('Failed to update section settings:', err);
 }
 };

 const handleCopyLink = () => {
 navigator.clipboard.writeText(shareableUrl);
 setCopied(true);
 setTimeout(() => setCopied(false), 2500);
 };

 const handleOpenAddProject = () => {
 setEditingProjectId(null);
 setProjectForm({
 title: '',
 description: '',
 technologies: '',
 githubUrl: '',
 liveUrl: '',
 });
 setShowProjectModal(true);
 };

 const handleOpenEditProject = (proj: Project) => {
 setEditingProjectId(proj.id);
 setProjectForm({
 title: proj.title,
 description: proj.description,
 technologies: (proj.technologies || []).join(', '),
 githubUrl: proj.githubUrl || '',
 liveUrl: proj.liveUrl || '',
 });
 setShowProjectModal(true);
 };

 const handleSaveProject = async (e: React.FormEvent) => {
 e.preventDefault();
 if (!projectForm.title.trim()) return;

 setSaving(true);
 try {
 const techArray = projectForm.technologies
 .split(',')
 .map((t) => t.trim())
 .filter(Boolean);

 if (editingProjectId) {
 await PassportService.updateProject(editingProjectId, student.uid, {
 title: projectForm.title,
 description: projectForm.description,
 technologies: techArray,
 githubUrl: projectForm.githubUrl || undefined,
 liveUrl: projectForm.liveUrl || undefined,
 });
 } else {
 await PassportService.createProject(student.uid, {
 studentId: student.uid,
 title: projectForm.title,
 description: projectForm.description,
 technologies: techArray,
 githubUrl: projectForm.githubUrl || undefined,
 liveUrl: projectForm.liveUrl || undefined,
 });
 }

 setShowProjectModal(false);
 await loadData();
 } catch (err) {
 console.error('Failed to save project:', err);
 } finally {
 setSaving(false);
 }
 };

 const handleDeleteProject = async (projectId: string) => {
 if (!confirm('Are you sure you want to delete this project from your passport?')) return;
 setSaving(true);
 try {
 await PassportService.deleteProject(projectId, student.uid);
 await loadData();
 } catch (err) {
 console.error('Failed to delete project:', err);
 } finally {
 setSaving(false);
 }
 };

 const handleRefreshPassport = async () => {
 setSaving(true);
 try {
 const p = await PassportService.publishPublicPassport(student.uid, settings.isPublic);
 setPublicPassport(p);
 } catch (err) {
 console.error('Failed to re-publish passport:', err);
 } finally {
 setSaving(false);
 }
 };

 if (loading) {
 return (
 <div className="flex items-center justify-center p-12 text-[#52627A]">
 <RefreshCw className="w-6 h-6 animate-spin mr-3 text-emerald-600" />
 <span>Loading verified Skill Passport...</span>
 </div>
 );
 }

 const verifiedSkillsCount = publicPassport?.skills.filter((s) => s.status === 'VERIFIED').length || 0;
 const assessedSkillsCount = publicPassport?.skills.filter((s) => s.status === 'ASSESSED').length || 0;
 const selfDeclaredSkillsCount = publicPassport?.skills.filter((s) => s.status === 'SELF_DECLARED').length || 0;

 return (
 <div id="student-passport-manager" className="space-y-4 w-full pb-6">
 {/* Header and Privacy Bar */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-sm">
 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
 <div>
 <div className="flex items-center gap-2 mb-1">
 <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
 <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-600" />
 Verified Digital Credential
 </span>
 <span className="text-xs text-[#52627A] font-mono">
 {publicPassport?.ledgerHash || 'LEDGER-VERIFIED'}
 </span>
 </div>
 <h1 className="text-2xl font-bold text-[#15243D]">Digital Skill Passport</h1>
 <p className="text-sm text-[#52627A] mt-1">
 A privacy-controlled, shareable showcase of your verified competencies, proctored evaluations, and projects.
 </p>
 </div>

 {/* Privacy Toggle and Actions */}
 <div className="flex flex-wrap items-center gap-3">
 <button
 id="passport-toggle-visibility-btn"
 onClick={handleToggleVisibility}
 disabled={saving}
 className={`inline-flex items-center px-4 py-2 rounded-lg font-medium text-sm transition-colors border ${
 settings.isPublic
 ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
 : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
 }`}
 >
 {settings.isPublic ? (
 <>
 <Globe className="w-4 h-4 mr-2 text-emerald-600" />
 <span>Public & Shareable</span>
 </>
 ) : (
 <>
 <Lock className="w-4 h-4 mr-2 text-amber-600" />
 <span>Private (Hidden)</span>
 </>
 )}
 </button>

 <button
 id="passport-view-public-btn"
 onClick={() => onNavigateToPublic?.(student.uid)}
 className="inline-flex items-center px-3.5 py-2 rounded-lg bg-[#1457D9] text-white hover:bg-[#1048B8] text-sm font-semibold transition-colors cursor-pointer"
 >
 <Eye className="w-4 h-4 mr-1.5" />
 View Public Page
 </button>

 <button
 id="passport-refresh-btn"
 onClick={handleRefreshPassport}
 disabled={saving}
 title="Re-sync with academic verification ledger"
 className="p-2 text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 rounded-lg border border-[#DBE8F7] transition-colors"
 >
 <RefreshCw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
 </button>
 </div>
 </div>

 {/* Shareable Link Box */}
 <div className="mt-5 pt-5 border-t border-[#DBE8F7] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#F8FBFE] p-3.5 rounded-lg">
 <div className="flex items-center gap-2 overflow-hidden">
 <span className="text-xs font-semibold text-[#52627A] shrink-0">
 Public Link:
 </span>
 <span className="text-sm font-mono text-[#15243D] truncate select-all">
 {shareableUrl}
 </span>
 </div>

 <div className="flex items-center gap-2 shrink-0">
 <button
 id="passport-copy-link-btn"
 onClick={handleCopyLink}
 className="inline-flex items-center px-3 py-1.5 rounded-md bg-white border border-[#DBE8F7] text-[#15243D] hover:bg-slate-100 text-xs font-medium shadow-2xs transition-colors"
 >
 {copied ? (
 <>
 <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
 <span className="text-emerald-700">Copied!</span>
 </>
 ) : (
 <>
 <Copy className="w-3.5 h-3.5 mr-1 text-[#52627A]" />
 <span>Copy Link</span>
 </>
 )}
 </button>
 <a
 id="passport-open-external-link"
 href={`/passport/${student.uid}`}
 target="_blank"
 rel="noreferrer"
 className="inline-flex items-center px-2.5 py-1.5 rounded-md bg-white border border-[#DBE8F7] text-[#15243D] hover:bg-slate-100 text-xs font-medium shadow-2xs transition-colors"
 >
 <ExternalLink className="w-3.5 h-3.5" />
 </a>
 </div>
 </div>

 {/* Privacy Invariant Notice */}
 <div className="mt-3 flex items-start gap-2 text-xs text-[#52627A]">
 <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
 <span>
 <strong>Privacy Guard:</strong> Your contact details (email, phone), registration number, grades/semester, and job application histories are strictly private and never exposed to recruiters or the public.
 </span>
 </div>
 </div>

 {/* Tabs */}
 <div className="flex border-b border-[#DBE8F7] bg-white px-4 rounded-t-xl">
 <button
 id="passport-tab-overview"
 onClick={() => setActiveTab('overview')}
 className={`py-3.5 px-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
 activeTab === 'overview'
 ? 'border-emerald-600 text-emerald-700'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <FileText className="w-4 h-4" />
 Overview
 </button>

 <button
 id="passport-tab-skills"
 onClick={() => setActiveTab('skills')}
 className={`py-3.5 px-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
 activeTab === 'skills'
 ? 'border-emerald-600 text-emerald-700'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <Code2 className="w-4 h-4" />
 Skills ({publicPassport?.skills.length || 0})
 </button>

 <button
 id="passport-tab-certs"
 onClick={() => setActiveTab('certs')}
 className={`py-3.5 px-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
 activeTab === 'certs'
 ? 'border-emerald-600 text-emerald-700'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <Award className="w-4 h-4" />
 Verified Certifications ({publicPassport?.verifiedCertifications.length || 0})
 </button>

 <button
 id="passport-tab-projects"
 onClick={() => setActiveTab('projects')}
 className={`py-3.5 px-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
 activeTab === 'projects'
 ? 'border-emerald-600 text-emerald-700'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <Code2 className="w-4 h-4" />
 Projects ({projects.length})
 </button>

 <button
 id="passport-tab-evidence"
 onClick={() => setActiveTab('evidence')}
 className={`py-3.5 px-4 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
 activeTab === 'evidence'
 ? 'border-emerald-600 text-emerald-700'
 : 'border-transparent text-[#52627A] hover:text-[#15243D]'
 }`}
 >
 <BookOpen className="w-4 h-4" />
 Evidence Records
 </button>
 </div>

 {/* Tab 1: Overview */}
 {activeTab === 'overview' && (
 <div className="space-y-6">
 {/* Quick Metrics */}
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7]">
 <span className="text-xs font-medium text-[#52627A]">Readiness Score</span>
 <div className="mt-1 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#15243D]">
 {publicPassport?.readinessScore || student.readinessScore || 0}%
 </span>
 <span className="text-xs text-emerald-600 font-medium">Algorithmic Match</span>
 </div>
 </div>

 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7]">
 <span className="text-xs font-medium text-[#52627A]">Verified Skills</span>
 <div className="mt-1 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-emerald-600">{verifiedSkillsCount}</span>
 <span className="text-xs text-[#52627A]">of {publicPassport?.skills.length || 0}</span>
 </div>
 </div>

 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7]">
 <span className="text-xs font-medium text-[#52627A]">Verified Certifications</span>
 <div className="mt-1 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-blue-600">
 {publicPassport?.verifiedCertifications.length || 0}
 </span>
 <span className="text-xs text-[#52627A]">Accredited</span>
 </div>
 </div>

 <div className="bg-white p-4 rounded-lg border border-[#DBE8F7]">
 <span className="text-xs font-medium text-[#52627A]">Canonical Projects</span>
 <div className="mt-1 flex items-baseline gap-2">
 <span className="text-2xl font-bold text-[#1457D9]">{projects.length}</span>
 <span className="text-xs text-[#52627A]">Portfolio</span>
 </div>
 </div>
 </div>

 {/* Privacy Section Controls */}
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7]">
 <h3 className="text-base font-semibold text-[#15243D] mb-4">Passport Section Visibility</h3>
 <p className="text-xs text-[#52627A] mb-4">
 Customize which sections appear on your public passport view.
 </p>

 <div className="space-y-3">
 <label className="flex items-center justify-between p-3 rounded-lg border border-[#DBE8F7] hover:bg-[#F8FBFE] cursor-pointer">
 <div>
 <span className="text-sm font-medium text-[#15243D]">Show Projects</span>
 <p className="text-xs text-[#52627A]">Display your verified portfolio projects and GitHub repositories</p>
 </div>
 <input
 id="passport-toggle-show-projects"
 type="checkbox"
 checked={settings.showProjects}
 onChange={() => handleToggleSection('showProjects')}
 className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
 />
 </label>

 <label className="flex items-center justify-between p-3 rounded-lg border border-[#DBE8F7] hover:bg-[#F8FBFE] cursor-pointer">
 <div>
 <span className="text-sm font-medium text-[#15243D]">Show Assessment Evidence</span>
 <p className="text-xs text-[#52627A]">Display proctored assessment score evidence (questions/answers remain hidden)</p>
 </div>
 <input
 id="passport-toggle-show-assessments"
 type="checkbox"
 checked={settings.showAssessments}
 onChange={() => handleToggleSection('showAssessments')}
 className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
 />
 </label>

 <label className="flex items-center justify-between p-3 rounded-lg border border-[#DBE8F7] hover:bg-[#F8FBFE] cursor-pointer">
 <div>
 <span className="text-sm font-medium text-[#15243D]">Show Learning Evidence</span>
 <p className="text-xs text-[#52627A]">Display completed learning modules as developmental evidence</p>
 </div>
 <input
 id="passport-toggle-show-learning"
 type="checkbox"
 checked={settings.showLearning}
 onChange={() => handleToggleSection('showLearning')}
 className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
 />
 </label>
 </div>
 </div>
 </div>
 )}

 {/* Tab 2: Verified Skills */}
 {activeTab === 'skills' && (
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] space-y-6">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DBE8F7]">
 <div>
 <h3 className="text-base font-semibold text-[#15243D]">Skill Competency Matrix</h3>
 <p className="text-xs text-[#52627A] mt-0.5">
 Categorized verification tiers: Verified by institutions, Assessed via proctored exams, or Self-Declared.
 </p>
 </div>

 <div className="flex items-center gap-2 text-xs">
 <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">
 VERIFIED: {verifiedSkillsCount}
 </span>
 <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#EAF4FF] text-[#1457D9] font-medium">
 ASSESSED: {assessedSkillsCount}
 </span>
 <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-[#15243D] font-medium">
 SELF-DECLARED: {selfDeclaredSkillsCount}
 </span>
 </div>
 </div>

 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 {publicPassport?.skills.map((skill: PassportSkill) => {
 const isVerified = skill.status === 'VERIFIED';
 const isAssessed = skill.status === 'ASSESSED';

 return (
 <div
 key={skill.name}
 className="p-4 rounded-lg border border-[#DBE8F7] bg-white hover:border-slate-300 transition-colors flex flex-col justify-between"
 >
 <div className="flex items-start justify-between gap-2">
 <div>
 <div className="flex items-center gap-2">
 <span className="font-semibold text-[#15243D] text-base">{skill.name}</span>
 {isVerified && (
 <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800">
 <ShieldCheck className="w-3 h-3 mr-1 text-emerald-600" />
 VERIFIED
 </span>
 )}
 {isAssessed && (
 <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-[#EAF4FF] text-[#1457D9]">
 <CheckCircle2 className="w-3 h-3 mr-1 text-[#1457D9]" />
 ASSESSED
 </span>
 )}
 {!isVerified && !isAssessed && (
 <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-[#52627A]">
 SELF DECLARED
 </span>
 )}
 </div>
 <span className="text-xs text-[#52627A]">{skill.category || 'General Technical'}</span>
 </div>

 <div className="text-right">
 <span className="text-lg font-bold text-[#15243D]">{skill.score}</span>
 <span className="text-xs text-[#52627A]"> / 100</span>
 </div>
 </div>

 {/* Progress Bar */}
 <div className="w-full bg-slate-100 rounded h-2 mt-3 overflow-hidden">
 <div
 className={`h-2 rounded ${
 isVerified
 ? 'bg-emerald-600'
 : isAssessed
 ? 'bg-[#1457D9]'
 : 'bg-slate-400'
 }`}
 style={{ width: `${Math.min(Math.max(skill.score, 5), 100)}%` }}
 />
 </div>

 {skill.assessmentEvidence && (
 <div className="mt-2 text-2xs text-[#52627A] flex items-center justify-between">
 <span>Proctored: {skill.assessmentEvidence.assessmentTitle}</span>
 <span>Score: {skill.assessmentEvidence.score}%</span>
 </div>
 )}
 </div>
 );
 })}
 </div>

 <div className="p-3.5 bg-blue-50 rounded-lg text-xs text-blue-800 flex items-start gap-2 border border-blue-200">
 <AlertCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
 <span>
 <strong>Verification Rule:</strong> Skills can only transition from <em>SELF_DECLARED</em> to <em>ASSESSED</em> by completing proctored assessments, and to <em>VERIFIED</em> through official institutional audits.
 </span>
 </div>
 </div>
 )}

 {/* Tab 3: Verified Certifications */}
 {activeTab === 'certs' && (
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] space-y-6">
 <div className="flex items-center justify-between pb-4 border-b border-[#DBE8F7]">
 <div>
 <h3 className="text-base font-semibold text-[#15243D]">Verified Credentials & Certifications</h3>
 <p className="text-xs text-[#52627A] mt-0.5">
 Only certifications officially verified by your institution or certified partners appear here.
 </p>
 </div>
 </div>

 {publicPassport?.verifiedCertifications.length === 0 ? (
 <div className="text-center py-8 border-2 border-dashed border-[#DBE8F7] rounded-lg">
 <Award className="w-10 h-10 text-slate-300 mx-auto mb-2" />
 <p className="text-sm font-medium text-[#15243D]">No Verified Certifications Yet</p>
 <p className="text-xs text-[#52627A] mt-1 max-w-md mx-auto">
 Certifications uploaded with status PENDING_VERIFICATION or SELF_DECLARED will automatically appear here once approved by your institution.
 </p>
 </div>
 ) : (
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 {publicPassport?.verifiedCertifications.map((cert) => (
 <div
 key={cert.id}
 className="p-4 rounded-lg border border-emerald-200 bg-emerald-50/30 flex flex-col justify-between"
 >
 <div>
 <div className="flex items-start justify-between gap-2">
 <span className="font-semibold text-[#15243D] text-sm">{cert.name}</span>
 <span className="inline-flex items-center px-2 py-0.5 rounded text-2xs font-semibold bg-emerald-100 text-emerald-800">
 <Check className="w-3 h-3 mr-0.5" /> VERIFIED
 </span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">{cert.issuingOrganization}</p>
 {cert.credentialId && (
 <p className="text-2xs font-mono text-[#52627A] mt-1">ID: {cert.credentialId}</p>
 )}
 </div>

 <div className="mt-3 pt-3 border-t border-emerald-100 flex items-center justify-between text-2xs text-[#52627A]">
 <span>Issued: {cert.issueDate || 'Verified on Record'}</span>
 {cert.credentialUrl && (
 <a
 href={cert.credentialUrl}
 target="_blank"
 rel="noreferrer"
 className="text-emerald-700 hover:underline flex items-center gap-1 font-medium"
 >
 Verify <ExternalLink className="w-3 h-3" />
 </a>
 )}
 </div>
 </div>
 ))}
 </div>
 )}
 </div>
 )}

 {/* Tab 4: Canonical Projects Manager */}
 {activeTab === 'projects' && (
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] space-y-6">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DBE8F7]">
 <div>
 <h3 className="text-base font-semibold text-[#15243D]">Portfolio Projects</h3>
 <p className="text-xs text-[#52627A] mt-0.5">
 Canonical projects verified on the platform. Add repositories and live demos.
 </p>
 </div>

 <button
 id="passport-add-project-btn"
 onClick={handleOpenAddProject}
 className="inline-flex items-center px-3.5 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold shadow-2xs transition-colors self-start sm:self-auto"
 >
 <Plus className="w-4 h-4 mr-1.5" />
 Add Project
 </button>
 </div>

 {projects.length === 0 ? (
 <div className="text-center py-10 border-2 border-dashed border-[#DBE8F7] rounded-lg">
 <Code2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
 <p className="text-sm font-medium text-[#15243D]">No Projects Added</p>
 <p className="text-xs text-[#52627A] mt-1 mb-4">
 Add projects you have built to showcase your practical engineering capabilities.
 </p>
 <button
 onClick={handleOpenAddProject}
 className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold cursor-pointer"
 >
 <Plus className="w-3.5 h-3.5 mr-1" />
 Add Your First Project
 </button>
 </div>
 ) : (
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
 {projects.map((proj) => (
 <div
 key={proj.id}
 className="p-4 rounded-lg border border-[#DBE8F7] bg-white hover:border-slate-300 transition-colors flex flex-col justify-between"
 >
 <div>
 <div className="flex items-start justify-between gap-2">
 <div>
 <h4 className="font-semibold text-[#15243D] text-base">{proj.title}</h4>
 {proj.verified && (
 <span className="inline-flex items-center px-2 py-0.5 rounded text-2xs font-semibold bg-emerald-100 text-emerald-800 mt-1">
 <ShieldCheck className="w-3 h-3 mr-1 text-emerald-600" />
 Academic Verified
 </span>
 )}
 </div>

 <div className="flex items-center gap-1">
 <button
 onClick={() => handleOpenEditProject(proj)}
 className="p-1.5 text-[#52627A] hover:text-[#15243D] rounded hover:bg-slate-100 transition-colors"
 title="Edit project"
 >
 <Edit2 className="w-3.5 h-3.5" />
 </button>
 <button
 onClick={() => handleDeleteProject(proj.id)}
 className="p-1.5 text-[#52627A] hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
 title="Delete project"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>

 <p className="text-xs text-[#52627A] mt-2 line-clamp-3">{proj.description}</p>

 <div className="flex flex-wrap gap-1.5 mt-3">
 {proj.technologies.map((t) => (
 <span
 key={t}
 className="px-2 py-0.5 rounded text-2xs font-medium bg-slate-100 text-[#15243D]"
 >
 {t}
 </span>
 ))}
 </div>
 </div>

 <div className="mt-4 pt-3 border-t border-[#DBE8F7] flex items-center justify-between text-xs">
 {proj.githubUrl && (
 <a
 href={proj.githubUrl}
 target="_blank"
 rel="noreferrer"
 className="text-[#15243D] hover:text-[#15243D] flex items-center gap-1 font-medium"
 >
 GitHub <ExternalLink className="w-3 h-3 text-[#52627A]" />
 </a>
 )}
 {proj.liveUrl && (
 <a
 href={proj.liveUrl}
 target="_blank"
 rel="noreferrer"
 className="text-emerald-600 hover:text-emerald-700 flex items-center gap-1 font-medium"
 >
 Live Demo <ExternalLink className="w-3 h-3" />
 </a>
 )}
 </div>
 </div>
 ))}
 </div>
 )}
 </div>
 )}

 {/* Tab 5: Evidence Records */}
 {activeTab === 'evidence' && (
 <div className="space-y-6">
 {/* Assessment Evidence */}
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] space-y-4">
 <div className="flex items-center justify-between pb-3 border-b border-[#DBE8F7]">
 <div>
 <h3 className="text-base font-semibold text-[#15243D]">Proctored Assessment Evidence</h3>
 <p className="text-xs text-[#52627A] mt-0.5">
 Records of standardized evaluations conducted via the SkillBridge assessment engine.
 </p>
 </div>
 </div>

 {publicPassport?.assessmentEvidence.length === 0 ? (
 <p className="text-xs text-[#52627A] py-4 text-center">No proctored assessment records yet.</p>
 ) : (
 <div className="space-y-3">
 {publicPassport?.assessmentEvidence.map((ev) => (
 <div
 key={ev.id}
 className="p-3.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
 >
 <div>
 <div className="flex items-center gap-2">
 <span className="font-semibold text-[#15243D] text-sm">{ev.assessmentTitle}</span>
 <span className="text-2xs font-mono text-[#52627A]">ID: {ev.id.slice(0, 12)}</span>
 </div>
 <div className="flex flex-wrap gap-2 mt-1">
 {ev.skillScores.map((ss) => (
 <span
 key={ss.skillName}
 className="px-2 py-0.5 rounded text-2xs font-medium bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]"
 >
 {ss.skillName}: {ss.score}%
 </span>
 ))}
 </div>
 </div>

 <div className="text-right shrink-0">
 <span className="text-base font-bold text-[#15243D]">{ev.overallScore}%</span>
 <p className="text-2xs text-[#52627A]">
 {new Date(ev.submittedAt).toLocaleDateString()}
 </p>
 </div>
 </div>
 ))}
 </div>
 )}
 </div>

 {/* Learning Evidence */}
 <div className="bg-white p-6 rounded-lg border border-[#DBE8F7] space-y-4">
 <div className="flex items-center justify-between pb-3 border-b border-[#DBE8F7]">
 <div>
 <h3 className="text-base font-semibold text-[#15243D]">Learning & Upskilling Evidence</h3>
 <p className="text-xs text-[#52627A] mt-0.5">
 Completed courses and developmental resources.
 </p>
 </div>
 <span className="px-2 py-0.5 rounded text-2xs font-medium bg-amber-100 text-amber-800">
 Evidence Only
 </span>
 </div>

 {publicPassport?.learningEvidence.length === 0 ? (
 <p className="text-xs text-[#52627A] py-4 text-center">No completed learning modules recorded.</p>
 ) : (
 <div className="space-y-3">
 {publicPassport?.learningEvidence.map((le) => (
 <div
 key={le.id}
 className="p-3.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
 >
 <div>
 <h4 className="font-semibold text-[#15243D] text-sm">{le.resourceTitle}</h4>
 <p className="text-xs text-[#52627A] mt-0.5">
 Target Skill: <span className="font-medium text-[#15243D]">{le.skillName}</span> · Provider: {le.provider}
 </p>
 </div>

 <div className="text-right shrink-0">
 <span className="inline-flex items-center text-xs text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
 <Check className="w-3 h-3 mr-1" /> Completed
 </span>
 <p className="text-2xs text-[#52627A] mt-0.5">
 {new Date(le.completedAt).toLocaleDateString()}
 </p>
 </div>
 </div>
 ))}
 </div>
 )}

 <div className="p-3 bg-[#F8FBFE] rounded-lg text-2xs text-[#52627A] border border-[#DBE8F7]">
 <strong>Non-Interference Rule:</strong> Learning completions serve as authentic evidence of active upskilling. In accordance with platform governance, completing learning materials does not automatically alter verified skill scores without passing an independent proctored evaluation.
 </div>
 </div>
 </div>
 )}

 {/* Project Modal */}
 {showProjectModal && (
 <div className="fixed inset-0 z-50 bg-[#0F2347]/45 flex items-center justify-center p-4">
 <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-md border border-[#DBE8F7]">
 <h3 className="text-lg font-bold text-[#15243D] mb-1">
 {editingProjectId ? 'Edit Project' : 'Add Canonical Project'}
 </h3>
 <p className="text-xs text-[#52627A] mb-4">
 Add your project details to your verified portfolio and public passport.
 </p>

 <form onSubmit={handleSaveProject} className="space-y-4">
 <div>
 <label className="block text-xs font-semibold text-[#15243D] mb-1">Project Title *</label>
 <input
 id="project-form-title"
 type="text"
 required
 value={projectForm.title}
 onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
 placeholder="e.g. Distributed Task Dispatcher"
 className="w-full px-3 py-2 border border-[#DBE8F7] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
 />
 </div>

 <div>
 <label className="block text-xs font-semibold text-[#15243D] mb-1">Description *</label>
 <textarea
 id="project-form-description"
 required
 rows={3}
 value={projectForm.description}
 onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
 placeholder="Explain the problem solved, architecture, and performance outcomes..."
 className="w-full px-3 py-2 border border-[#DBE8F7] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
 />
 </div>

 <div>
 <label className="block text-xs font-semibold text-[#15243D] mb-1">
 Technologies (comma-separated) *
 </label>
 <input
 id="project-form-tech"
 type="text"
 required
 value={projectForm.technologies}
 onChange={(e) => setProjectForm({ ...projectForm, technologies: e.target.value })}
 placeholder="Java, Redis, Docker, PostgreSQL"
 className="w-full px-3 py-2 border border-[#DBE8F7] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
 />
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-semibold text-[#15243D] mb-1">GitHub URL</label>
 <input
 id="project-form-github"
 type="url"
 value={projectForm.githubUrl}
 onChange={(e) => setProjectForm({ ...projectForm, githubUrl: e.target.value })}
 placeholder="https://github.com/..."
 className="w-full px-3 py-2 border border-[#DBE8F7] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
 />
 </div>

 <div>
 <label className="block text-xs font-semibold text-[#15243D] mb-1">Live Demo URL</label>
 <input
 id="project-form-live"
 type="url"
 value={projectForm.liveUrl}
 onChange={(e) => setProjectForm({ ...projectForm, liveUrl: e.target.value })}
 placeholder="https://..."
 className="w-full px-3 py-2 border border-[#DBE8F7] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
 />
 </div>
 </div>

 <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#DBE8F7]">
 <button
 type="button"
 onClick={() => setShowProjectModal(false)}
 className="px-4 py-2 rounded-lg border border-[#DBE8F7] text-[#15243D] hover:bg-[#F8FBFE] text-sm font-medium transition-colors"
 >
 Cancel
 </button>
 <button
 id="project-form-submit-btn"
 type="submit"
 disabled={saving}
 className="px-4 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-sm font-semibold transition-colors flex items-center gap-1.5"
 >
 {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
 <span>{editingProjectId ? 'Update Project' : 'Save Project'}</span>
 </button>
 </div>
 </form>
 </div>
 </div>
 )}
 </div>
 );
};

import React, { useState, useRef, useEffect } from 'react';
import {
 Award,
 BookOpen,
 Camera,
 CheckCircle2,
 AlertCircle,
 GraduationCap,
 Loader2,
 Plus,
 Save,
 Trash2,
 Upload,
 User,
 X,
 Edit2,
 Check,
 ShieldCheck,
 FileCheck,
 ArrowRight,
} from 'lucide-react';
import { StudentService, validateSkillScore, normalizeInterests } from '../../services/studentService';
import { AssessmentService } from '../../services/assessmentService';
import { AssessmentResult } from '../../types/assessment';
import { Skill, Student } from '../../types/user';
import { useFirebaseAuth } from '../../context/AuthContext';
import { AffiliationService } from '../../services/affiliationService';
import { searchInstitutions as searchInstitutionsService, preloadInstitutionIndex } from '../../services/institutionSearchService';
import { deduplicateInstitutionSuggestions, resolveCanonicalInstitutionId } from '../../utils/institutionDeduplication';

interface StudentProfileViewProps {
 student: Student;
 onProfileUpdated: (student: Student) => void;
 onOpenPassport: () => void;
 onNavigateToAssessments?: () => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
 student,
 onProfileUpdated,
 onOpenPassport,
 onNavigateToAssessments,
}) => {
 const { currentUser } = useFirebaseAuth();
 const fileInputRef = useRef<HTMLInputElement>(null);

 const [formData, setFormData] = useState<Student>({ ...student });
 const [isLoading, setIsLoading] = useState(false);
 const [isRequestingAffiliation, setIsRequestingAffiliation] = useState(false);
 const [affiliationFeedback, setAffiliationFeedback] = useState<string | null>(null);
 const [affiliationError, setAffiliationError] = useState<string | null>(null);

 useEffect(() => {
 setFormData({ ...student });
 }, [student.uid, student.updatedAt]);

 const handleRequestAffiliationVerification = async () => {
  const targetInstId = (formData.declaredInstitutionId || '').trim();
  if (!targetInstId) {
   setAffiliationError('Please select a registered institution from the directory dropdown before requesting verification.');
   return;
  }
  setIsRequestingAffiliation(true);
  setAffiliationError(null);
  setAffiliationFeedback(null);
  try {
   const res = await AffiliationService.submitAffiliationRequest({
    institutionId: targetInstId,
    institutionName: formData.declaredInstitutionName || formData.institutionName,
    registrationNumber: formData.registrationNumber,
    department: formData.department,
   });
   const nextStatus = res.alreadyVerified ? 'VERIFIED' : 'PENDING_VERIFICATION';
   const updatedStudent: Student = {
    ...formData,
    institutionAffiliationStatus: nextStatus as any,
   };
   setFormData(updatedStudent);
   onProfileUpdated(updatedStudent);
   setAffiliationFeedback(
    res.alreadyVerified
     ? 'Your institutional affiliation is already verified.'
     : 'Affiliation verification request submitted to the institution coordinator.'
   );
  } catch (err: any) {
   setAffiliationError(err?.message || 'Unable to submit affiliation verification request.');
  } finally {
   setIsRequestingAffiliation(false);
  }
 };
 const [institutionSuggestions, setInstitutionSuggestions] = useState<any[]>([]);
 const [isSearchingInstitutions, setIsSearchingInstitutions] = useState(false);
 const [showInstitutionSuggestions, setShowInstitutionSuggestions] = useState(false);
 const [institutionSearchError, setInstitutionSearchError] = useState<string | null>(null);
 const [highlightedIndex, setHighlightedIndex] = useState(-1);
 const institutionDropdownRef = useRef<HTMLDivElement>(null);
 const institutionDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

 useEffect(() => {
 const handleClickOutside = (event: MouseEvent) => {
 if (institutionDropdownRef.current && !institutionDropdownRef.current.contains(event.target as Node)) {
 setShowInstitutionSuggestions(false);
 }
 };
 preloadInstitutionIndex();
 document.addEventListener('mousedown', handleClickOutside);
 return () => document.removeEventListener('mousedown', handleClickOutside);
 }, []);

 const searchInstitutions = async (searchTerm: string) => {
 if (!searchTerm || searchTerm.trim().length < 2) {
 setInstitutionSuggestions([]);
 setInstitutionSearchError(null);
 return;
 }
 
 setIsSearchingInstitutions(true);
 setInstitutionSearchError(null);

 try {
 const results = await searchInstitutionsService(searchTerm, 10);
 setInstitutionSuggestions(results);
 } catch (err) {
 const error = err as any;
 console.error('[Institution Search] Error:', error);
 setInstitutionSearchError(`Error searching institutions: ${error.message || 'Unknown error'}`);
 setInstitutionSuggestions([]);
 } finally {
 setIsSearchingInstitutions(false);
 }
 };

 const handleInstitutionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
 const value = e.target.value;
 setFormData(prev => ({ ...prev, institutionName: value, declaredInstitutionName: value, declaredInstitutionId: '' }));
 setShowInstitutionSuggestions(true);
 setHighlightedIndex(-1);
 // Debounce: wait 200ms after the last keystroke before querying
 if (institutionDebounceRef.current) clearTimeout(institutionDebounceRef.current);
 institutionDebounceRef.current = setTimeout(() => {
  searchInstitutions(value);
 }, 200);
 };

 const handleInstitutionKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
 if (!showInstitutionSuggestions) return;
 
 if (e.key === 'ArrowDown') {
 e.preventDefault();
 setHighlightedIndex(prev => Math.min(prev + 1, institutionSuggestions.length - 1));
 } else if (e.key === 'ArrowUp') {
 e.preventDefault();
 setHighlightedIndex(prev => Math.max(prev - 1, -1));
 } else if (e.key === 'Enter') {
 e.preventDefault();
 if (highlightedIndex >= 0 && highlightedIndex < institutionSuggestions.length) {
 selectInstitution(institutionSuggestions[highlightedIndex]);
 } else {
 setShowInstitutionSuggestions(false);
 }
 } else if (e.key === 'Escape') {
 setShowInstitutionSuggestions(false);
 }
 };

 const selectInstitution = (inst: any) => {
 setFormData({
 ...formData,
 institutionName: inst.name,
 declaredInstitutionName: inst.name,
 declaredInstitutionId: resolveCanonicalInstitutionId(inst.id),
 });
 setShowInstitutionSuggestions(false);
 };
 const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
 const [successMessage, setSuccessMessage] = useState<string | null>(null);
 const [errorMessage, setErrorMessage] = useState<string | null>(null);

 // Skill state
 const [newSkillName, setNewSkillName] = useState('');
 const [newSkillScore, setNewSkillScore] = useState(70);
 const [skillError, setSkillError] = useState<string | null>(null);
 const [editingSkillName, setEditingSkillName] = useState<string | null>(null);
 const [editingSkillScore, setEditingSkillScore] = useState<number>(70);

 // Assessment results evidence state (authoritative evidence, not overwriting self-declared skills)
 const [assessmentResults, setAssessmentResults] = useState<AssessmentResult[]>([]);

 // Interest state
 const [newInterestInput, setNewInterestInput] = useState('');
 const [interestError, setInterestError] = useState<string | null>(null);

 // Validation state
 const [formErrors, setFormErrors] = useState<Record<string, string>>({});

 useEffect(() => {
 setFormData({ ...student });
 }, [student]);

 // Load authenticated student's profile from Firestore if available
 useEffect(() => {
 if (currentUser?.uid) {
 StudentService.getStudentProfile(currentUser.uid)
 .then((profile) => {
 if (profile) {
 setFormData(profile);
 onProfileUpdated(profile);
 }
 })
 .catch((err) => {
 console.warn('[StudentProfileView] Profile fetch notice:', err);
 });
 }
 }, [currentUser?.uid]);

 // Load authoritative assessment evidence for this student (separate from self-declared skills)
 useEffect(() => {
 AssessmentService.getMyAssessmentResults()
 .then((results) => {
 setAssessmentResults(results);
 })
 .catch((err) => {
 console.warn('[StudentProfileView] Assessment results fetch notice:', err);
 });
 }, [currentUser?.uid, formData.uid]);

 // Helper: Find assessment evidence for a specific skill (does NOT overwrite self-declared score)
 const getEvidenceForSkill = (skillName: string) => {
 const norm = skillName.trim().toLowerCase();
 for (const res of assessmentResults) {
 const match = res.skillScores?.find(
 (s) => s.skillName.trim().toLowerCase() === norm
 );
 if (match) {
 return {
 score: match.score,
 assessmentTitle: res.assessmentTitle,
 date: res.submittedAt,
 attemptNumber: res.attemptNumber,
 };
 }
 }
 return null;
 };

 // Handle Photo Upload via Firebase Storage
 const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
 const file = e.target.files?.[0];
 if (!file) return;

 if (!file.type.startsWith('image/')) {
 setErrorMessage('Please select a valid image file (PNG, JPG, WebP).');
 return;
 }

 if (file.size > 5 * 1024 * 1024) {
 setErrorMessage('Profile photo must be smaller than 5MB.');
 return;
 }

 setIsUploadingPhoto(true);
 setErrorMessage(null);

 try {
 const targetUid = currentUser?.uid || formData.uid;
 const downloadUrl = await StudentService.uploadProfilePhoto(file, targetUid);
 const updated = { ...formData, profilePhotoUrl: downloadUrl };
 setFormData(updated);
 onProfileUpdated(updated);
 setSuccessMessage('Profile photo updated successfully!');
 setTimeout(() => setSuccessMessage(null), 3000);
 } catch (err: any) {
 setErrorMessage(err?.message || 'Failed to upload profile photo.');
 } finally {
 setIsUploadingPhoto(false);
 if (fileInputRef.current) fileInputRef.current.value = '';
 }
 };

 // Add Skill with Validation & Duplicate Prevention
 const handleAddSkill = () => {
 setSkillError(null);
 const trimmed = newSkillName.trim();
 if (!trimmed) {
 setSkillError('Skill name cannot be empty.');
 return;
 }

 const scoreNum = Number(newSkillScore);
 const scoreValidation = validateSkillScore(scoreNum);
 if (!scoreValidation.valid) {
 setSkillError(scoreValidation.error || 'Score must be between 0 and 100.');
 return;
 }

 const existingSkills = formData.skills || [];
 const isDuplicate = existingSkills.some(
 (s) => s.name.trim().toLowerCase() === trimmed.toLowerCase()
 );

 if (isDuplicate) {
 setSkillError(`Skill "${trimmed}" is already in your profile.`);
 return;
 }

 // Student-entered skills are self-declared (verified: false)
 const newSkill: Skill = {
 name: trimmed,
 score: Math.round(scoreNum),
 verified: false,
 };

 const updatedSkills = [...existingSkills, newSkill];
 setFormData({ ...formData, skills: updatedSkills });
 setNewSkillName('');
 setNewSkillScore(70);
 };

 // Remove Skill
 const handleRemoveSkill = (skillNameToRemove: string) => {
 const updatedSkills = (formData.skills || []).filter(
 (s) => s.name.toLowerCase() !== skillNameToRemove.toLowerCase()
 );
 setFormData({ ...formData, skills: updatedSkills });
 };

 // Save Inline Skill Score Edit
 const handleSaveSkillScore = (skillName: string) => {
 const scoreValidation = validateSkillScore(editingSkillScore);
 if (!scoreValidation.valid) {
 setSkillError(scoreValidation.error || 'Score must be between 0 and 100.');
 return;
 }

 const updatedSkills = (formData.skills || []).map((s) => {
 if (s.name.toLowerCase() === skillName.toLowerCase()) {
 return {
 ...s,
 score: Math.round(editingSkillScore),
 // Business rule: modifying score resets to self-declared
 verified: false,
 };
 }
 return s;
 });

 setFormData({ ...formData, skills: updatedSkills });
 setEditingSkillName(null);
 setSkillError(null);
 };

 // Add Interest with Duplicate Prevention
 const handleAddInterest = () => {
 setInterestError(null);
 const trimmed = newInterestInput.trim();
 if (!trimmed) {
 setInterestError('Interest cannot be empty.');
 return;
 }

 const existingInterests = formData.interests || [];
 const isDuplicate = existingInterests.some(
 (item) => item.trim().toLowerCase() === trimmed.toLowerCase()
 );

 if (isDuplicate) {
 setInterestError(`Interest "${trimmed}" is already added.`);
 return;
 }

 const updatedInterests = [...existingInterests, trimmed];
 setFormData({ ...formData, interests: updatedInterests });
 setNewInterestInput('');
 };

 // Remove Interest
 const handleRemoveInterest = (interestToRemove: string) => {
 const updated = (formData.interests || []).filter(
 (item) => item.toLowerCase() !== interestToRemove.toLowerCase()
 );
 setFormData({ ...formData, interests: updated });
 };

 // Form Submission
 const handleSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 setErrorMessage(null);
 setSuccessMessage(null);

 // Validate Required Fields
 const errors: Record<string, string> = {};
 if (!formData.fullName.trim()) {
 errors.fullName = 'Full name is required.';
 }
 if (!formData.email.trim()) {
 errors.email = 'Email address is required.';
 } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
 errors.email = 'Please provide a valid email address.';
 }

 if (Object.keys(errors).length > 0) {
 setFormErrors(errors);
 setErrorMessage('Please correct the highlighted fields before saving.');
 return;
 }
 setFormErrors({});

 setIsLoading(true);
 try {
 const targetUid = currentUser?.uid || formData.uid;
 const payload: Student = {
 ...formData,
 uid: targetUid,
 skills: formData.skills || [],
 interests: normalizeInterests(formData.interests || []),
 };

 const updated = await StudentService.updateStudentProfile(payload);
 setFormData(updated);
 onProfileUpdated(updated);
 setSuccessMessage('Student profile saved successfully to Firestore!');
 setTimeout(() => setSuccessMessage(null), 4000);
 } catch (err: any) {
 setErrorMessage(err?.message || 'Failed to save profile. Please try again.');
 } finally {
 setIsLoading(false);
 }
 };

 return (
 <div className="space-y-4 w-full pb-6">
 {/* Top Banner & Passport Access */}
 <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
 <div>
 <div className="flex items-center space-x-2.5">
 <h1 className="text-xl font-bold text-[#15243D]">
 Student Profile Foundation
 </h1>
 <span className="px-2.5 py-0.5 rounded bg-[#EAF4FF] border border-[#DBE8F7] text-[#1457D9] text-xs font-semibold">
 Canonical Record
 </span>
 </div>
 <p className="text-xs text-[#52627A] mt-1">
 Academic profile, technical competencies, and career preferences powering deterministic matching.
 </p>
 </div>

 <div className="flex items-center space-x-3">
 <button
 type="button"
 onClick={onOpenPassport}
 className="px-4 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white font-semibold text-xs transition flex items-center space-x-1.5 shadow-sm"
 >
 <CheckCircle2 className="w-4 h-4" />
 <span>View Public Passport</span>
 </button>
 </div>
 </div>

 {/* Notifications */}
 {successMessage && (
 <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center justify-between shadow-sm animate-fadeIn">
 <div className="flex items-center space-x-2">
 <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
 <span>{successMessage}</span>
 </div>
 <button onClick={() => setSuccessMessage(null)} className="text-emerald-600 hover:text-emerald-800">
 <X className="w-4 h-4" />
 </button>
 </div>
 )}

 {errorMessage && (
 <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center justify-between shadow-sm">
 <div className="flex items-center space-x-2">
 <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
 <span>{errorMessage}</span>
 </div>
 <button onClick={() => setErrorMessage(null)} className="text-rose-600 hover:text-rose-800">
 <X className="w-4 h-4" />
 </button>
 </div>
 )}

 <form onSubmit={handleSubmit} className="space-y-4">
 {/* 1. Personal Information */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-3.5 sm:p-4.5 space-y-3.5">
 <div className="flex items-center justify-between border-b border-[#DBE8F7] pb-3">
 <div className="flex items-center space-x-2">
 <User className="w-4 h-4 text-[#1457D9]" />
 <h2 className="text-sm font-bold text-[#15243D]">Personal Information</h2>
 </div>
 <span className="text-[11px] text-slate-400">UID: {formData.uid}</span>
 </div>

 <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
 {/* Avatar Section */}
 <div className="relative group shrink-0">
 <div className="w-20 h-20 rounded-lg bg-slate-100 border-2 border-[#DBE8F7] overflow-hidden flex items-center justify-center text-slate-400">
 {formData.profilePhotoUrl ? (
 <img
 src={formData.profilePhotoUrl}
 alt={formData.fullName}
 className="w-full h-full object-cover"
 referrerPolicy="no-referrer"
 />
 ) : (
 <span className="text-2xl font-bold text-slate-400">
 {formData.fullName?.[0]?.toUpperCase() || 'S'}
 </span>
 )}
 {isUploadingPhoto && (
 <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center">
 <Loader2 className="w-6 h-6 text-white animate-spin" />
 </div>
 )}
 </div>

 <input
 type="file"
 ref={fileInputRef}
 onChange={handlePhotoUpload}
 accept="image/*"
 className="hidden"
 />

 <button
 type="button"
 onClick={() => fileInputRef.current?.click()}
 disabled={isUploadingPhoto}
 className="mt-2 text-[11px] font-semibold text-[#1457D9] hover:text-[#1457D9] flex items-center justify-center gap-1 w-full"
 >
 <Camera className="w-3.5 h-3.5" />
 <span>{isUploadingPhoto ? 'Uploading...' : 'Change Photo'}</span>
 </button>
 </div>

 {/* Core Fields */}
 <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 w-full text-xs">
 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Full Name <span className="text-rose-500">*</span>
 </label>
 <input
 type="text"
 value={formData.fullName}
 onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
 placeholder="e.g. Siddhant Jain"
 className={`w-full px-3 py-2 text-xs bg-[#F8FBFE] border rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none transition ${
 formErrors.fullName ? 'border-rose-300 bg-rose-50/30' : 'border-[#DBE8F7]'
 }`}
 />
 {formErrors.fullName && (
 <p className="text-[11px] text-rose-500 mt-1">{formErrors.fullName}</p>
 )}
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Email Address <span className="text-rose-500">*</span>
 </label>
 <input
 type="email"
 value={formData.email}
 onChange={(e) => setFormData({ ...formData, email: e.target.value })}
 placeholder="e.g. scholar@nitk.edu.in"
 className={`w-full px-3 py-2 text-xs bg-[#F8FBFE] border rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none transition ${
 formErrors.email ? 'border-rose-300 bg-rose-50/30' : 'border-[#DBE8F7]'
 }`}
 />
 {formErrors.email && (
 <p className="text-[11px] text-rose-500 mt-1">{formErrors.email}</p>
 )}
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Phone Number
 </label>
 <input
 type="tel"
 value={formData.phone || ''}
 onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
 placeholder="e.g. +91 98765 43210"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none transition"
 />
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Current Location
 </label>
 <input
 type="text"
 value={formData.location || ''}
 onChange={(e) => setFormData({ ...formData, location: e.target.value })}
 placeholder="e.g. Bengaluru, India"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none transition"
 />
 </div>
 </div>
 </div>
 </div>

 {/* 2. Academic Information */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-3.5 sm:p-4.5 space-y-3.5 text-xs">
 <div className="flex items-center space-x-2 border-b border-[#DBE8F7] pb-3">
 <GraduationCap className="w-4 h-4 text-[#1457D9]" />
 <h2 className="text-sm font-bold text-[#15243D]">Academic Credentials</h2>
 </div>

 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
 <div className="sm:col-span-2 relative" ref={institutionDropdownRef}>
 <label className="font-semibold text-[#15243D] block mb-1">
 Institution Name
 </label>
 <input
 type="text"
 value={formData.institutionName || ''}
 onChange={handleInstitutionChange}
 onKeyDown={handleInstitutionKeyDown}
 onFocus={() => {
 preloadInstitutionIndex();
 if (formData.institutionName && formData.institutionName.trim().length >= 2) {
  searchInstitutions(formData.institutionName);
 }
 setShowInstitutionSuggestions(true);
 }}
 placeholder="e.g. National Institute of Technology Karnataka, Surathkal"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 {showInstitutionSuggestions && (formData.institutionName || '').trim().length >= 2 && (
 <div className="absolute z-50 w-full mt-1 bg-white border border-[#DBE8F7] rounded-lg shadow-lg overflow-hidden">
 {isSearchingInstitutions ? (
 <div className="p-4 flex items-center justify-center text-[#52627A] space-x-2">
 <Loader2 className="w-4 h-4 animate-spin" />
 <span className="text-sm">Searching directory...</span>
 </div>
 ) : institutionSearchError ? (
 <div className="p-4 flex items-start space-x-2 text-rose-600 bg-rose-50/50">
 <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
 <span className="text-sm font-medium">{institutionSearchError}</span>
 </div>
 ) : institutionSuggestions.length > 0 ? (
 <ul className="max-h-60 overflow-y-auto py-1">
 {institutionSuggestions.map((inst, index) => (
 <li
 key={inst.id}
 onClick={() => selectInstitution(inst)}
 className={`px-4 py-2.5 cursor-pointer text-sm transition-colors ${
 index === highlightedIndex ? 'bg-[#EAF4FF] text-[#1457D9] font-medium' : 'text-[#15243D] hover:bg-[#F8FBFE]'
 }`}
 >
 <div className="flex flex-col">
 <span>{inst.name}</span>
 {(inst.type || inst.location) && (
 <span className="text-xs text-[#52627A] mt-0.5">
 {[inst.type, inst.location].filter(Boolean).join(' • ')}
 </span>
 )}
 </div>
 </li>
 ))}
 </ul>
 ) : (
 <div className="p-4 flex items-start space-x-2 text-[#52627A]">
 <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
 <div className="text-sm">
 <p className="font-medium text-[#15243D]">No matching institutions found</p>
 <p className="mt-1">You can leave your manual entry, but it will not be marked as institutionally verified.</p>
 </div>
 </div>
 )}
 </div>
 )}
 <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE] px-3 py-2">
  <div className="flex items-center gap-2 text-[11px]">
   <ShieldCheck className="w-3.5 h-3.5 text-[#1457D9]" />
   <span className="font-semibold text-[#15243D]">Affiliation Status:</span>
   {(() => {
    const status = AffiliationService.normalizeStatus(formData.institutionAffiliationStatus);
    if (status === 'VERIFIED') {
     return <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">Verified by Institution</span>;
    }
    if (status === 'PENDING_VERIFICATION') {
     return <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold">Pending Institutional Review</span>;
    }
    if (status === 'REJECTED' || status === 'REVOKED') {
     return <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold">{status === 'REVOKED' ? 'Revoked' : 'Rejected'}</span>;
    }
    return <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-bold">Self-Declared (Unverified)</span>;
   })()}
  </div>
  {formData.declaredInstitutionId &&
   !(AffiliationService.normalizeStatus(formData.institutionAffiliationStatus) === 'VERIFIED' &&
     formData.institutionId === formData.declaredInstitutionId) && (
    <button
     type="button"
     onClick={handleRequestAffiliationVerification}
     disabled={isRequestingAffiliation}
     className="px-2.5 py-1 rounded-md bg-[#1457D9] text-white text-[11px] font-semibold hover:bg-[#0F46B5] disabled:opacity-60"
    >
     {isRequestingAffiliation ? 'Submitting...' : 'Request Official Verification'}
    </button>
   )}
 </div>
 {affiliationFeedback && (
  <p className="mt-1.5 text-[11px] text-emerald-700 font-medium">{affiliationFeedback}</p>
 )}
 {affiliationError && (
  <p className="mt-1.5 text-[11px] text-rose-600 font-medium">{affiliationError}</p>
 )}
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Registration / Roll Number
 </label>
 <input
 type="text"
 value={formData.registrationNumber || ''}
 onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
 placeholder="e.g. 21CS042"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Department
 </label>
 <input
 type="text"
 value={formData.department || ''}
 onChange={(e) => setFormData({ ...formData, department: e.target.value })}
 placeholder="e.g. Computer Science and Engineering"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Degree
 </label>
 <input
 type="text"
 value={formData.degree || ''}
 onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
 placeholder="e.g. B.Tech"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Branch / Specialization
 </label>
 <input
 type="text"
 value={formData.branch || ''}
 onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
 placeholder="e.g. Computer Science"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Graduation Year
 </label>
 <input
 type="number"
 min={2020}
 max={2035}
 value={formData.graduationYear || ''}
 onChange={(e) => setFormData({ ...formData, graduationYear: Number(e.target.value) || undefined })}
 placeholder="e.g. 2026"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Current Semester
 </label>
 <input
 type="number"
 min={1}
 max={12}
 value={formData.semester || ''}
 onChange={(e) => setFormData({ ...formData, semester: Number(e.target.value) || undefined })}
 placeholder="e.g. 7"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 </div>

 <div>
 <label className="font-semibold text-[#15243D] block mb-1">
 Section / Cohort
 </label>
 <input
 type="text"
 value={formData.section || ''}
 onChange={(e) => setFormData({ ...formData, section: e.target.value })}
 placeholder="e.g. Section A"
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none"
 />
 </div>
 </div>
 </div>

 {/* 3. Skills & Competencies */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-3.5 sm:p-4.5 space-y-3.5 text-xs">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#DBE8F7] pb-3">
 <div className="flex items-center space-x-2">
 <Award className="w-4 h-4 text-[#1457D9]" />
 <div>
 <h2 className="text-sm font-bold text-[#15243D]">
 Skills & Technical Competencies (50% Match Component)
 </h2>
 <p className="text-[11px] text-[#52627A]">
 Student-entered skills are self-declared. Proctored assessments or institutional verification certify verified status.
 </p>
 </div>
 </div>
 </div>

 {/* Add Skill Row */}
 <div className="bg-[#F8FBFE] border border-[#DBE8F7] p-3.5 rounded-lg space-y-2">
 <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
 <input
 type="text"
 placeholder="Add skill (e.g. TypeScript, React, Docker, PostgreSQL)"
 value={newSkillName}
 onChange={(e) => {
 setNewSkillName(e.target.value);
 setSkillError(null);
 }}
 className="flex-1 px-3 py-2 bg-white border border-[#DBE8F7] rounded-lg text-[#15243D] outline-none focus:border-[#20BDF3]"
 />

 <div className="flex items-center space-x-2 shrink-0">
 <label className="text-[#52627A] font-medium text-[11px]">Score (0–100):</label>
 <input
 type="number"
 min={0}
 max={100}
 value={newSkillScore}
 onChange={(e) => {
 setNewSkillScore(Number(e.target.value));
 setSkillError(null);
 }}
 className="w-16 px-2 py-2 bg-white border border-[#DBE8F7] rounded-lg text-center font-bold text-[#15243D] outline-none focus:border-[#20BDF3]"
 />
 </div>

 <button
 type="button"
 onClick={handleAddSkill}
 className="px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white font-semibold rounded-lg flex items-center justify-center space-x-1 transition shrink-0"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>Add Skill</span>
 </button>
 </div>

 {skillError && (
 <p className="text-[11px] text-rose-600 flex items-center gap-1">
 <AlertCircle className="w-3 h-3" />
 <span>{skillError}</span>
 </p>
 )}
 </div>

 {/* Skills Grid */}
 {(!formData.skills || formData.skills.length === 0) ? (
 <div className="py-8 text-center border-2 border-dashed border-[#DBE8F7] rounded-lg">
 <Award className="w-8 h-8 text-slate-300 mx-auto mb-2" />
 <p className="text-[#52627A] font-semibold">No skills added yet</p>
 <p className="text-slate-400 text-[11px] mt-0.5">
 Add your technical competencies above to calculate opportunity match scores.
 </p>
 </div>
 ) : (
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
 {formData.skills.map((skill) => {
 const evidence = getEvidenceForSkill(skill.name);

 return (
 <div
 key={skill.name}
 className="p-3.5 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE]/50 hover:bg-white hover:border-[#DBE8F7] transition space-y-2.5 flex flex-col justify-between"
 >
 <div>
 <div className="flex items-center justify-between gap-1">
 <span className="font-bold text-[#15243D] truncate pr-1">{skill.name}</span>
 {skill.verified ? (
 <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200 shrink-0 flex items-center gap-1">
 <CheckCircle2 className="w-2.5 h-2.5" />
 <span>VERIFIED</span>
 </span>
 ) : evidence ? (
 <span className="text-[10px] font-bold bg-[#EAF4FF] text-[#1457D9] px-2 py-0.5 rounded border border-[#DBE8F7] shrink-0 flex items-center gap-1">
 <FileCheck className="w-2.5 h-2.5 text-[#1457D9]" />
 <span>ASSESSED</span>
 </span>
 ) : (
 <span className="text-[10px] font-semibold bg-slate-200 text-[#52627A] px-2 py-0.5 rounded shrink-0">
 SELF-DECLARED
 </span>
 )}
 </div>

 {/* Self-Declared Score Bar */}
 <div className="space-y-1 mt-2">
 <div className="flex justify-between text-[11px] text-[#52627A] font-medium">
 <span>Self-declared Score</span>
 <span className="font-bold text-slate-800">{skill.score} / 100</span>
 </div>
 <div className="w-full bg-slate-200 rounded h-1.5 overflow-hidden">
 <div
 className={`h-full rounded ${
 skill.score >= 80
 ? 'bg-emerald-500'
 : skill.score >= 60
 ? 'bg-[#1457D9]'
 : 'bg-amber-500'
 }`}
 style={{ width: `${Math.min(100, Math.max(0, skill.score))}%` }}
 />
 </div>
 </div>

 {/* Assessment Evidence Overlay (Section 9: Does NOT overwrite self-declared) */}
 {evidence && (
 <div className="mt-2.5 p-2 rounded-lg bg-[#EAF4FF]/70 border border-[#DBE8F7] text-[11px]">
 <div className="flex items-center justify-between font-semibold text-[#15243D]">
 <span className="flex items-center gap-1 text-[#1457D9]">
 <FileCheck className="w-3 h-3" />
 <span>Assessment Evidence</span>
 </span>
 <span className="font-bold text-[#1457D9] text-xs">
 {evidence.score}%
 </span>
 </div>
 <p className="text-[10px] text-[#4B5F7B] mt-0.5 truncate">
 {evidence.assessmentTitle}
 </p>
 </div>
 )}
 </div>

 {/* Inline Score Edit Controls */}
 <div className="pt-2 border-t border-[#DBE8F7] flex items-center justify-between">
 {editingSkillName === skill.name ? (
 <div className="flex items-center space-x-1.5 w-full">
 <input
 type="number"
 min={0}
 max={100}
 value={editingSkillScore}
 onChange={(e) => setEditingSkillScore(Number(e.target.value))}
 className="w-14 px-1.5 py-1 text-xs border border-[#9DBFE8] rounded bg-white font-bold"
 />
 <button
 type="button"
 onClick={() => handleSaveSkillScore(skill.name)}
 className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700"
 title="Save Score"
 >
 <Check className="w-3 h-3" />
 </button>
 <button
 type="button"
 onClick={() => setEditingSkillName(null)}
 className="p-1 bg-slate-200 text-[#15243D] rounded hover:bg-slate-300"
 title="Cancel"
 >
 <X className="w-3 h-3" />
 </button>
 </div>
 ) : (
 <>
 <button
 type="button"
 onClick={() => {
 setEditingSkillName(skill.name);
 setEditingSkillScore(skill.score);
 }}
 className="text-[11px] text-[#52627A] hover:text-[#1457D9] flex items-center space-x-1"
 >
 <Edit2 className="w-3 h-3" />
 <span>Edit Score</span>
 </button>

 <button
 type="button"
 onClick={() => handleRemoveSkill(skill.name)}
 className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
 title="Remove Skill"
 >
 <Trash2 className="w-3.5 h-3.5" />
 </button>
 </>
 )}
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>

 {/* 4. Assessment Evidence & Benchmark Records (Section 8 & 9 Integration) */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-3.5 sm:p-4.5 space-y-3.5 text-xs">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DBE8F7] pb-3">
 <div className="flex items-center space-x-2">
 <ShieldCheck className="w-4 h-4 text-[#1457D9]" />
 <div>
 <h2 className="text-sm font-bold text-[#15243D]">
 Assessment Evidence & Objective Benchmarks
 </h2>
 <p className="text-[11px] text-[#52627A]">
 Authoritative objective test scores recorded from completed benchmark assessments.
 </p>
 </div>
 </div>

 {onNavigateToAssessments && (
 <button
 type="button"
 onClick={onNavigateToAssessments}
 className="text-xs font-semibold text-[#1457D9] hover:text-[#1457D9] flex items-center space-x-1"
 >
 <span>Take Benchmark Assessment</span>
 <ArrowRight className="w-3 h-3" />
 </button>
 )}
 </div>

 {assessmentResults.length === 0 ? (
 <div className="p-8 text-center border-2 border-dashed border-[#DBE8F7] rounded-lg space-y-2">
 <FileCheck className="w-8 h-8 text-slate-300 mx-auto" />
 <p className="font-semibold text-[#15243D] text-xs">
 No Assessment Evidence Recorded Yet
 </p>
 <p className="text-slate-400 text-[11px] max-w-md mx-auto leading-relaxed">
 Take published benchmark assessments to establish authoritative competency records on your profile. Assessment scores provide evidence for recruiter review without altering self-declared values.
 </p>
 {onNavigateToAssessments && (
 <button
 type="button"
 onClick={onNavigateToAssessments}
 className="mt-3 px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white font-semibold rounded-lg text-xs transition-colors inline-flex items-center space-x-1 cursor-pointer"
 >
 <FileCheck className="w-3.5 h-3.5" />
 <span>Browse Available Assessments</span>
 </button>
 )}
 </div>
 ) : (
 <div className="space-y-3">
 {assessmentResults.map((result) => (
 <div
 key={result.id}
 className="p-4 rounded-lg border border-[#DBE8F7] bg-[#F8FBFE]/50 hover:bg-[#F8FBFE] transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
 >
 <div className="space-y-1.5">
 <div className="flex items-center space-x-2">
 <span className="font-bold text-sm text-[#15243D]">
 {result.assessmentTitle}
 </span>
 <span className="text-[10px] font-bold bg-[#EAF4FF] text-[#1457D9] px-2 py-0.5 rounded border border-[#DBE8F7]">
 ASSESSED
 </span>
 <span className="text-[10px] text-slate-400 font-medium">
 Attempt #{result.attemptNumber}
 </span>
 </div>

 <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#52627A]">
 <span>
 Completed on {new Date(result.submittedAt).toLocaleDateString()}
 </span>
 <span>·</span>
 <span>
 Skills Evaluated:{' '}
 <strong className="text-[#15243D]">
 {result.skillScores.map((s) => s.skillName).join(', ')}
 </strong>
 </span>
 </div>

 <div className="flex flex-wrap gap-1.5 pt-1">
 {result.skillScores.map((sk, idx) => (
 <span
 key={idx}
 className="px-2 py-0.5 rounded bg-white border border-[#DBE8F7] text-[#15243D] font-medium text-[10px]"
 >
 {sk.skillName}: <strong className="text-[#1457D9]">{sk.score}%</strong>
 </span>
 ))}
 </div>
 </div>

 <div className="text-right sm:border-l sm:border-[#DBE8F7] sm:pl-4 shrink-0">
 <span className="text-xl font-extrabold text-[#1457D9] block">
 {result.overallScore}%
 </span>
 <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
 Authoritative Score
 </span>
 </div>
 </div>
 ))}
 </div>
 )}
 </div>

 {/* 5. Interests */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-3.5 sm:p-4.5 space-y-3.5 text-xs">
 <div className="flex items-center space-x-2 border-b border-[#DBE8F7] pb-3">
 <BookOpen className="w-4 h-4 text-[#1457D9]" />
 <div>
 <h2 className="text-sm font-bold text-[#15243D]">
 Career Interests & Domains (15% Match Component)
 </h2>
 <p className="text-[11px] text-[#52627A]">
 Specific functional domains, tech stacks, or roles that match you with industry opportunities.
 </p>
 </div>
 </div>

 <div className="bg-[#F8FBFE] border border-[#DBE8F7] p-3.5 rounded-lg space-y-2">
 <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
 <input
 type="text"
 placeholder="Add career interest (e.g. Distributed Systems, ML Engineering, Cloud Architecture)"
 value={newInterestInput}
 onChange={(e) => {
 setNewInterestInput(e.target.value);
 setInterestError(null);
 }}
 onKeyDown={(e) => {
 if (e.key === 'Enter') {
 e.preventDefault();
 handleAddInterest();
 }
 }}
 className="flex-1 px-3 py-2 bg-white border border-[#DBE8F7] rounded-lg text-[#15243D] outline-none focus:border-[#20BDF3]"
 />

 <button
 type="button"
 onClick={handleAddInterest}
 className="px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white font-semibold rounded-lg flex items-center justify-center space-x-1 transition shrink-0"
 >
 <Plus className="w-3.5 h-3.5" />
 <span>Add Interest</span>
 </button>
 </div>

 {interestError && (
 <p className="text-[11px] text-rose-600 flex items-center gap-1">
 <AlertCircle className="w-3 h-3" />
 <span>{interestError}</span>
 </p>
 )}
 </div>

 {(!formData.interests || formData.interests.length === 0) ? (
 <div className="py-6 text-center border-2 border-dashed border-[#DBE8F7] rounded-lg text-slate-400">
 No interests added yet. Add domain keywords above.
 </div>
 ) : (
 <div className="flex flex-wrap gap-2 pt-1">
 {formData.interests.map((interest) => (
 <span
 key={interest}
 className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#EAF4FF] border border-[#DBE8F7] text-[#15243D] font-medium text-xs shadow-xs"
 >
 <span>{interest}</span>
 <button
 type="button"
 onClick={() => handleRemoveInterest(interest)}
 className="text-[#52627A] hover:text-rose-600 rounded transition"
 title={`Remove ${interest}`}
 >
 <X className="w-3.5 h-3.5" />
 </button>
 </span>
 ))}
 </div>
 )}
 </div>

 {/* 5. About Me */}
 <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs p-3.5 sm:p-4.5 space-y-3 text-xs">
 <h2 className="text-sm font-bold text-[#15243D]">About Me</h2>
 <textarea
 rows={3}
 value={formData.bio || ''}
 onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
 placeholder="Share your academic background, core engineering strengths, and career aspirations..."
 className="w-full px-3 py-2 text-xs bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg text-[#15243D] font-medium focus:ring-2 focus:ring-[#20BDF3]/20 focus:border-[#20BDF3] outline-none leading-relaxed"
 />
 </div>

 {/* Bottom Save Bar */}
 <div className="bg-white p-3.5 sm:p-4 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
 <div className="text-xs text-[#52627A]">
 Profile updates automatically recalibrate deterministic matching against all live opportunities.
 </div>

 <button
 type="submit"
 disabled={isLoading}
 className="px-5 py-2.5 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold text-xs transition-colors flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
 >
 {isLoading ? (
 <>
 <Loader2 className="w-4 h-4 animate-spin" />
 <span>Saving Profile...</span>
 </>
 ) : (
 <>
 <Save className="w-4 h-4" />
 <span>Save Student Profile</span>
 </>
 )}
 </button>
 </div>
 </form>
 </div>
 );
};

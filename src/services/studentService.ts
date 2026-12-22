import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from '../lib/firebase';
import { sanitizeForFirestore } from '../lib/firestoreService';
import { Student, Skill } from '../types/user';
import { SkillBridgeStorage } from './storageService';

// --- Normalization & Validation Helpers ---

export function validateSkillScore(score: number): { valid: boolean; error?: string } {
 if (typeof score !== 'number' || isNaN(score)) {
 return { valid: false, error: 'Skill score must be a number.' };
 }
 if (score < 0) {
 return { valid: false, error: 'Skill score cannot be below 0.' };
 }
 if (score > 100) {
 return { valid: false, error: 'Skill score cannot exceed 100.' };
 }
 return { valid: true };
}

export function normalizeSkills(skills: Skill[], allowSelfVerification: boolean = false): Skill[] {
 if (!Array.isArray(skills)) return [];
 const map = new Map<string, Skill>();

 for (const skill of skills) {
 const trimmedName = (skill.name || '').trim();
 if (!trimmedName) continue;

 const scoreCheck = validateSkillScore(skill.score);
 if (!scoreCheck.valid) {
 throw new Error(`Invalid score for skill "${trimmedName}": ${scoreCheck.error}`);
 }

 const key = trimmedName.toLowerCase();
 map.set(key, {
 name: trimmedName,
 score: Math.round(skill.score),
 category: skill.category?.trim() || undefined,
 // IMPORTANT BUSINESS RULE: Student-entered skills are self-declared.
 // Prohibit self-verification unless explicitly authorized by verification/assessment
 verified: allowSelfVerification ? Boolean(skill.verified) : false,
 lastTested: skill.lastTested,
 });
 }

 return Array.from(map.values());
}

export function normalizeInterests(interests: string[]): string[] {
 if (!Array.isArray(interests)) return [];
 const seen = new Set<string>();
 const normalized: string[] = [];

 for (const item of interests) {
 if (typeof item !== 'string') continue;
 const trimmed = item.trim();
 if (!trimmed) continue;
 const key = trimmed.toLowerCase();
 if (!seen.has(key)) {
 seen.add(key);
 normalized.push(trimmed);
 }
 }

 return normalized;
}

export function validateOwnership(currentAuthUid: string | null | undefined, targetUid: string): boolean {
 if (!currentAuthUid || !targetUid) return false;
 return currentAuthUid === targetUid;
}

export function validateStudentProfile(profile: Partial<Student>): { valid: boolean; errors: string[] } {
 const errors: string[] = [];

 if (!profile.uid || !profile.uid.trim()) {
 errors.push('Student UID is required.');
 }

 if (!profile.fullName || !profile.fullName.trim()) {
 errors.push('Full name is required.');
 }

 if (!profile.email || !profile.email.trim()) {
 errors.push('Email is required.');
 } else {
 const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
 if (!emailRegex.test(profile.email.trim())) {
 errors.push('A valid email address is required.');
 }
 }

 if (profile.skills) {
 for (const s of profile.skills) {
 const scoreCheck = validateSkillScore(s.score);
 if (!scoreCheck.valid) {
 errors.push(`Skill "${s.name || 'unnamed'}": ${scoreCheck.error}`);
 }
 }
 }

 return {
 valid: errors.length === 0,
 errors,
 };
}

export function calculateProfileCompletion(student: Partial<Student>): number {
 let score = 0;
 if (student.fullName) score += 10;
 if (student.email) score += 10;
 if (student.degree && student.branch) score += 15;
 if (student.skills && student.skills.length >= 3) score += 20;
 if (student.projects && student.projects.length >= 1) score += 15;
 if (student.bio) score += 10;
 if (student.github || student.linkedin || student.portfolio) score += 10;
 if (student.resumeUrl || student.resumeStoragePath) score += 10;
 return Math.min(score, 100);
}

export function calculateReadinessScore(student: Partial<Student>): number {
 const skills = student.skills || [];
 if (skills.length === 0) return 0;
 const avgSkillScore =
 skills.reduce((sum, s) => sum + s.score, 0) / skills.length;

 const projectBoost = Math.min((student.projects || []).length * 5, 15);
 const expBoost = (student.experience || []).length > 0 ? 10 : 0;
 const verifiedSkillCount = skills.filter((s) => s.verified).length;
 const verifiedBoost = Math.min(verifiedSkillCount * 2, 10);

 const raw = avgSkillScore * 0.65 + projectBoost + expBoost + verifiedBoost;
 return Math.min(Math.round(raw), 100);
}

// --- Canonical Student Profile Service ---

export const StudentService = {
 /**
 * 1. Get Student Profile
 * Ensures authenticated student only accesses their own profile.
 */
 async getStudentProfile(uid: string): Promise<Student | null> {
 if (!uid || !uid.trim()) {
 throw new Error('Student UID is required.');
 }

 const currentUser = auth?.currentUser;
 if (currentUser && currentUser.uid !== uid) {
 // If student is logged in, they cannot read another student's private profile
 const tokenResult = await currentUser.getIdTokenResult().catch(() => null);
 const role = tokenResult?.claims?.role;
 if (role === 'STUDENT') {
 throw new Error("Permission denied: Cannot access another student's private profile.");
 }
 }

 if (db) {
 try {
 const studentRef = doc(db, 'students', uid);
 const snap = await Promise.race([
 getDoc(studentRef),
 new Promise<never>((_, reject) =>
 setTimeout(() => reject(new Error('Profile retrieval timed out.')), 7000)
 ),
 ]);
 if (snap.exists()) {
 return snap.data() as Student;
 }
 } catch (e: any) {
 console.warn('[StudentService] Firestore get error:', e);
 if (e?.code === 'permission-denied') {
 throw new Error('Permission denied by Firestore security rules.');
 }
 }
 }

 // Fallback to local storage cache
 return SkillBridgeStorage.getStudentById(uid) || null;
 },

 /**
 * 2. Create Student Profile
 * Uses authenticated user's UID. Validates required fields, normalizes skills & interests.
 */
 async createStudentProfile(profileData: Partial<Student>): Promise<Student> {
 const currentUser = auth?.currentUser;
 const targetUid = currentUser?.uid || profileData.uid;

 if (!targetUid || !targetUid.trim()) {
 throw new Error('Authenticated user UID is required to create a profile.');
 }

 if (currentUser && profileData.uid && currentUser.uid !== profileData.uid) {
 throw new Error('Permission denied: Cannot create profile for another user.');
 }

 const candidateProfile: Partial<Student> = {
 ...profileData,
 uid: targetUid,
 };

 const validation = validateStudentProfile(candidateProfile);
 if (!validation.valid) {
 throw new Error(`Profile validation failed: ${validation.errors.join('; ')}`);
 }

 const normalizedSkills = normalizeSkills(candidateProfile.skills || [], false);
 const normalizedInterests = normalizeInterests(candidateProfile.interests || []);

 const now = new Date().toISOString();
 const newStudent: Student = {
 uid: targetUid,
 fullName: candidateProfile.fullName!.trim(),
 email: candidateProfile.email!.trim(),
 phone: candidateProfile.phone?.trim() || '',
 institutionId: '',
 institutionName: candidateProfile.institutionName?.trim() || '',
 declaredInstitutionId: candidateProfile.declaredInstitutionId?.trim() || undefined,
 declaredInstitutionName: candidateProfile.declaredInstitutionName?.trim() || candidateProfile.institutionName?.trim() || undefined,
 registrationNumber: candidateProfile.registrationNumber?.trim() || '',
 department: candidateProfile.department?.trim() || '',
 degree: candidateProfile.degree?.trim() || '',
 branch: candidateProfile.branch?.trim() || '',
 graduationYear: candidateProfile.graduationYear || undefined,
 semester: candidateProfile.semester || undefined,
 section: candidateProfile.section?.trim() || '',
 location: candidateProfile.location?.trim() || '',
 interests: normalizedInterests,
 bio: candidateProfile.bio?.trim() || '',
 profilePhotoUrl: candidateProfile.profilePhotoUrl || '',
 skills: normalizedSkills,
 certifications: candidateProfile.certifications || [],
 projects: candidateProfile.projects || [],
 experience: candidateProfile.experience || [],
 github: candidateProfile.github?.trim() || '',
 linkedin: candidateProfile.linkedin?.trim() || '',
 portfolio: candidateProfile.portfolio?.trim() || '',
 resumeUrl: candidateProfile.resumeUrl || '',
 resumeStoragePath: candidateProfile.resumeStoragePath || '',
 readinessScore: 0,
 profileCompletion: 0,
 createdAt: now,
 updatedAt: now,
 };

 newStudent.profileCompletion = calculateProfileCompletion(newStudent);
 newStudent.readinessScore = calculateReadinessScore(newStudent);

 if (db) {
 try {
 const studentRef = doc(db, 'students', targetUid);
 await setDoc(studentRef, sanitizeForFirestore(newStudent));
 } catch (e: any) {
 console.warn('[StudentService] Firestore create error:', e);
 if (e?.code === 'permission-denied') {
 throw new Error('Permission denied by Firestore security rules.');
 }
 }
 }

 SkillBridgeStorage.saveStudent(newStudent);
 return newStudent;
 },

 /**
 * 3. Update Student Profile
 * Enforces that student can only update their own document.
 */
 async updateStudentProfile(profileData: Partial<Student>): Promise<Student> {
 const currentUser = auth?.currentUser;
 const targetUid = currentUser?.uid || profileData.uid;

 if (!targetUid || !targetUid.trim()) {
 throw new Error('Authenticated user UID is required to update profile.');
 }

 if (currentUser && profileData.uid && currentUser.uid !== profileData.uid) {
 throw new Error("Permission denied: Cannot modify another student's profile.");
 }

 const existing =
 (await this.getStudentProfile(targetUid)) || SkillBridgeStorage.getStudentById(targetUid);

 if (!existing) {
 return this.createStudentProfile({ ...profileData, uid: targetUid });
 }

 let updatedSkills = existing.skills || [];
 if (profileData.skills) {
 // Normalize skills: student-entered skills are self-declared (verified: false)
 const rawNormalized = normalizeSkills(profileData.skills, false);
 updatedSkills = rawNormalized.map((s) => {
 const prev = (existing.skills || []).find(
 (ps) => ps.name.toLowerCase() === s.name.toLowerCase()
 );
 // Preserve prior verification only if score is unchanged
 if (prev?.verified && prev.score === s.score) {
 return { ...s, verified: true };
 }
 return { ...s, verified: false };
 });
 }

 let updatedInterests = existing.interests || [];
 if (profileData.interests) {
 updatedInterests = normalizeInterests(profileData.interests);
 }

 const mergedStudent: Student = {
 ...existing,
 ...profileData,
 uid: targetUid,
 skills: updatedSkills,
 interests: updatedInterests,
 updatedAt: new Date().toISOString(),
 };

 // Strip protected fields from client modification (including verified institutional affiliation)
 delete (mergedStudent as any).institutionId;
 delete (mergedStudent as any).institutionAffiliationStatus;
 delete (mergedStudent as any).institutionVerifiedAt;
 delete (mergedStudent as any).institutionVerifiedBy;
 delete (mergedStudent as any).isVerified;
 delete (mergedStudent as any).verified;
 delete (mergedStudent as any).verifiedStatus;
 delete (mergedStudent as any).verificationBadge;
 delete (mergedStudent as any).institutionVerification;
 delete (mergedStudent as any).verifiedByInstitutionId;
 delete (mergedStudent as any).assessedSkills;
 delete (mergedStudent as any).verifiedSkills;
 delete (mergedStudent as any).verifiedSkillEvidence;
 delete (mergedStudent as any).trustedSkillScores;
 delete (mergedStudent as any).verificationAudit;

 mergedStudent.profileCompletion = calculateProfileCompletion(mergedStudent);
 mergedStudent.readinessScore = calculateReadinessScore(mergedStudent);

 if (db) {
 try {
 const studentRef = doc(db, 'students', targetUid);
 await setDoc(studentRef, sanitizeForFirestore(mergedStudent), { merge: true });
 } catch (e: any) {
 console.warn('[StudentService] Firestore update error:', e);
 if (e?.code === 'permission-denied') {
 throw new Error('Permission denied by Firestore security rules.');
 }
 }
 }

 SkillBridgeStorage.saveStudent(mergedStudent);
 return mergedStudent;
 },

 /**
 * 4. Update Student Skills
 */
 async updateStudentSkills(skills: Skill[], studentUid?: string): Promise<Student> {
 const currentUser = auth?.currentUser;
 const uid = currentUser?.uid || studentUid;
 if (!uid) {
 throw new Error('Authenticated user UID is required to update skills.');
 }
 if (currentUser && studentUid && currentUser.uid !== studentUid) {
 throw new Error("Permission denied: Cannot update another student's skills.");
 }

 return this.updateStudentProfile({ uid, skills });
 },

 /**
 * 5. Update Student Interests
 */
 async updateStudentInterests(interests: string[], studentUid?: string): Promise<Student> {
 const currentUser = auth?.currentUser;
 const uid = currentUser?.uid || studentUid;
 if (!uid) {
 throw new Error('Authenticated user UID is required to update interests.');
 }
 if (currentUser && studentUid && currentUser.uid !== studentUid) {
 throw new Error("Permission denied: Cannot update another student's interests.");
 }

 return this.updateStudentProfile({ uid, interests });
 },

 /**
 * 6. Upload Profile Photo to Firebase Storage
 * Follows storage path: students/{userId}/avatar/{fileName}
 */
 async uploadProfilePhoto(file: File, studentUid?: string): Promise<string> {
 const currentUser = auth?.currentUser;
 const uid = currentUser?.uid || studentUid;
 if (!uid) {
 throw new Error('Authenticated user UID is required to upload profile photo.');
 }
 if (currentUser && studentUid && currentUser.uid !== studentUid) {
 throw new Error('Permission denied: Cannot upload profile photo for another student.');
 }

 if (!file.type.startsWith('image/')) {
 throw new Error('File must be an image (PNG, JPG, WebP, etc.).');
 }

 if (file.size > 5 * 1024 * 1024) {
 throw new Error('Profile photo must be less than 5MB.');
 }

 let photoUrl = '';
 if (storage) {
 try {
 const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
 const storageRef = ref(storage, `students/${uid}/avatar/${Date.now()}_${cleanName}`);
 await uploadBytes(storageRef, file, { contentType: file.type });
 photoUrl = await getDownloadURL(storageRef);
 } catch (err: any) {
 console.warn('[StudentService] Firebase Storage upload notice:', err);
 }
 }

 // Offline / fallback image URL representation if storage SDK is unreachable
 if (!photoUrl) {
 photoUrl = URL.createObjectURL(file);
 }

 await this.updateStudentProfile({ uid, profilePhotoUrl: photoUrl });
 return photoUrl;
 },

 // --- Backwards Compatibility Sync Methods ---
 getCurrentStudent(): Student {
		const authUid = auth?.currentUser?.uid;
		if (authUid) {
			const existing = SkillBridgeStorage.getStudentById(authUid);
			if (existing) return existing;
		}
		const current = SkillBridgeStorage.getCurrentStudent();
		if (current && (!authUid || current.uid === authUid)) return current;

		return {
			uid: authUid || '',
			fullName: auth?.currentUser?.displayName || '',
			email: auth?.currentUser?.email || '',
			phone: '',
			institutionId: '',
			institutionName: '',
			registrationNumber: '',
			department: '',
			degree: '',
			branch: '',
			section: '',
			location: '',
			interests: [],
			bio: '',
			profilePhotoUrl: auth?.currentUser?.photoURL || '',
			skills: [],
			certifications: [],
			projects: [],
			experience: [],
			github: '',
			linkedin: '',
			portfolio: '',
			resumeUrl: '',
			readinessScore: 0,
			profileCompletion: 0,
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString(),
		};
	},

 getAllStudents(): Student[] {
 return SkillBridgeStorage.getStudents();
 },

 updateStudent(student: Student): Student {
 const updatedSkills = (student.skills || []).map((s) => ({
 ...s,
 score: Math.max(0, Math.min(100, Math.round(s.score))),
 name: s.name.trim(),
 verified: Boolean(s.verified),
 }));

 const updatedInterests = normalizeInterests(student.interests || []);

 const updated: Student = {
 ...student,
 skills: updatedSkills,
 interests: updatedInterests,
 profileCompletion: calculateProfileCompletion(student),
 readinessScore: calculateReadinessScore(student),
 updatedAt: new Date().toISOString(),
 };
 SkillBridgeStorage.saveStudent(updated);

 if (db && student.uid) {
 setDoc(doc(db, 'students', student.uid), sanitizeForFirestore(updated), { merge: true }).catch((e) => {
 console.warn('[StudentService] Background sync notice:', e);
 });
 }

 return updated;
 },

 syncSkillScores(
 studentId: string,
 skillUpdates: { skillName: string; score: number; verified?: boolean }[]
 ): Student {
 const student = SkillBridgeStorage.getStudentById(studentId);
 if (!student) throw new Error('Student not found');

 const updatedSkills = [...(student.skills || [])];

 skillUpdates.forEach((up) => {
 const idx = updatedSkills.findIndex(
 (s) => s.name.toLowerCase() === up.skillName.toLowerCase()
 );
 const validatedScore = Math.max(0, Math.min(100, Math.round(up.score)));
 if (idx >= 0) {
 updatedSkills[idx] = {
 ...updatedSkills[idx],
 score: Math.max(updatedSkills[idx].score, validatedScore),
 verified: up.verified !== undefined ? up.verified : true,
 lastTested: new Date().toISOString().split('T')[0],
 };
 } else {
 updatedSkills.push({
 name: up.skillName.trim(),
 score: validatedScore,
 verified: up.verified !== undefined ? up.verified : true,
 lastTested: new Date().toISOString().split('T')[0],
 });
 }
 });

 const updatedStudent: Student = {
 ...student,
 skills: updatedSkills,
 };

 return this.updateStudent(updatedStudent);
 },
};

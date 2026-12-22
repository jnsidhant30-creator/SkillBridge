import { auth } from '../lib/firebase';
import { AssessmentResult } from '../types/assessment';
import { Certification } from '../types/certification';
import { Project, CreateProjectInput, UpdateProjectInput } from '../types/project';
import {
 PassportAssessmentEvidence,
 PassportLearningEvidence,
 PassportSkill,
 PassportVerifiedCertification,
 PublicPassport,
 SkillVerificationStatus,
 StudentPassportSettings,
} from '../types/passport';
import { Student } from '../types/user';
import { SkillBridgeStorage } from './storageService';
import { db, app } from '../lib/firebase';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';
import { collection, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';

/**
 * Deterministic pseudo-cryptographic hash generator for academic ledger verification.
 */
function generateLedgerHash(
 studentId: string,
 fullName: string,
 institution: string,
 verifiedCertsCount: number,
 verifiedSkillsCount: number
): string {
 const payload = `SKILLBRIDGE:${studentId}:${fullName}:${institution}:${verifiedCertsCount}:${verifiedSkillsCount}`;
 let hash1 = 0x811c9dc5;
 let hash2 = 0x55555555;
 for (let i = 0; i < payload.length; i++) {
 const char = payload.charCodeAt(i);
 hash1 ^= char;
 hash1 = (hash1 * 0x01000193) >>> 0;
 hash2 ^= char;
 hash2 = (hash2 * 0x01000193 + (char << 3)) >>> 0;
 }
 const part1 = hash1.toString(16).padStart(8, '0');
 const part2 = hash2.toString(16).padStart(8, '0');
 const part3 = (hash1 ^ hash2).toString(16).padStart(8, '0');
 const part4 = ((hash1 + hash2) >>> 0).toString(16).padStart(8, '0');
 return `SB-LEDGER-${part1}${part2}${part3}${part4}`.toUpperCase();
}

export class PassportService {
 /**
 * Deterministically sanitizes student data into a public-safe passport representation.
 * STRICT PRIVACY INVARIANT:
 * Private student data (email, phone, registrationNumber, semester, section,
 * applications, careerTargets, raw exam answers, recruiter notes) is NEVER leaked.
 */
 static sanitizeStudentForPassport(
 student: Student,
 options?:
 | boolean
 | {
 certifications?: Certification[];
 assessmentResults?: AssessmentResult[];
 projects?: Project[];
 isPublic?: boolean;
 settings?: StudentPassportSettings;
 },
 _unusedProjects?: Project[]
 ): PublicPassport {
 const opts = typeof options === 'boolean' ? { isPublic: options } : options;
 const studentId = student.uid;
 const settings =
 opts?.settings || SkillBridgeStorage.getPassportSettings(studentId);
 const isPublic = opts?.isPublic !== undefined ? opts.isPublic : settings.isPublic;

 // 1. Gather all student assessment results (storage + student.assessmentHistory)
 const storedResults =
 opts?.assessmentResults ||
 SkillBridgeStorage.getAssessmentResults().filter((r) => r.studentId === studentId);
 
 const combinedResults = [...storedResults];
 const studentAny = student as any;
 if (Array.isArray(studentAny.assessmentHistory)) {
 for (const ah of studentAny.assessmentHistory) {
 if (!combinedResults.some((r) => r.id === ah.id)) {
 combinedResults.push({
 id: ah.id,
 assessmentId: ah.assessmentId,
 studentId,
 studentName: student.fullName,
 assessmentTitle: ah.assessmentTitle,
 submittedAt: ah.submittedAt,
 overallScore: ah.overallScore,
 passed: ah.passed,
 attemptNumber: 1,
 skillScores: (ah.categoryScores || []).map((cs: any) => ({
 skillName: cs.category,
 score: cs.score,
 })),
 proctoringVerification: ah.proctoringVerification,
 } as any);
 }
 }
 }

 // Build skill-to-assessment map
 const assessedSkillMap = new Map<string, { assessmentTitle: string; score: number; completedAt: string }>();
 for (const r of combinedResults) {
 if (Array.isArray(r.skillScores)) {
 for (const ss of r.skillScores) {
 const norm = ss.skillName.trim().toLowerCase();
 if (!assessedSkillMap.has(norm) || ss.score > (assessedSkillMap.get(norm)?.score || 0)) {
 assessedSkillMap.set(norm, {
 assessmentTitle: r.assessmentTitle || 'SkillBridge Proctored Assessment',
 score: ss.score,
 completedAt: r.submittedAt,
 });
 }
 }
 }

 // Check category scores or assessmentTitle match
 for (const s of student.skills || []) {
 const norm = s.name.trim().toLowerCase();
 if (
 r.assessmentTitle &&
 r.assessmentTitle.toLowerCase().includes(norm) &&
 (!assessedSkillMap.has(norm) || r.overallScore > (assessedSkillMap.get(norm)?.score || 0))
 ) {
 assessedSkillMap.set(norm, {
 assessmentTitle: r.assessmentTitle,
 score: r.overallScore,
 completedAt: r.submittedAt,
 });
 }
 }
 }

 // 2. Map Skills with strict verification semantics:
 // VERIFIED: Institutionally proctored / verified badge
 // ASSESSED: Evaluated via proctored assessment
 // SELF_DECLARED: Unverified candidate claim
 const skills: PassportSkill[] = (student.skills || []).map((s) => {
 const norm = s.name.trim().toLowerCase();
 const assessmentInfo = assessedSkillMap.get(norm);

 let status: SkillVerificationStatus = 'SELF_DECLARED';
 if (s.verified) {
 status = 'VERIFIED';
 } else if (assessmentInfo) {
 status = 'ASSESSED';
 }

 return {
 name: s.name,
 score: s.score,
 category: s.category,
 status,
 verified: !!s.verified,
 lastTested: s.lastTested || assessmentInfo?.completedAt,
 assessmentEvidence: assessmentInfo,
 };
 });

 // 3. Filter Certifications:
 // INVARIANT: ONLY certifications with verified === true or status === 'VERIFIED' appear in verified certifications.
 // SELF_DECLARED, PENDING_VERIFICATION, or REJECTED are strictly excluded.
 const allCerts =
 opts?.certifications ||
 SkillBridgeStorage.getCertifications().filter((c) => c.studentId === studentId);
 
 // Also include any certs inside student.certifications if not in global list
 const combinedCerts = [...allCerts];
 if (Array.isArray(student.certifications)) {
 for (const sc of student.certifications) {
 if (!combinedCerts.some((c) => c.id === sc.id)) {
 combinedCerts.push(sc);
 }
 }
 }

 const verifiedCertifications: PassportVerifiedCertification[] = combinedCerts
 .filter((c: any) => c.status === 'VERIFIED' || c.verified === true)
 .map((c: any) => ({
 id: c.id,
 name: c.name,
 issuingOrganization: c.issuingOrganization,
 credentialId: c.credentialId,
 issueDate: c.issueDate,
 expiryDate: c.expiryDate,
 credentialUrl: c.credentialUrl,
 verifiedAt: c.verifiedAt || c.updatedAt,
 verifiedBy: c.verifiedBy,
 status: 'VERIFIED',
 }));

 // 4. Projects:
 // Canonical projects model from projects collection, with fallback to student.projects
 let studentProjects =
 opts?.projects || SkillBridgeStorage.getStudentProjects(studentId);

 if (studentProjects.length === 0 && Array.isArray(student.projects)) {
 studentProjects = student.projects.map((sp, idx) => ({
 id: `proj-std-${studentId}-${idx}`,
 studentId,
 title: sp.title,
 description: sp.description,
 technologies: sp.technologies || [],
 githubUrl: sp.githubUrl,
 liveUrl: sp.liveUrl,
 verified: false,
 createdAt: student.createdAt || new Date().toISOString(),
 updatedAt: student.updatedAt || new Date().toISOString(),
 }));
 }

 // 5. Assessment Evidence:
 // Summaries only - strip raw exam questions/answers to prevent leakage
 const assessmentEvidence: PassportAssessmentEvidence[] = combinedResults.map((r) => ({
 id: r.id,
 assessmentId: r.assessmentId,
 assessmentTitle: r.assessmentTitle || 'Proctored Assessment',
 overallScore: r.overallScore,
 submittedAt: r.submittedAt,
 attemptNumber: r.attemptNumber,
 skillScores: (r.skillScores || []).map((ss) => ({
 skillName: ss.skillName,
 score: ss.score,
 })),
 }));

 // 6. Learning Evidence:
 // Sourced from completed learning resources
 // Invariant: isVerifiedSkill is strictly false!
 const progressList = SkillBridgeStorage.getStudentLearningProgress(studentId);
 const completedProgress = progressList.filter((p) => p.status === 'COMPLETED');
 const resources = SkillBridgeStorage.getLearningResources();
 const resourceMap = new Map(resources.map((res) => [res.id, res]));

 const learningEvidence: PassportLearningEvidence[] = completedProgress.map((p) => {
 const res = resourceMap.get(p.resourceId);
 return {
 id: `ev-lr-${p.id}`,
 resourceId: p.resourceId,
 resourceTitle: res?.title || 'Industry Competency Learning Module',
 skillName: res?.skillName || 'Technical Skill',
 provider: res?.provider || 'SkillBridge Academy',
 completedAt: p.completedAt || p.updatedAt,
 isVerifiedSkill: false, // Evidence only!
 };
 });

 if (learningEvidence.length === 0 && Array.isArray((student as any).learningCompletions)) {
 for (const lc of (student as any).learningCompletions) {
 learningEvidence.push({
 id: lc.id || `ev-lr-${lc.resourceId}`,
 resourceId: lc.resourceId,
 resourceTitle: lc.resourceTitle || 'Industry Competency Learning Module',
 skillName: lc.skillName || 'Technical Skill',
 provider: lc.provider || 'SkillBridge Academy',
 completedAt: lc.completedAt || new Date().toISOString(),
 isVerifiedSkill: false,
 });
 }
 }

 const nowIso = new Date().toISOString();
 const ledgerHash = generateLedgerHash(
 studentId,
 student.fullName,
 student.institutionName || 'Accredited Institution',
 verifiedCertifications.length,
 skills.filter((s) => s.verified).length
 );

 return {
 id: studentId,
 studentId,
 fullName: student.fullName,
 headline: settings.customHeadline || student.bio || `${student.degree || 'B.Tech'} candidate in ${student.branch || 'Engineering'}`,
 bio: settings.customBio || student.bio,
 institutionName: student.institutionName || 'Accredited University Partner',
 degree: student.degree || 'Bachelor of Technology',
 branch: student.branch || 'Computer Science & Engineering',
 graduationYear: student.graduationYear,
 profilePhotoUrl: student.profilePhotoUrl,
 isPublic: isPublic !== false,
 skills,
 verifiedCertifications,
 projects: settings.showProjects ? studentProjects : [],
 assessmentEvidence: settings.showAssessments ? assessmentEvidence : [],
 learningEvidence: settings.showLearning ? learningEvidence : [],
 readinessScore: student.readinessScore || 0,
 ledgerHash,
 publishedAt: nowIso,
 updatedAt: nowIso,
 };
 }

 /**
 * Publishes or re-publishes a student's public skill passport.
 * Writes to publicPassports/{studentId}.
 */
  static async publishPublicPassport(
    studentId: string,
    isPublic: boolean = true
  ): Promise<PublicPassport> {
    if (!isUnitTestFixtureMode()) {
      if (!auth?.currentUser) {
        throw new Error('Authentication required to publish public passport.');
      }
      const functions = getFunctions();
      const fn = httpsCallable<
        { isPublic: boolean },
        { success: boolean; passportId: string; passport: PublicPassport }
      >(functions, 'publishPublicPassport');
      const result = await fn({ isPublic });
      return result.data.passport;
    }

    const student = SkillBridgeStorage.getStudentById(studentId);
    if (!student) {
      throw new Error(`Student ${studentId} not found`);
    }

    // Save visibility setting
    const settings = SkillBridgeStorage.getPassportSettings(studentId);
    settings.isPublic = isPublic;
    SkillBridgeStorage.savePassportSettings(studentId, settings);

    // Generate sanitized passport
    const sanitized = this.sanitizeStudentForPassport(student, { isPublic, settings });
    SkillBridgeStorage.savePublicPassport(sanitized);

    return sanitized;
  }

 /**
 * Retrieves public passport data for a student.
 * If isPublic is false, public access is rejected (returns null).
 */
 static async getPublicPassport(studentId: string): Promise<PublicPassport | null> {
 if (!isUnitTestFixtureMode()) {
 if (!db) return null;
 const snap = await getDoc(doc(db, 'publicPassports', studentId));
 if (!snap.exists()) return null;
 const passport = snap.data() as PublicPassport;
 return passport.isPublic ? passport : null;
 }

 // Unit-test fixture mode
 let passport = SkillBridgeStorage.getPublicPassport(studentId);
 if (!passport) {
 const student = SkillBridgeStorage.getStudentById(studentId);
 if (student) {
 passport = this.sanitizeStudentForPassport(student);
 SkillBridgeStorage.savePublicPassport(passport);
 }
 }
 if (!passport || !passport.isPublic) return null;
 return passport;
 }

 /**
 * Retrieves full private passport management state for the student owner.
 */
 static async getMyPassport(studentId: string): Promise<{
 student: Student;
 settings: StudentPassportSettings;
 publicPassport: PublicPassport | null;
 projects: Project[];
 verifiedCertifications: PassportVerifiedCertification[];
 }> {
 if (!isUnitTestFixtureMode()) {
 if (!db) throw new Error('Firestore unavailable: Unable to load passport.');
 const [stuSnap, passSnap, projSnap, certSnap] = await Promise.all([
 getDoc(doc(db, 'students', studentId)),
 getDoc(doc(db, 'publicPassports', studentId)),
 getDocs(query(collection(db, 'projects'), where('studentId', '==', studentId), limit(50))),
 getDocs(
 query(
 collection(db, 'certifications'),
 where('studentId', '==', studentId),
 where('status', '==', 'VERIFIED'),
 limit(50)
 )
 ),
 ]);
 if (!stuSnap.exists()) {
 throw new Error(`Student ${studentId} not found`);
 }
 const student = stuSnap.data() as Student;
 const publicPassport = passSnap.exists() ? (passSnap.data() as PublicPassport) : null;
 const projects = projSnap.docs.map((d) => d.data() as Project);
 const certs = certSnap.docs.map((d) => d.data() as any);
 const verifiedCertifications: PassportVerifiedCertification[] = certs.map((c) => ({
 id: c.id,
 name: c.name,
 issuingOrganization: c.issuingOrganization,
 credentialId: c.credentialId,
 issueDate: c.issueDate,
 expiryDate: c.expiryDate,
 credentialUrl: c.credentialUrl,
 verifiedAt: c.verifiedAt || c.updatedAt,
 verifiedBy: c.verifiedBy,
 status: 'VERIFIED',
 }));
 const settings: StudentPassportSettings = {
 ...SkillBridgeStorage.getPassportSettings(studentId),
 isPublic: publicPassport ? Boolean(publicPassport.isPublic) : false,
 };
 return { student, settings, publicPassport, projects, verifiedCertifications };
 }

 const student = SkillBridgeStorage.getStudentById(studentId);
 if (!student) {
 throw new Error(`Student ${studentId} not found`);
 }

 const settings = SkillBridgeStorage.getPassportSettings(studentId);
 let publicPassport = SkillBridgeStorage.getPublicPassport(studentId) || null;

 if (!publicPassport) {
 publicPassport = this.sanitizeStudentForPassport(student, { settings });
 SkillBridgeStorage.savePublicPassport(publicPassport);
 }

 const projects = SkillBridgeStorage.getStudentProjects(studentId);
 const certs = SkillBridgeStorage.getCertifications().filter(
 (c) => c.studentId === studentId && c.status === 'VERIFIED'
 );
 const verifiedCertifications: PassportVerifiedCertification[] = certs.map((c) => ({
 id: c.id,
 name: c.name,
 issuingOrganization: c.issuingOrganization,
 credentialId: c.credentialId,
 issueDate: c.issueDate,
 expiryDate: c.expiryDate,
 credentialUrl: c.credentialUrl,
 verifiedAt: c.verifiedAt || c.updatedAt,
 verifiedBy: c.verifiedBy,
 status: 'VERIFIED',
 }));

 return {
 student,
 settings,
 publicPassport,
 projects,
 verifiedCertifications,
 };
 }

 /**
 * Updates privacy visibility for a student's public passport.
 */
 static async updatePassportVisibility(
 studentId: string,
 isPublic: boolean,
 studentOverride?: Student
 ): Promise<boolean> {
 if (!isUnitTestFixtureMode()) {
 await this.publishPublicPassport(studentId, isPublic);
 return true;
 }

 const settings = SkillBridgeStorage.getPassportSettings(studentId);
 settings.isPublic = isPublic;
 SkillBridgeStorage.savePassportSettings(studentId, settings);

 if (studentOverride) {
 const sanitized = this.sanitizeStudentForPassport(studentOverride, { isPublic });
 SkillBridgeStorage.savePublicPassport(sanitized);
 } else {
 const passport = SkillBridgeStorage.getPublicPassport(studentId);
 if (passport) {
 passport.isPublic = isPublic;
 passport.updatedAt = new Date().toISOString();
 SkillBridgeStorage.savePublicPassport(passport);
 } else {
 await this.publishPublicPassport(studentId, isPublic);
 }
 }

 return true;
 }

 /**
 * Alias for updatePassportVisibility
 */
 static async setPassportVisibility(
 studentId: string,
 isPublic: boolean,
 studentOverride?: Student
 ): Promise<boolean> {
 return this.updatePassportVisibility(studentId, isPublic, studentOverride);
 }

 /**
 * Updates detailed visibility settings for different sections of the passport.
 */
 static async updatePassportSettings(
 studentId: string,
 updates: Partial<StudentPassportSettings>
 ): Promise<StudentPassportSettings> {
 const current = SkillBridgeStorage.getPassportSettings(studentId);
 const updated: StudentPassportSettings = {
 ...current,
 ...updates,
 updatedAt: new Date().toISOString(),
 };
 SkillBridgeStorage.savePassportSettings(studentId, updated);

 // Refresh public passport
 await this.publishPublicPassport(studentId, updated.isPublic);
 return updated;
 }

 // --- Canonical Project Operations (projects/{projectId}) ---

 static async getStudentProjects(studentId: string): Promise<Project[]> {
 return SkillBridgeStorage.getStudentProjects(studentId);
 }

 static async createProject(
 studentId: string,
 input: CreateProjectInput
 ): Promise<Project> {
 const newProject: Project = {
 id: `proj-${studentId}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
 studentId,
 title: input.title.trim(),
 description: input.description.trim(),
 technologies: input.technologies || [],
 githubUrl: input.githubUrl?.trim() || undefined,
 liveUrl: input.liveUrl?.trim() || undefined,
 mediaUrls: input.mediaUrls || [],
 verified: false, // Students cannot self-verify!
 createdAt: new Date().toISOString(),
 updatedAt: new Date().toISOString(),
 };

 SkillBridgeStorage.saveProject(newProject);

 // Re-publish passport to reflect updated projects
 const settings = SkillBridgeStorage.getPassportSettings(studentId);
 if (settings.isPublic) {
 await this.publishPublicPassport(studentId, true);
 }

 return newProject;
 }

 static async updateProject(
 projectId: string,
 studentIdOrInput: string | UpdateProjectInput,
 possibleInput?: UpdateProjectInput
 ): Promise<Project> {
 let studentId: string | undefined;
 let input: UpdateProjectInput;

 if (typeof studentIdOrInput === 'string') {
 studentId = studentIdOrInput;
 input = possibleInput || {};
 } else {
 input = studentIdOrInput;
 }

 const allProjects = SkillBridgeStorage.getProjects();
 const existing = allProjects.find((p) => p.id === projectId);
 if (!existing) {
 throw new Error(`Project ${projectId} not found or unauthorized`);
 }

 if (studentId && existing.studentId !== studentId) {
 throw new Error(`Project ${projectId} not found or unauthorized`);
 }

 const updated: Project = {
 ...existing,
 title: input.title !== undefined ? input.title.trim() : existing.title,
 description: input.description !== undefined ? input.description.trim() : existing.description,
 technologies: input.technologies !== undefined ? input.technologies : existing.technologies,
 githubUrl: input.githubUrl !== undefined ? input.githubUrl.trim() : existing.githubUrl,
 liveUrl: input.liveUrl !== undefined ? input.liveUrl.trim() : existing.liveUrl,
 mediaUrls: input.mediaUrls !== undefined ? input.mediaUrls : existing.mediaUrls,
 // INVARIANT: Student cannot modify verified, verifiedBy, or verifiedAt
 verified: existing.verified,
 verifiedBy: existing.verifiedBy,
 verifiedAt: existing.verifiedAt,
 updatedAt: new Date().toISOString(),
 };

 SkillBridgeStorage.saveProject(updated);

 // Sync with public passport
 const settings = SkillBridgeStorage.getPassportSettings(existing.studentId);
 if (settings.isPublic) {
 await this.publishPublicPassport(existing.studentId, true);
 }

 return updated;
 }

 static async deleteProject(projectId: string, studentId?: string): Promise<boolean> {
 const allProjects = SkillBridgeStorage.getProjects();
 const existing = allProjects.find((p) => p.id === projectId);
 if (!existing) {
 throw new Error(`Project ${projectId} not found or unauthorized`);
 }

 if (studentId && existing.studentId !== studentId) {
 throw new Error(`Project ${projectId} not found or unauthorized`);
 }

 SkillBridgeStorage.deleteProject(projectId);

 // Sync with public passport
 const settings = SkillBridgeStorage.getPassportSettings(existing.studentId);
 if (settings.isPublic) {
 await this.publishPublicPassport(existing.studentId, true);
 }

 return true;
 }

 /**
 * Institutional project verification:
 * Only institutions can verify student projects.
 */
 static async verifyProjectAuthoritative(
 projectId: string,
 institutionId: string,
 verifierName: string = 'Institution Project Review Board'
 ): Promise<Project> {
 const projects = SkillBridgeStorage.getProjects();
 const existing = projects.find((p) => p.id === projectId);
 if (!existing) {
 throw new Error(`Project ${projectId} not found`);
 }

 const updated: Project = {
 ...existing,
 verified: true,
 verifiedBy: `${verifierName} (${institutionId})`,
 verifiedAt: new Date().toISOString(),
 updatedAt: new Date().toISOString(),
 };

 SkillBridgeStorage.saveProject(updated);

 // Re-publish student's passport
 await this.publishPublicPassport(existing.studentId, true);

 return updated;
 }
}

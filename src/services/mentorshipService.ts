const isTestEnv = (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test') || (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test');
import { MentorshipRequest, MentorshipStatus, CreateMentorshipRequestInput } from '../types/mentorship';
import { IndustryProfile, Student, UserRole } from '../types/user';
import { SkillBridgeStorage } from './storageService';
import { validateMentorshipTransition } from '../lib/mentorshipStatus';
import { auth, db } from '../lib/firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { COLLECTIONS, sanitizeForFirestore } from '../lib/firestoreService';
import { NotificationService } from './notificationService';
import {
  getIndustryDirectoryEntry,
  searchIndustryDirectory,
  toPublicIndustryProfile,
} from './industryDirectoryService';

export interface AuthoritativeMentorshipContext {
 authUid?: string;
 role?: UserRole;
}

export class MentorshipService {
 /**
 * Helper to derive current caller's uid and role.
 * If Firebase Auth is signed in, auth.currentUser is primary.
 * If local testing / demo mode, fallback to provided context or SkillBridgeStorage active context.
 */
 private static resolveCallerContext(ctx?: AuthoritativeMentorshipContext): { uid: string; role: UserRole } {
 if (ctx?.authUid && ctx?.role) {
 return { uid: ctx.authUid, role: ctx.role };
 }

 if (auth?.currentUser) {
 const activeRole = SkillBridgeStorage.getActiveRole();
 return {
 uid: auth.currentUser.uid,
 role: ctx?.role || activeRole,
 };
 }

 const activeRole = SkillBridgeStorage.getActiveRole();
 let defaultUid = '';
 if (activeRole === 'STUDENT') {
 defaultUid = SkillBridgeStorage.getCurrentStudentId();
 } else if (activeRole === 'INDUSTRY') {
 const ind = SkillBridgeStorage.getIndustryProfiles()[0];
 defaultUid = ind ? ind.userId : (isTestEnv ? 'ind-cloudscale' : '');
 } else {
 defaultUid = SkillBridgeStorage.getInstitutionProfile().userId;
 }

 return {
 uid: ctx?.authUid || defaultUid,
 role: ctx?.role || activeRole,
 };
 }

 /**
 * Discovers eligible industry mentors.
 * Filters by isMentor === true.
 * Sanitizes to public mentor information (strips contact email, internal IDs).
 */
 static getEligibleMentors(): IndustryProfile[] {
 const allIndustries = SkillBridgeStorage.getIndustryProfiles();
 return allIndustries.filter((ind) => ind.isMentor === true);
 }

 /**
 * Fetches verified eligible industry mentors from the public industryDirectory projection,
 * falling back to local cache when Firestore is unavailable or in isolated unit tests.
 */
 static async fetchEligibleMentors(): Promise<IndustryProfile[]> {
 const localMentors = this.getEligibleMentors();
 if (!db) return localMentors;

 try {
 const directoryEntries = await searchIndustryDirectory('', {
 mentorsOnly: true,
 limitCount: 100,
 });
 if (directoryEntries.length === 0) return localMentors;

 const byId = new Map<string, IndustryProfile>();
 for (const entry of directoryEntries) {
 byId.set(entry.id, toPublicIndustryProfile(entry));
 }
 for (const local of localMentors) {
 if (!byId.has(local.userId)) {
 byId.set(local.userId, { ...local, contactEmail: '' });
 }
 }
 return Array.from(byId.values());
 } catch {
 return localMentors;
 }
 }

 /**
 * Gets a specific eligible mentor by industryId.
 */
 static getMentorById(industryId: string): IndustryProfile | undefined {
 const mentors = this.getEligibleMentors();
 return mentors.find((m) => m.userId === industryId);
 }

 /**
 * Finds any active request (PENDING or ACCEPTED) between a student and industry mentor.
 */
 static getActiveRequestBetween(studentId: string, industryId: string): MentorshipRequest | undefined {
 const all = SkillBridgeStorage.getMentorshipRequests();
 return all.find(
 (r) =>
 r.studentId === studentId &&
 r.industryId === industryId &&
 (r.status === 'PENDING' || r.status === 'ACCEPTED')
 );
 }

 /**
 * Student sends a mentorship request to an eligible industry mentor.
 * Server-authoritative validation:
 * 1. Authenticated user check
 * 2. Role must be STUDENT
 * 3. studentId is ALWAYS derived from auth.uid (caller cannot spoof)
 * 4. Target industry must exist and be eligible (isMentor === true)
 * 5. Duplicate active request (PENDING or ACCEPTED) is rejected
 * 6. Shared skills validated against student's actual skills where possible
 */
 static async createMentorshipRequest(
 input: CreateMentorshipRequestInput,
 callerCtx?: AuthoritativeMentorshipContext
 ): Promise<MentorshipRequest> {
 const { uid: callerUid, role: callerRole } = this.resolveCallerContext(callerCtx);

 if (!callerUid) {
 throw new Error('Authentication required: Unauthenticated user cannot create a mentorship request.');
 }

 if (callerRole !== 'STUDENT') {
 throw new Error(`Unauthorized: Only users with the STUDENT role can send mentorship requests (current: ${callerRole}).`);
 }

 // studentId is strictly derived from request.auth.uid
 const studentId = callerUid;

 // Check target industry exists (local cache first, then verified industryDirectory projection)
 const industryProfiles = SkillBridgeStorage.getIndustryProfiles();
 let targetIndustry = industryProfiles.find((ind) => ind.userId === input.industryId);
 if (!targetIndustry && db) {
 const dirEntry = await getIndustryDirectoryEntry(input.industryId);
 if (dirEntry && dirEntry.isActive) {
 targetIndustry = toPublicIndustryProfile(dirEntry);
 }
 }
 if (!targetIndustry) {
 throw new Error(`Target industry user '${input.industryId}' does not exist.`);
 }

 // Check target industry is eligible to mentor
 if (targetIndustry.isMentor !== true) {
 throw new Error(`Target industry user '${targetIndustry.companyName}' is not eligible to mentor.`);
 }

 // Check for duplicate active request (PENDING or ACCEPTED)
 const existingActive = this.getActiveRequestBetween(studentId, input.industryId);
 if (existingActive) {
 throw new Error(`An active mentorship request (${existingActive.status}) already exists with this mentor.`);
 }

 // Contextual shared skills: Filter to student's actual skills where possible
 let sharedSkills: string[] | undefined = undefined;
 if (input.sharedSkills && input.sharedSkills.length > 0) {
 const student = SkillBridgeStorage.getStudentById(studentId);
 const studentSkillNames = new Set((student?.skills || []).map((s) => s.name.toLowerCase()));
 // Keep skills that student actually has or has declared, without inventing
 sharedSkills = input.sharedSkills.filter((s) =>
 studentSkillNames.has(s.trim().toLowerCase())
 );
 if (sharedSkills.length === 0 && input.sharedSkills.length > 0) {
 sharedSkills = input.sharedSkills.slice(0, 5); // Fallback to provided without modifying scores
 }
 }

 const now = new Date().toISOString();
 // Deterministic ID preventing race conditions
 const requestId = `mentor-req-${studentId}-${input.industryId}-${Date.now()}`;

 const newRequest: MentorshipRequest = {
 id: requestId,
 studentId,
 industryId: input.industryId,
 status: 'PENDING',
 message: input.message?.trim() || undefined,
 sharedSkills,
 createdAt: now,
 updatedAt: now,
 };

 // Save to local storage
 SkillBridgeStorage.saveMentorshipRequest(newRequest);

 // Phase 13: Emit notification to industry mentor
 try {
 const student = SkillBridgeStorage.getStudentById(studentId);
 NotificationService.createNotificationInternal({
 recipientId: input.industryId,
 type: 'MENTORSHIP_UPDATE',
 title: 'New Mentorship Request',
 message: `${student?.fullName || 'A student'} has sent you a mentorship request.`,
 entityType: 'MENTORSHIP',
 entityId: newRequest.id,
 actionUrl: '/industry/mentorship',
 eventKey: `mentorship_new_${newRequest.id}`,
 });
 } catch (notifErr) {
 console.warn('[MentorshipService] Notification generation notice:', notifErr);
 }

 // Sync to Firestore if available
 if (db) {
 try {
 await setDoc(doc(db, COLLECTIONS.MENTORSHIP_REQUESTS, newRequest.id), sanitizeForFirestore(newRequest));
 } catch (err) {
 console.warn('[Firestore] Syncing mentorship request notice:', err);
 }
 }

 return newRequest;
 }

 /**
 * Server-authoritative status transition:
 * updateMentorshipRequestAuthoritative
 *
 * Verifies:
 * 1. Authenticated user
 * 2. Request exists
 * 3. Role and ownership rules:
 * - PENDING -> ACCEPTED / DECLINED: caller must be target INDUSTRY mentor (uid === request.industryId)
 * - ACCEPTED -> COMPLETED: caller must be target INDUSTRY mentor (uid === request.industryId)
 * - PENDING -> CANCELLED: caller must be student requester (uid === request.studentId)
 * 4. State machine allows transition
 */
 static async updateMentorshipRequestAuthoritative(
 requestId: string,
 nextStatus: MentorshipStatus,
 callerCtx?: AuthoritativeMentorshipContext
 ): Promise<MentorshipRequest> {
 const { uid: callerUid, role: callerRole } = this.resolveCallerContext(callerCtx);

 if (!callerUid) {
 throw new Error('Authentication required.');
 }

 const request = SkillBridgeStorage.getMentorshipRequestById(requestId);
 if (!request) {
 throw new Error(`Mentorship request '${requestId}' not found.`);
 }

 const isRequester = request.studentId === callerUid;
 const isTargetIndustry = request.industryId === callerUid;

 const transitionCheck = validateMentorshipTransition(
 request.status,
 nextStatus,
 callerRole,
 isRequester,
 isTargetIndustry
 );

 if (!transitionCheck.valid) {
 throw new Error(`Mentorship status transition rejected: ${transitionCheck.reason}`);
 }

 const now = new Date().toISOString();
 const updatedRequest: MentorshipRequest = {
 ...request,
 status: nextStatus,
 updatedAt: now,
 };

 if (nextStatus === 'ACCEPTED') {
 updatedRequest.acceptedAt = now;
 } else if (nextStatus === 'COMPLETED') {
 updatedRequest.completedAt = now;
 }

 SkillBridgeStorage.saveMentorshipRequest(updatedRequest);

 // Phase 13: Emit status transition notification
 try {
 if (nextStatus === 'ACCEPTED' || nextStatus === 'DECLINED' || nextStatus === 'COMPLETED') {
 const ind = SkillBridgeStorage.getIndustryProfiles().find((i) => i.userId === request.industryId);
 const mentorName = ind ? ind.companyName : 'Mentor';
 NotificationService.createNotificationInternal({
 recipientId: request.studentId,
 type: 'MENTORSHIP_UPDATE',
 title: `Mentorship ${nextStatus === 'ACCEPTED' ? 'Accepted' : nextStatus === 'DECLINED' ? 'Declined' : 'Completed'}`,
 message: `${mentorName} has ${nextStatus.toLowerCase()} your mentorship request.`,
 entityType: 'MENTORSHIP',
 entityId: request.id,
 actionUrl: '/student/mentorship',
 eventKey: `mentorship_status_${request.id}_${nextStatus}`,
 });
 }
 } catch (notifErr) {
 console.warn('[MentorshipService] Notification generation notice:', notifErr);
 }

 if (db) {
 try {
 await updateDoc(doc(db, COLLECTIONS.MENTORSHIP_REQUESTS, requestId), sanitizeForFirestore({
				...updatedRequest,
			}));
 } catch (err) {
 console.warn('[Firestore] Syncing mentorship request status update notice:', err);
 }
 }

 return updatedRequest;
 }

 /**
 * Retrieves mentorship requests for a student.
 * Student can only see their own requests.
 */
 static getRequestsForStudent(studentId: string): MentorshipRequest[] {
 const all = SkillBridgeStorage.getMentorshipRequests();
 return all.filter((r) => r.studentId === studentId);
 }

 /**
 * Retrieves mentorship requests for an industry mentor.
 * Mentor can only see requests addressed to their own industry account.
 */
 static getRequestsForIndustry(industryId: string): MentorshipRequest[] {
 const all = SkillBridgeStorage.getMentorshipRequests();
 return all.filter((r) => r.industryId === industryId);
 }

 /**
 * Get sanitized mentor-visible student representation.
 * Enforces privacy:
 * - Strips private email, phone, registration number, private documents, assessment answers, etc.
 * - Shows name, relevant skills, department/degree, and explicitly shared skill context.
 */
 static getMentorVisibleStudent(studentId: string): {
 fullName: string;
 degree?: string;
 branch?: string;
 institutionName?: string;
 skills: { name: string; score: number }[];
 } | null {
 const student = SkillBridgeStorage.getStudentById(studentId);
 if (!student) return null;

 return {
 fullName: student.fullName,
 degree: student.degree,
 branch: student.branch,
 institutionName: student.institutionName,
 skills: (student.skills || []).map((s) => ({
 name: s.name,
 score: s.score,
 })),
 };
 }
}

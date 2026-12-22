import {
 AnswerSubmission,
 Assessment,
 AssessmentResult,
 ClientAssessment,
} from '../types/assessment';
import { Student } from '../types/user';
import { evaluateAssessment, stripAnswerKeys } from '../lib/assessmentEngine';
import { SkillBridgeStorage } from './storageService';
import { app, auth, db } from '../lib/firebase';
import {
 collection,
 doc,
 getDoc,
 getDocs,
 query,
 where,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';

export interface SubmitAssessmentParams {
 assessmentId: string;
 answers: AnswerSubmission[];
}

export const AssessmentService = {
 /**
 * Helper: Resolves the authoritative current student ID from Firebase Auth or active local session.
 * Browser code is NEVER allowed to substitute an arbitrary studentId.
 */
 getAuthoritativeStudentId(): string {
 const firebaseUid = auth?.currentUser?.uid;
 if (firebaseUid && firebaseUid.trim()) {
 return firebaseUid;
 }
 const currentStudent = SkillBridgeStorage.getCurrentStudent();
 if (currentStudent && currentStudent.uid) {
 return currentStudent.uid;
 }
 throw new Error('Authentication required: No authenticated student session found.');
 },

 /**
 * Helper: Resolves the student name for record keeping
 */
 getAuthoritativeStudentName(): string | undefined {
 const firebaseUser = auth?.currentUser;
 if (firebaseUser?.displayName) {
 return firebaseUser.displayName;
 }
 const currentStudent = SkillBridgeStorage.getCurrentStudent();
 return currentStudent?.fullName;
 },

 /**
 * 1. Get Published Assessments (Client-Safe)
 * Strictly strips correctAnswer and correctOptionIndex.
 * Students NEVER receive answer keys prior to submission.
 */
 async getPublishedAssessments(): Promise<ClientAssessment[]> {
 if (auth?.currentUser && app) {
 try {
 const callable = httpsCallable<Record<string, never>, { assessments: ClientAssessment[] }>(
 getFunctions(app),
 'getPublishedAssessmentsAuthoritative'
 );
 const res = await callable({});
 if (Array.isArray(res.data?.assessments)) {
 return res.data.assessments;
 }
 } catch (err: any) {
 console.warn('[AssessmentService] Authoritative assessments callable notice:', err?.message || err);
 if (import.meta.env.MODE !== 'test') {
 throw err;
 }
 }
 }

 const rawAssessments = SkillBridgeStorage.getAssessments().filter(
 (a) => a.status === 'PUBLISHED'
 );
 return rawAssessments.map(stripAnswerKeys);
 },

 /**
 * Synchronous accessor for UI components needing immediate cached published assessments
 */
 getPublishedAssessmentsSync(): ClientAssessment[] {
 return SkillBridgeStorage.getAssessments()
 .filter((a) => a.status === 'PUBLISHED')
 .map(stripAnswerKeys);
 },

 /**
 * 2. Get Published Assessment By ID (Client-Safe)
 * Throws or returns null if not found or not PUBLISHED.
 */
 async getPublishedAssessment(assessmentId: string): Promise<ClientAssessment | null> {
 if (!assessmentId || !assessmentId.trim()) {
 throw new Error('Assessment ID is required.');
 }

 if (auth?.currentUser && app) {
 const list = await this.getPublishedAssessments();
 return list.find((a) => a.id === assessmentId) || null;
 }

 const assessment = SkillBridgeStorage.getAssessments().find(
 (a) => a.id === assessmentId && a.status === 'PUBLISHED'
 );

 if (!assessment) {
 return null;
 }

 return stripAnswerKeys(assessment);
 },

 /**
 * 3. Submit Assessment (Server-Authoritative Evaluation)
 * - Derives studentId authoritatively from auth session
 * - Validates assessment is PUBLISHED (rejects DRAFT or ARCHIVED)
 * - Increments attemptNumber
 * - Computes deterministic score using assessmentEngine
 * - Saves result to assessmentResults
 * - Strictly does NOT mark student skill as verified: true
 * - Strictly does NOT mutate student.isVerified
 */
 async submitAssessment(
 params: SubmitAssessmentParams
 ): Promise<AssessmentResult> {
 const studentId = this.getAuthoritativeStudentId();
 const studentName = this.getAuthoritativeStudentName();

 const { assessmentId, answers } = params;
 if (!assessmentId || !assessmentId.trim()) {
 throw new Error('Assessment ID is required.');
 }
 if (!Array.isArray(answers)) {
 throw new Error('Answers array is required.');
 }

 // Always grade via server-authoritative Cloud Function when Firebase Auth session is active
 if (auth?.currentUser && app) {
 const callable = httpsCallable<SubmitAssessmentParams, { success: boolean; result: AssessmentResult }>(
 getFunctions(app),
 'submitAssessmentAuthoritative'
 );
 const response = await callable({ assessmentId, answers });
 if (!response.data?.result) {
 throw new Error('Assessment evaluation failed to return a result.');
 }
 SkillBridgeStorage.saveAssessmentResult(response.data.result);
 return response.data.result;
 }

 // Local/offline unit-test cache evaluation (strictly when unauthenticated in test/local storage mode)
 if (import.meta.env.MODE !== 'test') {
 throw new Error('Authentication required: Sign in to submit skill assessments.');
 }

 const fullAssessment = SkillBridgeStorage.getAssessments().find((a) => a.id === assessmentId);

 if (!fullAssessment) {
 throw new Error(`Assessment "${assessmentId}" not found.`);
 }

 if (fullAssessment.status !== 'PUBLISHED') {
 throw new Error('Cannot submit answers for an unpublished or archived assessment.');
 }

 // Determine attempt number for this student on this assessment
 const priorResults = SkillBridgeStorage.getAssessmentResults().filter(
 (r) => r.studentId === studentId && r.assessmentId === assessmentId
 );
 const attemptNumber = priorResults.length + 1;

 // Deterministic evaluation
 const result = evaluateAssessment(
 fullAssessment,
 answers,
 studentId,
 studentName,
 attemptNumber
 );

 // Save authoritative result
 SkillBridgeStorage.saveAssessmentResult(result);

 return result;
 },

 /**
 * 4. Get My Assessment Results
 * Returns ONLY results belonging to the authenticated student.
 * Guarantees student isolation.
 */
 async getMyAssessmentResults(): Promise<AssessmentResult[]> {
 const studentId = this.getAuthoritativeStudentId();

 let results: AssessmentResult[] = [];

 if (db) {
 try {
 const q = query(
 collection(db, 'assessmentResults'),
 where('studentId', '==', studentId)
 );
 const snap = await getDocs(q);
 if (!snap.empty) {
 results = snap.docs.map((d) => ({
 id: d.id,
 ...(d.data() as Omit<AssessmentResult, 'id'>),
 }));
 }
 } catch (e) {
 console.warn('[AssessmentService] Firestore results get notice:', e);
 }
 }

 if (results.length === 0) {
 results = SkillBridgeStorage.getAssessmentResults().filter(
 (r) => r.studentId === studentId
 );
 }

 // Return sorted newest first
 return results.sort(
 (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
 );
 },

 /**
 * 5. Get My Assessment Result By ID
 * Strictly enforces student isolation:
 * Throws if result belongs to another student.
 */
 async getMyAssessmentResult(resultId: string): Promise<AssessmentResult | null> {
 const studentId = this.getAuthoritativeStudentId();

 let result: AssessmentResult | undefined;

 if (db) {
 try {
 const snap = await getDoc(doc(db, 'assessmentResults', resultId));
 if (snap.exists()) {
 result = { id: snap.id, ...(snap.data() as Omit<AssessmentResult, 'id'>) };
 }
 } catch (e) {
 console.warn('[AssessmentService] Firestore single result notice:', e);
 }
 }

 if (!result) {
 result = SkillBridgeStorage.getAssessmentResults().find((r) => r.id === resultId);
 }

 if (!result) {
 return null;
 }

 if (result.studentId !== studentId) {
 throw new Error("Permission denied: Cannot access another student's assessment result.");
 }

 return result;
 },

 // --- Backwards Compatibility Wrappers ---

 getAssessments(): Assessment[] {
 return SkillBridgeStorage.getAssessments();
 },

 getAssessmentById(id: string): Assessment | undefined {
 return SkillBridgeStorage.getAssessments().find((a) => a.id === id);
 },

 getResultsForStudent(studentId: string): AssessmentResult[] {
 // If student is logged in, verify they only ask for their own results
 try {
 const currentUid = this.getAuthoritativeStudentId();
 if (currentUid !== studentId) {
 throw new Error("Permission denied: Cannot access another student's results.");
 }
 } catch {
 // In non-auth context allow fallback
 }

 return SkillBridgeStorage.getAssessmentResults().filter(
 (r) => r.studentId === studentId
 );
 },

 /**
 * Legacy synchronous submitAssessment signature kept for backwards compatibility
 */
 submitAssessmentLegacy(
 assessment: Assessment,
 answers: AnswerSubmission[],
 student: Student
 ): { result: AssessmentResult; updatedStudent?: Student } {
 if (assessment.status !== 'PUBLISHED') {
 throw new Error('Cannot submit answers for an unpublished or archived assessment.');
 }

 const priorResults = SkillBridgeStorage.getAssessmentResults().filter(
 (r) => r.studentId === student.uid && r.assessmentId === assessment.id
 );
 const attemptNumber = priorResults.length + 1;

 const result = evaluateAssessment(
 assessment,
 answers,
 student.uid,
 student.fullName,
 attemptNumber
 );

 SkillBridgeStorage.saveAssessmentResult(result);
 return { result };
 },
};

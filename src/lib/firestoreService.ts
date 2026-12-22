import {
 collection,
 doc,
 getDocs,
 getDoc,
 setDoc,
 updateDoc,
 deleteDoc,
 onSnapshot,
 query,
 where,
 orderBy,
 limit,
 Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { Application } from '../types/application';
import { Assessment, AssessmentResult } from '../types/assessment';
import { Certification } from '../types/certification';
import { Opportunity, normalizeOpportunity } from '../types/opportunity';
import { Placement } from '../types/placement';
import { Student } from '../types/user';

/**
 * Recursively removes undefined fields from an object or array to prevent
 * Firestore 'Unsupported field value: undefined' errors when saving documents.
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }
  if (Array.isArray(data)) {
    return data
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof data === 'object') {
    if (data instanceof Date || (data as any)?._methodName || (data as any)?.toMillis) {
      return data;
    }
    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        sanitized[key] = sanitizeForFirestore(value);
      }
    }
    return sanitized as T;
  }
  return data;
}

export const COLLECTIONS = {
 STUDENTS: 'students',
 INDUSTRIES: 'industries',
 OPPORTUNITIES: 'opportunities',
 ASSESSMENTS: 'assessments',
 ASSESSMENT_RESULTS: 'assessmentResults',
 CERTIFICATIONS: 'certifications',
 APPLICATIONS: 'applications',
 INTERVIEWS: 'interviews',
 LEARNING_RESOURCES: 'learningResources',
 LEARNING_PROGRESS: 'learningProgress',
 PUBLIC_PASSPORTS: 'publicPassports',
 MENTORSHIP_REQUESTS: 'mentorshipRequests',
 FACULTY_COLLABORATIONS: 'facultyCollaborations',
 CAREER_TARGETS: 'careerTargets',
 NOTIFICATIONS: 'notifications',
 AUDIT_LOGS: 'auditLogs',
 PLACEMENT_OUTCOMES: 'placementOutcomes',
 PLACEMENTS: 'placements',
} as const;

export class FirestoreDataService {
 static isAvailable(): boolean {
 return Boolean(db);
 }

 // --- Students ---
 static async getStudents(institutionId?: string, maxLimit = 100): Promise<Student[]> {
 if (!db || !institutionId) return [];
 try {
 const studentsRef = collection(db, COLLECTIONS.STUDENTS);
 const cap = Math.min(Math.max(maxLimit, 1), 250);
 const q = query(
   studentsRef,
   where('institutionId', '==', institutionId),
   where('institutionAffiliationStatus', '==', 'VERIFIED'),
   limit(cap)
 );
 const snap = await getDocs(q);
 return snap.docs.map((d) => d.data() as Student);
 } catch (e) {
 console.warn('[Firestore] Error fetching students:', e);
 return [];
 }
 }

 static async saveStudent(student: Student): Promise<void> {
 if (!db) return;
 try {
 await setDoc(doc(db, COLLECTIONS.STUDENTS, student.uid), sanitizeForFirestore({
				...student,
				updatedAt: new Date().toISOString(),
			}), { merge: true });
 } catch (e) {
 console.warn('[Firestore] Error saving student:', e);
 }
 }

 // --- Opportunities ---
 static async getOpportunities(maxLimit = 100): Promise<Opportunity[]> {
 return this.getPublishedOpportunities(maxLimit);
 }

 /**
 * Secure getter for published opportunities matching Firestore security rules:
 * where('status', '==', 'PUBLISHED')
 */
 static async getPublishedOpportunities(maxLimit = 100): Promise<Opportunity[]> {
 if (!db) return [];
 try {
 const cap = Math.min(Math.max(maxLimit, 1), 250);
 const q = query(
 collection(db, COLLECTIONS.OPPORTUNITIES),
 where('status', '==', 'PUBLISHED'),
 limit(cap)
 );
 const snap = await getDocs(q);
 return snap.docs.map((d) => normalizeOpportunity(d.data() as Opportunity));
 } catch (e) {
 console.warn('[Firestore] Error fetching published opportunities:', e);
 return [];
 }
 }

 static async setOpportunityStatus(id: string, status: Opportunity['status']): Promise<void> {
 if (!db) throw new Error('Firestore is unavailable.');
 await updateDoc(doc(db, COLLECTIONS.OPPORTUNITIES, id), { status, updatedAt: new Date().toISOString() });
 }

 static async writeOpportunity(opp: Opportunity): Promise<void> {
 if (!db) throw new Error('Firestore is unavailable.');
 await setDoc(doc(db, COLLECTIONS.OPPORTUNITIES, opp.id), sanitizeForFirestore(opp), { merge: true });
 }

 static async saveOpportunity(opp: Opportunity): Promise<void> {
 if (!db) return;
 try {
 const normalized = normalizeOpportunity(opp);
 await setDoc(doc(db, COLLECTIONS.OPPORTUNITIES, opp.id), sanitizeForFirestore({
				...normalized,
				updatedAt: new Date().toISOString(),
			}), { merge: true });
 } catch (e) {
 console.warn('[Firestore] Error saving opportunity:', e);
 }
 }

 // --- Applications ---
 static async getApplications(scope?: { studentId?: string; industryId?: string }, maxLimit = 100): Promise<Application[]> {
 if (!db || (!scope?.studentId && !scope?.industryId)) return [];
 try {
 const cap = Math.min(Math.max(maxLimit, 1), 250);
 const appsRef = collection(db, COLLECTIONS.APPLICATIONS);
 const q = scope.studentId
 ? query(appsRef, where('studentId', '==', scope.studentId), limit(cap))
 : query(appsRef, where('industryId', '==', scope.industryId), limit(cap));
 const snap = await getDocs(q);
 return snap.docs.map((d) => d.data() as Application);
 } catch (e) {
 console.warn('[Firestore] Error fetching applications:', e);
 return [];
 }
 }

 static async saveApplication(app: Application): Promise<void> {
 if (!db) return;
 try {
 await setDoc(doc(db, COLLECTIONS.APPLICATIONS, app.id), sanitizeForFirestore({
				...app,
				updatedAt: new Date().toISOString(),
			}), { merge: true });
		} catch (e) {
			console.warn('[Firestore] Error saving application:', e);
		}
	}

	// --- Placements ---
	static async getPlacements(scope?: { studentId?: string; industryId?: string }, maxLimit = 100): Promise<Placement[]> {
		if (!db || (!scope?.studentId && !scope?.industryId)) return [];
		try {
			const cap = Math.min(Math.max(maxLimit, 1), 250);
			const placementsRef = collection(db, COLLECTIONS.PLACEMENTS);
			const q = scope.studentId
				? query(placementsRef, where('studentId', '==', scope.studentId), limit(cap))
				: query(placementsRef, where('industryId', '==', scope.industryId), limit(cap));
			const snap = await getDocs(q);
			return snap.docs.map((d) => d.data() as Placement);
		} catch (e) {
			console.warn('[Firestore] Error fetching placements:', e);
			return [];
		}
	}

	static async savePlacement(placement: Placement): Promise<void> {
		if (!db) return;
		try {
			await setDoc(doc(db, COLLECTIONS.PLACEMENTS, placement.id), sanitizeForFirestore({
				...placement,
				updatedAt: new Date().toISOString(),
			}), { merge: true });
		} catch (e) {
			console.warn('[Firestore] Error saving placement:', e);
		}
 }

 // --- Real-time listeners ---
 static subscribeToApplications(
 uid: string | undefined,
 role: string | undefined,
 callback: (apps: Application[]) => void,
 maxLimit = 100
 ): Unsubscribe | null {
 if (!db || !uid || !role) return null;
 try {
 const cap = Math.min(Math.max(maxLimit, 1), 250);
 let q = collection(db, COLLECTIONS.APPLICATIONS) as any;
 if (role === 'STUDENT') {
 q = query(q, where('studentId', '==', uid), limit(cap));
 } else if (role === 'INDUSTRY') {
 q = query(q, where('industryId', '==', uid), limit(cap));
 } else {
 return null; // Institutions don't read apps this way yet
 }
 return onSnapshot(
 q,
 (snapshot: any) => {
 const apps = snapshot.docs.map((d: any) => d.data() as Application);
 callback(apps);
 },
 (error: any) => {
 console.warn('[Firestore] Applications subscription error:', error);
 }
 );
 } catch (e) {
 console.warn('[Firestore] Applications subscription error:', e);
 return null;
 }
 }

 static subscribeToOpportunities(
 uid: string | undefined,
 role: string | undefined,
 callback: (opps: Opportunity[]) => void,
 maxLimit = 100
 ): Unsubscribe | null {
 if (!db || !uid) return null;
 try {
 const cap = Math.min(Math.max(maxLimit, 1), 250);
 let q = collection(db, COLLECTIONS.OPPORTUNITIES) as any;
 if (role === 'INDUSTRY') {
 q = query(q, where('industryId', '==', uid), limit(cap));
 } else if (role === 'STUDENT') {
 q = query(q, where('status', '==', 'PUBLISHED'), limit(cap));
 } else {
 q = query(q, where('status', '==', 'PUBLISHED'), limit(cap));
 }
 return onSnapshot(
 q,
 (snapshot: any) => {
 const opps = snapshot.docs.map((d: any) => normalizeOpportunity(d.data() as Opportunity));
 callback(opps);
 },
 (error: any) => {
 console.warn('[Firestore] Opportunities subscription error:', error);
 }
 );
 } catch (e) {
 console.warn('[Firestore] Opportunities subscription error:', e);
 return null;
 }
 }

 static subscribeToPublishedOpportunities(
 callback: (opps: Opportunity[]) => void,
 maxLimit = 100
 ): Unsubscribe | null {
 if (!db) return null;
 try {
 const cap = Math.min(Math.max(maxLimit, 1), 250);
 const q = query(
 collection(db, COLLECTIONS.OPPORTUNITIES),
 where('status', '==', 'PUBLISHED'),
 limit(cap)
 );
 return onSnapshot(
 q,
 (snapshot) => {
 const opps = snapshot.docs.map((d) => normalizeOpportunity(d.data() as Opportunity));
 callback(opps);
 },
 (error: any) => {
 console.warn('[Firestore] Published opportunities subscription error:', error);
 }
 );
 } catch (e) {
 console.warn('[Firestore] Published opportunities subscription error:', e);
 return null;
 }
 }

 // --- Public Passports (Read-only on client; writes are server-authoritative) ---
 static async getPublicPassport(passportId: string): Promise<any | null> {
 if (!db) return null;
 try {
 const snap = await getDoc(doc(db, COLLECTIONS.PUBLIC_PASSPORTS, passportId));
 return snap.exists() ? snap.data() : null;
 } catch (e) {
 console.warn('[Firestore] Error fetching public passport:', e);
 return null;
 }
 }
}

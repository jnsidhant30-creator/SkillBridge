import { OpportunityMatchResult } from '../types/matching';
import { Opportunity, normalizeOpportunity } from '../types/opportunity';
import { Student } from '../types/user';
import { calculateMatchScore } from '../lib/matchingEngine';
import { SkillBridgeStorage } from './storageService';
import { auth, db } from '../lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';

/**
 * Service to execute Deterministic Opportunity Matching for authenticated students.
 * 
 * Strict Security Rules:
 * - Student identity is authoritatively derived from the authenticated session (auth.uid or active student session).
 * - UI cannot supply an arbitrary studentId.
 * - Opportunities must be PUBLISHED (or OPEN).
 * - Non-students (Industry / Institution) are rejected from student match calculations.
 * - Deterministic formula is strictly enforced: 50% Skill, 15% Qualification, 15% Interest, 10% Experience, 5% Location, 5% Certification.
 */
export class MatchingService {
  /**
   * Helper: Resolves the authoritative current student ID from Firebase Auth or active local session.
   * Browser code is NEVER allowed to substitute an arbitrary studentId.
   */
  static getAuthoritativeStudentId(): string {
    const firebaseUid = auth?.currentUser?.uid;
    if (firebaseUid && firebaseUid.trim()) {
      return firebaseUid;
    }
    const currentStudent = SkillBridgeStorage.getCurrentStudent();
    if (currentStudent && currentStudent.uid) {
      return currentStudent.uid;
    }
    throw new Error('Authentication required: No authenticated student session found.');
  }

  /**
   * Helper: Loads canonical student profile
   */
  static async getCanonicalStudent(studentId: string): Promise<Student> {
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'students', studentId));
        if (snap.exists()) {
          return snap.data() as Student;
        }
      } catch (e) {
        console.warn('[MatchingService] Could not fetch student from Firestore, falling back to local storage:', e);
      }
    }
    const student = SkillBridgeStorage.getStudentById(studentId) || SkillBridgeStorage.getCurrentStudent();
    if (!student) {
      throw new Error(`Student profile not found for ID "${studentId}".`);
    }
    return student;
  }

  /**
   * Helper: Loads opportunity and validates publication status
   */
  static async getOpportunity(opportunityId: string): Promise<Opportunity> {
    let opp: Opportunity | undefined;
    if (db) {
      try {
        const snap = await getDoc(doc(db, 'opportunities', opportunityId));
        if (snap.exists()) {
          opp = snap.data() as Opportunity;
        }
      } catch (e) {
        console.warn('[MatchingService] Could not fetch opportunity from Firestore, falling back to local storage:', e);
      }
    }
    if (!opp) {
      const opps = SkillBridgeStorage.getOpportunities();
      opp = opps.find((o) => o.id === opportunityId);
    }

    if (!opp) {
      throw new Error(`Opportunity with ID "${opportunityId}" does not exist.`);
    }

    // Section 13: Only PUBLISHED (or OPEN) opportunities are eligible for matching
    if (opp.status !== 'PUBLISHED' && opp.status !== 'OPEN') {
      throw new Error(
        `Cannot calculate match for an unpublished, draft, closed, or archived opportunity (status: ${opp.status}). Opportunity must be PUBLISHED.`
      );
    }

    return normalizeOpportunity(opp);
  }

  /**
   * Primary entry point: Calculates deterministic match for the currently authenticated student.
   * 
   * NEVER accepts an arbitrary studentId parameter from the UI.
   * The UI requests: "calculate my match for this opportunity".
   */
  static async calculateOpportunityMatch(opportunityId: string): Promise<OpportunityMatchResult> {
    if (!opportunityId || typeof opportunityId !== 'string') {
      throw new Error('Valid opportunityId is required.');
    }

    const studentId = this.getAuthoritativeStudentId();

    // Check caller role from local active role
    const localRole = SkillBridgeStorage.getActiveRole();
    if (localRole === 'INDUSTRY' || localRole === 'INSTITUTION') {
      throw new Error('Permission denied: Only students can calculate opportunity matches.');
    }

    // Check caller role if using Firebase custom claims
    if (auth?.currentUser) {
      try {
        const tokenResult = await auth.currentUser.getIdTokenResult();
        const role = tokenResult?.claims?.role;
        if (role === 'INDUSTRY' || role === 'INSTITUTION') {
          throw new Error('Permission denied: Only students can calculate opportunity matches.');
        }
      } catch (err: any) {
        if (err.message && err.message.includes('Permission denied')) {
          throw err;
        }
      }
    }

    // 1. Try server-authoritative Cloud Function if available and user is authenticated in Firebase
    if (auth?.currentUser) {
      try {
        const functions = getFunctions();
        const callable = httpsCallable<{ opportunityId: string }, OpportunityMatchResult>(
          functions,
          'calculateAuthoritativeOpportunityMatch'
        );
        const response = await callable({ opportunityId });
        if (response?.data) {
          return response.data;
        }
      } catch (cloudErr: any) {
        console.warn('[MatchingService] Cloud Function not reachable, evaluating authoritative formula:', cloudErr.message);
        // If error was permission-denied or failed-precondition, propagate directly
        if (
          cloudErr?.code === 'functions/permission-denied' ||
          cloudErr?.code === 'functions/failed-precondition' ||
          cloudErr?.code === 'functions/unauthenticated' ||
          cloudErr?.code === 'functions/not-found'
        ) {
          throw new Error(cloudErr.message);
        }
      }
    }

    // 2. Authoritative local evaluation using the locked deterministic matching engine
    const student = await this.getCanonicalStudent(studentId);
    const opportunity = await this.getOpportunity(opportunityId);

    return calculateMatchScore(student, opportunity);
  }
}

/**
 * Convenience function exported matching the specification:
 * calculateOpportunityMatch(opportunityId)
 */
export const calculateOpportunityMatch = (opportunityId: string): Promise<OpportunityMatchResult> => {
  return MatchingService.calculateOpportunityMatch(opportunityId);
};

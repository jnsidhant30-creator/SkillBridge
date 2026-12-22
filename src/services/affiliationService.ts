import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../lib/firebase';
import { sanitizeForFirestore } from '../lib/firestoreService';

export type AffiliationStatus =
  | 'UNVERIFIED'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'REVOKED';

export interface AffiliationRequestRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  registrationNumber?: string;
  department?: string;
  institutionId: string;
  institutionName?: string;
  notes?: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED';
  submittedAt?: string;
  updatedAt?: string;
  reviewedBy?: string;
  reviewNotes?: string;
}

export class AffiliationService {
  static normalizeStatus(status?: string | null): AffiliationStatus {
    const upper = String(status || '').trim().toUpperCase();
    if (
      upper === 'VERIFIED' ||
      upper === 'PENDING_VERIFICATION' ||
      upper === 'REJECTED' ||
      upper === 'REVOKED'
    ) {
      return upper;
    }
    return 'UNVERIFIED';
  }

  static async submitAffiliationRequest(input: {
    institutionId: string;
    institutionName?: string;
    registrationNumber?: string;
    department?: string;
    notes?: string;
  }): Promise<{
    success: boolean;
    requestId: string;
    status: string;
    institutionAffiliationStatus?: string;
    alreadyVerified?: boolean;
  }> {
    if (!functions) {
      throw new Error('Firebase Functions are unavailable.');
    }
    const callable = httpsCallable(functions, 'submitAffiliationRequestAuthoritative');
    const result = await callable(
      sanitizeForFirestore({
        institutionId: input.institutionId,
        institutionName: input.institutionName,
        registrationNumber: input.registrationNumber,
        department: input.department,
        notes: input.notes,
      })
    );
    return result.data as any;
  }

  static async reviewAffiliationRequest(input: {
    studentUid: string;
    institutionId?: string;
    decision: 'VERIFIED' | 'REJECTED' | 'REVOKED';
    reviewNotes?: string;
  }): Promise<{
    success: boolean;
    requestId: string;
    studentUid: string;
    institutionId: string;
    decision: string;
  }> {
    if (!functions) {
      throw new Error('Firebase Functions are unavailable.');
    }
    const callable = httpsCallable(functions, 'reviewAffiliationRequestAuthoritative');
    const result = await callable(
      sanitizeForFirestore({
        studentUid: input.studentUid,
        institutionId: input.institutionId,
        decision: input.decision,
        reviewNotes: input.reviewNotes,
      })
    );
    return result.data as any;
  }

  static async fetchInstitutionRequests(
    institutionId: string,
    maxResults = 100
  ): Promise<AffiliationRequestRecord[]> {
    if (!db || !institutionId) return [];
    const snap = await getDocs(
      query(
        collection(db, 'affiliationRequests'),
        where('institutionId', '==', institutionId),
        orderBy('createdAt', 'desc'),
        limit(maxResults)
      )
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AffiliationRequestRecord, 'id'>),
    }));
  }

  static async fetchStudentRequests(
    studentId: string,
    maxResults = 25
  ): Promise<AffiliationRequestRecord[]> {
    if (!db || !studentId) return [];
    const snap = await getDocs(
      query(
        collection(db, 'affiliationRequests'),
        where('studentId', '==', studentId),
        orderBy('createdAt', 'desc'),
        limit(maxResults)
      )
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AffiliationRequestRecord, 'id'>),
    }));
  }
}

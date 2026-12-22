import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { Certification, CertificationStatus } from '../types/certification';
import { app, auth, db } from '../lib/firebase';
import { sanitizeForFirestore } from '../lib/firestoreService';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';
import { sanitizeExternalUrl } from '../lib/urlSafety';
import { SkillBridgeStorage } from './storageService';

const CERTIFICATIONS_COL = 'certifications';

function normalizeCertificationDoc(id: string, data: Record<string, any>): Certification {
  return {
    ...(data as Certification),
    id: data.id || id,
    status: (data.status as CertificationStatus) || 'SELF_DECLARED',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
  };
}

export const CertificationService = {
  /**
   * Authoritative Firestore read for student certifications (bounded).
   * Never falls back to localStorage in browser or emulator sessions.
   */
  async fetchCertifications(studentId: string, maxLimit = 100): Promise<Certification[]> {
    if (!studentId) return [];
    if (isUnitTestFixtureMode()) {
      return SkillBridgeStorage.getCertifications().filter((c) => c.studentId === studentId);
    }
    if (!db) {
      throw new Error('Firestore unavailable: Unable to load certifications.');
    }
    const cap = Math.min(Math.max(maxLimit, 1), 250);
    const q = query(collection(db, CERTIFICATIONS_COL), where('studentId', '==', studentId), limit(cap));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizeCertificationDoc(d.id, d.data() as Record<string, any>))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  /**
   * Authoritative cohort certifications fetch for verified-affiliated students of an institution.
   */
  async fetchInstitutionCohortCertifications(
    institutionId: string,
    maxStudents = 100
  ): Promise<Array<Certification & { studentName?: string }>> {
    if (!institutionId || !db) return [];
    const cap = Math.min(Math.max(maxStudents, 1), 200);
    const stuQ = query(
      collection(db, 'students'),
      where('institutionId', '==', institutionId),
      where('institutionAffiliationStatus', '==', 'VERIFIED'),
      limit(cap)
    );
    const stuSnap = await getDocs(stuQ);
    if (stuSnap.empty) return [];

    const nameMap = new Map<string, string>();
    const studentIds: string[] = [];
    stuSnap.docs.forEach((d) => {
      const data = d.data() as Record<string, any>;
      if (data.institutionAffiliationStatus === 'VERIFIED') {
        const sid = String(data.uid || d.id);
        studentIds.push(sid);
        nameMap.set(sid, String(data.fullName || data.name || 'Student'));
      }
    });

    const certs: Array<Certification & { studentName?: string }> = [];
    for (let i = 0; i < studentIds.length; i += 30) {
      const chunk = studentIds.slice(i, i + 30);
      const certQ = query(
        collection(db, CERTIFICATIONS_COL),
        where('studentId', 'in', chunk),
        limit(200)
      );
      const certSnap = await getDocs(certQ);
      certSnap.docs.forEach((d) => {
        const norm = normalizeCertificationDoc(d.id, d.data() as Record<string, any>);
        certs.push({ ...norm, studentName: nameMap.get(norm.studentId) });
      });
    }

    return certs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  /**
   * Adds a new student-reported certification. External certificates start strictly as SELF_DECLARED.
   */
  async addCertificationAsync(
    data: Omit<Certification, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ): Promise<Certification> {
    if (isUnitTestFixtureMode()) {
      return this.addCertification(data);
    }
    if (!db || !auth?.currentUser) {
      throw new Error('Authentication required to save certification.');
    }
    const studentId = auth.currentUser.uid;
    if (data.studentId && data.studentId !== studentId) {
      throw new Error('Permission denied: Cannot create certification for another student.');
    }
    let cleanUrl: string | undefined;
    if (data.credentialUrl && data.credentialUrl.trim()) {
      const parsed = sanitizeExternalUrl(data.credentialUrl.trim());
      if (!parsed) {
        throw new Error('Enter a valid http or https credential verification URL.');
      }
      cleanUrl = parsed;
    }

    const nowIso = new Date().toISOString();
    const id = `cert_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newCert: Certification = {
      ...data,
      id,
      studentId,
      credentialUrl: cleanUrl,
      status: 'SELF_DECLARED',
      verified: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await setDoc(doc(db, CERTIFICATIONS_COL, id), sanitizeForFirestore(newCert));
    return newCert;
  },

  /**
   * Student requests institutional review (SELF_DECLARED -> PENDING_VERIFICATION).
   */
  async requestVerificationAsync(certId: string): Promise<Certification> {
    if (isUnitTestFixtureMode()) {
      return this.requestVerification(certId);
    }
    if (!db || !auth?.currentUser) {
      throw new Error('Authentication required to request credential verification.');
    }
    const ref = doc(db, CERTIFICATIONS_COL, certId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Certification not found.');
    }
    const existing = normalizeCertificationDoc(snap.id, snap.data() as Record<string, any>);
    if (existing.studentId !== auth.currentUser.uid) {
      throw new Error('Permission denied: You can only request verification for your own certification.');
    }
    if (existing.status === 'VERIFIED') {
      return existing;
    }
    const updatedAt = new Date().toISOString();
    await updateDoc(ref, {
      status: 'PENDING_VERIFICATION',
      verified: false,
      updatedAt,
    });
    return { ...existing, status: 'PENDING_VERIFICATION', verified: false, updatedAt };
  },

  /**
   * Institutional coordinator verifies, rejects, or revokes a student certification via Cloud Function.
   */
  async reviewCertificationAuthoritative(
    studentUid: string,
    certId: string,
    decision: 'VERIFIED' | 'REJECTED' | 'REVOKED',
    verificationNotes?: string
  ): Promise<{ success: boolean; decision: string; certification?: Certification }> {
    if (isUnitTestFixtureMode()) {
      const updated = this.verifyCertification(certId, 'inst_unit', decision as CertificationStatus);
      return { success: true, decision, certification: updated };
    }
    if (!app || !auth?.currentUser) {
      throw new Error('Authentication required to verify student credentials.');
    }
    const fn = httpsCallable<
      {
        studentUid: string;
        certificationId: string;
        decision: 'VERIFIED' | 'REJECTED' | 'REVOKED';
        verificationNotes?: string;
      },
      { success: boolean; decision: string; certification?: Certification }
    >(getFunctions(app), 'verifyStudentCredential');
    const res = await fn({
      studentUid,
      certificationId: certId,
      decision,
      ...(verificationNotes?.trim() ? { verificationNotes: verificationNotes.trim() } : {}),
    });
    return res.data;
  },

  getCertifications(studentId: string): Certification[] {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous CertificationService.getCertifications is disabled in runtime; use fetchCertifications().');
    }
    return SkillBridgeStorage.getCertifications().filter((c) => c.studentId === studentId);
  },

  addCertification(
    data: Omit<Certification, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ): Certification {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous CertificationService.addCertification is disabled in runtime; use addCertificationAsync().');
    }
    const newCert: Certification = {
      ...data,
      id: `cert-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      status: 'SELF_DECLARED',
      verified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    SkillBridgeStorage.saveCertification(newCert);
    return newCert;
  },

  requestVerification(certId: string): Certification {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous CertificationService.requestVerification is disabled in runtime; use requestVerificationAsync().');
    }
    const certs = SkillBridgeStorage.getCertifications();
    const cert = certs.find((c) => c.id === certId);
    if (!cert) throw new Error('Certification not found');

    const updated: Certification = {
      ...cert,
      status: 'PENDING_VERIFICATION',
      updatedAt: new Date().toISOString(),
    };
    SkillBridgeStorage.saveCertification(updated);
    return updated;
  },

  verifyCertification(
    certId: string,
    verifiedBy: string,
    status: CertificationStatus = 'VERIFIED'
  ): Certification {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous CertificationService.verifyCertification is disabled in runtime; use reviewCertificationAuthoritative().');
    }
    const certs = SkillBridgeStorage.getCertifications();
    const cert = certs.find((c) => c.id === certId);
    if (!cert) throw new Error('Certification not found');

    const updated: Certification = {
      ...cert,
      status,
      verified: status === 'VERIFIED',
      verifiedBy,
      verifiedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    SkillBridgeStorage.saveCertification(updated);
    return updated;
  },
};

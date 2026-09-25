import { Certification, CertificationStatus } from '../types/certification';
import { SkillBridgeStorage } from './storageService';

export const CertificationService = {
  getCertifications(studentId: string): Certification[] {
    return SkillBridgeStorage.getCertifications().filter(
      (c) => c.studentId === studentId
    );
  },

  addCertification(
    data: Omit<Certification, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ): Certification {
    const newCert: Certification = {
      ...data,
      id: `cert-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      status: 'SELF_DECLARED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    SkillBridgeStorage.saveCertification(newCert);
    return newCert;
  },

  requestVerification(certId: string): Certification {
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
    const certs = SkillBridgeStorage.getCertifications();
    const cert = certs.find((c) => c.id === certId);
    if (!cert) throw new Error('Certification not found');

    const updated: Certification = {
      ...cert,
      status,
      verifiedBy,
      verifiedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    SkillBridgeStorage.saveCertification(updated);
    return updated;
  },
};

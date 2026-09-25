export type CertificationStatus =
  | 'SELF_DECLARED'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'EXPIRED';

export interface Certification {
  id: string;
  studentId: string;
  name: string;
  issuingOrganization: string;
  credentialId?: string;
  issueDate?: string;
  expiryDate?: string;
  credentialUrl?: string;
  documentUrl?: string;
  skillsSupported?: string[];
  status: CertificationStatus;
  verifiedAt?: string;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
}

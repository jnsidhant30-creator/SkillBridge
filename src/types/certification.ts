export type CertificationStatus =
 | 'SELF_DECLARED'
 | 'PENDING_VERIFICATION'
 | 'VERIFIED'
 | 'REJECTED'
 | 'REVOKED'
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
 verified?: boolean;
 verifiedAt?: string;
 verifiedBy?: string;
 verifiedByInstitutionId?: string;
 verifiedByUid?: string;
 verificationNotes?: string;
 revokedAt?: string;
 revokedBy?: string;
 createdAt: string;
 updatedAt: string;
}

import { Certification } from './certification';

export type UserRole = 'STUDENT' | 'INDUSTRY' | 'INSTITUTION' | 'ADMIN';

export interface Skill {
 name: string;
 score: number; // 0 - 100
 category?: string;
 verified?: boolean;
 lastTested?: string;
}

export interface StudentProject {
 title: string;
 description: string;
 technologies: string[];
 githubUrl?: string;
 liveUrl?: string;
}

export interface StudentExperience {
 role: string;
 company: string;
 duration: string;
 description: string;
 verified?: boolean;
}

export interface Student {
 uid: string;
 fullName: string;
 email: string;
 phone?: string;
 institutionId?: string;
 institutionName?: string;
 declaredInstitutionId?: string;
 declaredInstitutionName?: string;
 institutionAffiliationStatus?: 'UNVERIFIED' | 'PENDING' | 'VERIFIED';
 registrationNumber?: string;
 department?: string;
 degree?: string;
 branch?: string;
 graduationYear?: number;
 semester?: number;
 section?: string;
 location?: string;
 interests: string[];
 bio?: string;
 profilePhotoUrl?: string;
 skills: Skill[];
 assessedSkills?: Array<{
   skillName: string;
   score: number;
   assessmentId?: string;
   resultId?: string;
   assessedAt?: string;
   serverAuthoritative?: boolean;
 }>;
 verifiedSkillEvidence?: Array<{
   name: string;
   score: number;
   verified: boolean;
   institutionId?: string;
   verifiedAt?: string;
 }>;
 certifications?: Certification[];
 projects?: StudentProject[];
 experience?: StudentExperience[];
 github?: string;
 linkedin?: string;
 portfolio?: string;
 resumeUrl?: string;
 resumeStoragePath?: string;
 shareWithRecruiters?: boolean;
 shareResumeWithRecruiters?: boolean;
 shareCertificatesWithRecruiters?: boolean;
 sharePortfolioWithRecruiters?: boolean;
 sharingConsent?: {
 resume?: boolean;
 certificates?: boolean;
 portfolio?: boolean;
 };
 readinessScore: number;
 profileCompletion: number;
 createdAt: string;
 updatedAt: string;
}

export interface IndustryProfile {
 userId: string;
 companyName: string;
 industry: string;
 location: string;
 website?: string;
 description: string;
 logoUrl?: string;
 contactEmail: string;
 verified: boolean;
 activeOpportunitiesCount?: number;
 createdAt: string;
 isMentor?: boolean;
 mentorSkills?: string[];
 mentorBio?: string;
 mentorInterests?: string[];
}

export interface InstitutionProfile {
 userId: string;
 name: string;
 location: string;
 website?: string;
 description?: string;
 contactEmail: string;
 totalStudentsCount: number;
 averageReadiness: number;
 placedStudentsCount: number;
 activeInternshipsCount: number;
}

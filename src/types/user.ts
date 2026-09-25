import { Certification } from './certification';

export type UserRole = 'STUDENT' | 'INDUSTRY' | 'INSTITUTION';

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
  certifications?: Certification[];
  projects?: StudentProject[];
  experience?: StudentExperience[];
  github?: string;
  linkedin?: string;
  portfolio?: string;
  resumeUrl?: string;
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

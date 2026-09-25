export interface Project {
  id: string;
  studentId: string;
  title: string;
  description: string;
  technologies: string[];
  githubUrl?: string;
  liveUrl?: string;
  mediaUrls?: string[];
  verified?: boolean; // Can only be set by Institution or Proctor
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateProjectInput = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'verified' | 'verifiedBy' | 'verifiedAt'>;
export type UpdateProjectInput = Partial<CreateProjectInput>;

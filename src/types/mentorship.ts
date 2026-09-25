export type MentorshipStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'COMPLETED';

export interface MentorshipRequest {
  id: string;
  studentId: string;
  industryId: string;
  status: MentorshipStatus;
  message?: string;
  sharedSkills?: string[];
  createdAt: string;
  updatedAt: string;
  acceptedAt?: string;
  completedAt?: string;
}

export interface CreateMentorshipRequestInput {
  industryId: string;
  message?: string;
  sharedSkills?: string[];
}

export type CollaborationType =
  | 'SKILL_DEVELOPMENT'
  | 'INDUSTRY_PROJECT'
  | 'CURRICULUM'
  | 'WORKSHOP'
  | 'RESEARCH'
  | 'OTHER';

export type CollaborationStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'ARCHIVED';

export interface FacultyCollaboration {
  id: string;
  institutionId: string;
  title: string;
  description?: string;
  collaborationType: CollaborationType;
  industryId?: string;
  skills?: string[];
  status: CollaborationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFacultyCollaborationInput {
  title: string;
  description?: string;
  collaborationType: CollaborationType;
  industryId?: string;
  skills?: string[];
  status?: CollaborationStatus;
}

export interface UpdateFacultyCollaborationInput {
  title?: string;
  description?: string;
  collaborationType?: CollaborationType;
  industryId?: string;
  skills?: string[];
  status?: CollaborationStatus;
}

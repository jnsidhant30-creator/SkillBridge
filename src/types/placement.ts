/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type InterviewMode = 'ONLINE' | 'OFFLINE';

export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export interface Interview {
  id: string;
  applicationId: string;
  opportunityId: string;
  studentId: string;
  industryId: string;
  studentName?: string;
  opportunityTitle?: string;
  companyName?: string;

  mode: InterviewMode;
  scheduledAt?: string; // ISO date-time string
  location?: string;
  meetingUrl?: string;
  notes?: string; // Private notes for industry/recruiter where authorized

  status: InterviewStatus;
  createdAt: string;
  updatedAt: string;
}

export type PlacementType = 'INTERNSHIP' | 'FULL_TIME' | 'PART_TIME' | 'APPRENTICESHIP';

export type PlacementStatus =
  | 'OFFERED'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'JOINED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface Placement {
  id: string;
  applicationId: string;
  studentId: string;
  opportunityId: string;
  industryId: string;

  companyName?: string;
  opportunityTitle?: string;
  studentName?: string;

  placementType: PlacementType;
  status: PlacementStatus;

  offerDate?: string; // ISO string
  joiningDate?: string; // ISO string
  completionDate?: string; // ISO string

  packageOrStipend?: string;
  terms?: string;

  createdAt: string;
  updatedAt: string;
}

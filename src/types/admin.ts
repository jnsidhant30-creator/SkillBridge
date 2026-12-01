/**
 * Administrative Data Types and Interfaces
 * SkillBridge Platform
 */

import { UserRole } from './user';
import { Opportunity, OpportunityStatus } from './opportunity';
import { Application, ApplicationStatus } from './application';
export { AUTHORIZED_ADMIN_UID, isAuthorizedAdminUid } from '../constants/auth';

export type AccountStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'REJECTED' | 'DEACTIVATED';
export type ApprovalStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'SUSPENDED';

export interface AdminStatOverview {
  totalStudents: number;
  totalInstitutions: number;
  totalIndustries: number;
  verifiedInstitutions: number;
  verifiedIndustries: number;
  pendingInstitutionApprovals: number;
  pendingIndustryApprovals: number;
  totalActiveOpportunities: number;
  totalApplications: number;
  totalUsers: number;
  growthMetrics?: {
    newUsersThisMonth: number;
    newApplicationsThisMonth: number;
    approvalsThisMonth: number;
  };
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName?: string;
  role: UserRole;
  status: AccountStatus;
  approvalStatus?: ApprovalStatus;
  createdAt: string;
  updatedAt?: string;
  lastLoginAt?: string;
  organizationName?: string;
  organizationId?: string;
  disabled?: boolean;
}

export interface AdminInstitutionRecord {
  id: string;
  userId?: string;
  name: string;
  normalizedName?: string;
  type?: string;
  location: string;
  city?: string;
  state?: string;
  country?: string;
  website?: string;
  contactEmail: string;
  contactPhone?: string;
  description?: string;
  logoUrl?: string;
  verificationStatus: 'VERIFIED' | 'PENDING' | 'REJECTED' | 'SUSPENDED';
  approvalStatus: ApprovalStatus;
  verified: boolean;
  totalStudentsCount?: number;
  placedStudentsCount?: number;
  createdAt: string;
  updatedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  notes?: string;
}

export interface AdminIndustryRecord {
  id: string;
  userId?: string;
  companyName: string;
  normalizedName?: string;
  industry: string; // sector
  companySize?: string;
  location: string;
  city?: string;
  state?: string;
  country?: string;
  website?: string;
  contactEmail: string;
  contactPhone?: string;
  description?: string;
  logoUrl?: string;
  verificationStatus: 'VERIFIED' | 'PENDING' | 'REJECTED' | 'SUSPENDED';
  approvalStatus: ApprovalStatus;
  verified: boolean;
  activeOpportunitiesCount?: number;
  createdAt: string;
  updatedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  isSuspended?: boolean;
}

export interface AdminApprovalItem {
  id: string;
  targetUid: string;
  entityType: 'INSTITUTION' | 'INDUSTRY';
  name: string;
  contactEmail: string;
  website?: string;
  location: string;
  submittedAt: string;
  status: ApprovalStatus;
  details?: Record<string, any>;
}

export interface AdminAuditLog {
  id: string;
  action: string;
  performedBy: string;
  performedByName?: string;
  targetId?: string;
  targetType?: 'USER' | 'INSTITUTION' | 'INDUSTRY' | 'OPPORTUNITY' | 'APPLICATION' | 'SYSTEM';
  previousStatus?: string;
  newStatus?: string;
  reason?: string;
  details?: Record<string, any>;
  timestamp: string;
}

export interface AdminPlatformSettings {
  platformName: string;
  supportEmail: string;
  contactPhone?: string;
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  allowPublicRegistration: boolean;
  requireInstitutionApproval: boolean;
  requireIndustryApproval: boolean;
  defaultPaginationSize: number;
  updatedAt?: string;
  updatedBy?: string;
}

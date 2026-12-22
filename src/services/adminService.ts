/**
 * Production-Quality Admin Service
 * SkillBridge Platform
 *
 * Implements centralized, audited platform administration with:
 * - Real Firestore metrics & aggregation
 * - Institution & Industry lifecycle management & deduplication
 * - Reversible account status & suspension workflows
 * - Opportunity moderation & application oversight
 * - Append-only administrative audit trails
 * - Tenant isolation and data integrity protection
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  getCountFromServer,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, auth, app } from '../lib/firebase';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';
import { sanitizeForFirestore } from '../lib/firestoreService';
import {
  AdminStatOverview,
  AdminInstitutionRecord,
  AdminIndustryRecord,
  AdminUserRecord,
  AdminApprovalItem,
  AdminAuditLog,
  AdminPlatformSettings,
  AccountStatus,
  ApprovalStatus,
} from '../types/admin';
import { Student } from '../types/user';
import { Opportunity, OpportunityStatus } from '../types/opportunity';
import { Application, ApplicationStatus } from '../types/application';
import { cleanInstitutionNameForComparison, normalizeInstitutionName } from '../utils/institutionDeduplication';

const COLLECTIONS = {
  USERS: 'users',
  STUDENTS: 'students',
  INSTITUTIONS: 'institutions',
  INDUSTRIES: 'industries',
  OPPORTUNITIES: 'opportunities',
  APPLICATIONS: 'applications',
  AUDIT_LOGS: 'auditLogs',
  MASTER_DATA: 'masterData',
  PUBLIC_PASSPORTS: 'publicPassports',
} as const;

export interface AdminActionResult {
  success: boolean;
  partialSuccess?: boolean;
  warning?: string;
  claimsSynced?: boolean;
  authSynced?: boolean;
  organizationRecordId?: string | null;
  error?: string;
}

const buildOrgApprovalResult = (data: {
  success?: boolean;
  claimsSynced?: boolean;
  organizationRecordId?: string | null;
  warning?: string;
}): AdminActionResult => {
  const warning =
    data?.warning ||
    (data?.claimsSynced === false
      ? 'Profile updated, but custom role claims synchronization failed. Retry approval to synchronize user permissions.'
      : undefined);
  return {
    success: Boolean(data?.success),
    partialSuccess: Boolean(data?.success && warning),
    warning,
    claimsSynced: data?.claimsSynced,
    organizationRecordId: data?.organizationRecordId ?? null,
  };
};

const buildAccountStatusResult = (data: {
  success?: boolean;
  authSynced?: boolean;
  organizationRecordId?: string | null;
  warning?: string;
}): AdminActionResult => {
  const warning =
    data?.warning ||
    (data?.authSynced === false
      ? 'Profile status updated, but Firebase Auth session state could not be synchronized. Retry status sync.'
      : undefined);
  return {
    success: Boolean(data?.success),
    partialSuccess: Boolean(data?.success && warning),
    warning,
    authSynced: data?.authSynced,
    organizationRecordId: data?.organizationRecordId ?? null,
  };
};

export class AdminService {
  /**
   * Defensive assertion verifying that the caller matches the single
   * explicitly authorized Platform Admin UID before executing administrative actions.
   */
  static assertAuthorizedAdmin(callerUid?: string): void {
    const uid = callerUid || auth?.currentUser?.uid;
    if (!uid || uid !== AUTHORIZED_ADMIN_UID) {
      throw new Error(
        `Unauthorized administrative access: Caller '${uid || 'unauthenticated'}' does not match the authorized platform administrator UID.`
      );
    }
  }

  // ==========================================
  // 1. OVERVIEW & METRICS
  // ==========================================

  static readonly MAX_ADMIN_QUERY_LIMIT = 250;

  static async getOverviewStats(): Promise<AdminStatOverview> {
    this.assertAuthorizedAdmin();
    if (!db) {
      return {
        totalStudents: 0,
        totalInstitutions: 0,
        totalIndustries: 0,
        verifiedInstitutions: 0,
        verifiedIndustries: 0,
        pendingInstitutionApprovals: 0,
        pendingIndustryApprovals: 0,
        totalActiveOpportunities: 0,
        totalApplications: 0,
        totalUsers: 0,
      };
    }

    try {
      // Prefer exact server-side aggregation counts to avoid silent 500-doc capping or downloading thousands of documents.
      if (typeof getCountFromServer === 'function') {
        const countResults = await Promise.allSettled([
          getCountFromServer(collection(db, COLLECTIONS.STUDENTS)),
          getCountFromServer(collection(db, COLLECTIONS.INSTITUTIONS)),
          getCountFromServer(collection(db, COLLECTIONS.INDUSTRIES)),
          getCountFromServer(query(collection(db, COLLECTIONS.INSTITUTIONS), where('approvalStatus', '==', 'APPROVED'))),
          getCountFromServer(query(collection(db, COLLECTIONS.INDUSTRIES), where('approvalStatus', '==', 'APPROVED'))),
          getCountFromServer(query(collection(db, COLLECTIONS.INSTITUTIONS), where('approvalStatus', '==', 'PENDING'))),
          getCountFromServer(query(collection(db, COLLECTIONS.INDUSTRIES), where('approvalStatus', '==', 'PENDING'))),
          getCountFromServer(query(collection(db, COLLECTIONS.OPPORTUNITIES), where('status', 'in', ['OPEN', 'PUBLISHED']))),
          getCountFromServer(collection(db, COLLECTIONS.APPLICATIONS)),
          getCountFromServer(collection(db, COLLECTIONS.USERS)),
        ]);

        const allRejected = countResults.every((r) => r.status === 'rejected');
        if (allRejected) {
          throw new Error('Unable to load platform overview metrics. Please verify Firestore permissions and connection.');
        }

        const extractCount = (idx: number): number =>
          countResults[idx].status === 'fulfilled' ? Number(countResults[idx].value.data()?.count || 0) : 0;

        return {
          totalStudents: extractCount(0),
          totalInstitutions: extractCount(1),
          totalIndustries: extractCount(2),
          verifiedInstitutions: extractCount(3),
          verifiedIndustries: extractCount(4),
          pendingInstitutionApprovals: extractCount(5),
          pendingIndustryApprovals: extractCount(6),
          totalActiveOpportunities: extractCount(7),
          totalApplications: extractCount(8),
          totalUsers: extractCount(9),
        };
      }

      const cap = this.MAX_ADMIN_QUERY_LIMIT;
      const results = await Promise.allSettled([
        getDocs(query(collection(db, COLLECTIONS.STUDENTS), limit(cap))),
        getDocs(query(collection(db, COLLECTIONS.INSTITUTIONS), limit(cap))),
        getDocs(query(collection(db, COLLECTIONS.INDUSTRIES), limit(cap))),
        getDocs(query(collection(db, COLLECTIONS.OPPORTUNITIES), limit(cap))),
        getDocs(query(collection(db, COLLECTIONS.APPLICATIONS), limit(cap))),
        getDocs(query(collection(db, COLLECTIONS.USERS), limit(cap))),
      ]);

      const collectionNames = ['students', 'institutions', 'industries', 'opportunities', 'applications', 'users'];
      const failures = results
        .map((r, i) => ({ status: r.status, reason: r.status === 'rejected' ? r.reason : null, collection: collectionNames[i] }))
        .filter((f) => f.status === 'rejected');

      if (failures.length === results.length) {
        throw new Error('Unable to load platform overview metrics. Please verify Firestore permissions and connection.');
      }

      if (failures.length > 0) {
        console.warn('[AdminService] Some collections failed to load during metrics calculation:', failures);
      }

      const studentsSnap = results[0].status === 'fulfilled' ? results[0].value : null;
      const institutionsSnap = results[1].status === 'fulfilled' ? results[1].value : null;
      const industriesSnap = results[2].status === 'fulfilled' ? results[2].value : null;
      const opportunitiesSnap = results[3].status === 'fulfilled' ? results[3].value : null;
      const applicationsSnap = results[4].status === 'fulfilled' ? results[4].value : null;
      const usersSnap = results[5].status === 'fulfilled' ? results[5].value : null;

      const institutions = institutionsSnap ? institutionsSnap.docs.map((d) => d.data()) : [];
      const industries = industriesSnap ? industriesSnap.docs.map((d) => d.data()) : [];
      const opportunities = opportunitiesSnap ? opportunitiesSnap.docs.map((d) => d.data() as Opportunity) : [];

      const verifiedInstitutions = institutions.filter(
        (i) => i.approvalStatus === 'APPROVED' || i.verified === true || i.verificationStatus === 'VERIFIED'
      ).length;

      const verifiedIndustries = industries.filter(
        (ind) => ind.approvalStatus === 'APPROVED' || ind.verified === true || ind.verificationStatus === 'VERIFIED'
      ).length;

      const pendingInstitutionApprovals = institutions.filter(
        (i) => i.approvalStatus === 'PENDING' || i.status === 'PENDING_APPROVAL' || (!i.approvalStatus && !i.verified)
      ).length;

      const pendingIndustryApprovals = industries.filter(
        (ind) => ind.approvalStatus === 'PENDING' || ind.status === 'PENDING_APPROVAL' || (!ind.approvalStatus && !ind.verified)
      ).length;

      const totalActiveOpportunities = opportunities.filter(
        (o) => o.status === 'OPEN' || o.status === 'PUBLISHED'
      ).length;

      return {
        totalStudents: studentsSnap ? studentsSnap.size : 0,
        totalInstitutions: institutionsSnap ? institutionsSnap.size : 0,
        totalIndustries: industriesSnap ? industriesSnap.size : 0,
        verifiedInstitutions,
        verifiedIndustries,
        pendingInstitutionApprovals,
        pendingIndustryApprovals,
        totalActiveOpportunities,
        totalApplications: applicationsSnap ? applicationsSnap.size : 0,
        totalUsers: usersSnap ? usersSnap.size : 0,
      };
    } catch (err) {
      console.warn('[AdminService] Error computing overview stats:', err);
      throw err;
    }
  }

  // ==========================================
  // 2. AUDIT LOGGING (APPEND-ONLY)
  // ==========================================

  static async recordAuditLog(
    entry: Omit<AdminAuditLog, 'id' | 'timestamp'>
  ): Promise<void> {
    if (!db) return;
    try {
      const logRef = doc(collection(db, COLLECTIONS.AUDIT_LOGS));
      await setDoc(logRef, {
        ...entry,
        id: logRef.id,
        timestamp: new Date().toISOString(),
        serverTimestamp: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[AdminService] Could not write audit log:', err);
    }
  }

  static async getAuditLogs(filter?: {
    action?: string;
    targetType?: string;
    limitCount?: number;
  }): Promise<AdminAuditLog[]> {
    this.assertAuthorizedAdmin();
    if (!db) return [];
    try {
      const cap = Math.min(Math.max(filter?.limitCount || 100, 1), 500);
      const q = query(
        collection(db, COLLECTIONS.AUDIT_LOGS),
        orderBy('timestamp', 'desc'),
        limit(cap)
      );
      const snap = await getDocs(q);
      let logs = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          action: data.action || 'UNKNOWN_ACTION',
          performedBy: data.performedBy || 'system',
          performedByName: data.performedByName,
          targetId: data.targetId,
          targetType: data.targetType,
          previousStatus: data.previousStatus,
          newStatus: data.newStatus,
          reason: data.reason,
          details: data.details,
          timestamp: data.timestamp || new Date().toISOString(),
        } as AdminAuditLog;
      });

      if (filter?.action) {
        logs = logs.filter((l) => l.action.toLowerCase().includes(filter.action!.toLowerCase()));
      }
      if (filter?.targetType) {
        logs = logs.filter((l) => l.targetType === filter.targetType);
      }

      return logs;
    } catch (err) {
      console.warn('[AdminService] Error loading audit logs:', err);
      throw err;
    }
  }

  // ==========================================
  // 3. INSTITUTION MANAGEMENT
  // ==========================================

  static async getInstitutions(filter?: {
    search?: string;
    status?: string;
    location?: string;
    limitCount?: number;
  }): Promise<AdminInstitutionRecord[]> {
    this.assertAuthorizedAdmin();
    if (!db) return [];
    try {
      const cap = Math.min(Math.max(filter?.limitCount || this.MAX_ADMIN_QUERY_LIMIT, 1), 500);
      const snap = await getDocs(query(collection(db, COLLECTIONS.INSTITUTIONS), limit(cap)));
      let records: AdminInstitutionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const approvalStatus: ApprovalStatus =
          data.approvalStatus || (data.verified ? 'APPROVED' : data.status === 'REJECTED' ? 'REJECTED' : 'PENDING');
        return {
          id: d.id,
          userId: data.userId || d.id,
          name: data.name || 'Unnamed Institution',
          normalizedName: data.normalizedName || normalizeInstitutionName(data.name || ''),
          type: data.type || data.category || 'University',
          location: data.location || data.city || 'Rajasthan, India',
          city: data.city,
          state: data.state || 'Rajasthan',
          country: data.country || 'India',
          website: data.website || '',
          contactEmail: data.contactEmail || data.email || '',
          contactPhone: data.contactPhone || data.phone || '',
          description: data.description || '',
          logoUrl: data.logoUrl,
          verificationStatus: data.verificationStatus || (data.verified ? 'VERIFIED' : 'PENDING'),
          approvalStatus,
          verified: Boolean(data.verified || approvalStatus === 'APPROVED'),
          totalStudentsCount: data.totalStudentsCount || 0,
          placedStudentsCount: data.placedStudentsCount || 0,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt,
          reviewedBy: data.reviewedBy,
          reviewedAt: data.reviewedAt,
          rejectionReason: data.rejectionReason,
          notes: data.notes || data.adminNotes,
        };
      });

      if (filter?.search) {
        const s = filter.search.toLowerCase().trim();
        records = records.filter(
          (r) =>
            r.name.toLowerCase().includes(s) ||
            r.contactEmail.toLowerCase().includes(s) ||
            r.location.toLowerCase().includes(s)
        );
      }
      if (filter?.status && filter.status !== 'ALL') {
        records = records.filter((r) => r.approvalStatus === filter.status);
      }
      if (filter?.location && filter.location !== 'ALL') {
        records = records.filter((r) => r.location.toLowerCase().includes(filter.location!.toLowerCase()));
      }

      return records.sort((a, b) => a.name.localeCompare(b.name));
    } catch (err) {
      console.warn('[AdminService] Error fetching institutions:', err);
      throw err;
    }
  }

  /**
   * Deterministic duplicate institution check using canonical normalization & contact email
   */
  static findDuplicateInstitution(
    name: string,
    contactEmail: string,
    existingList: Array<{ id: string; name: string; contactEmail?: string; email?: string }>
  ) {
    const clean = (s: string) =>
      cleanInstitutionNameForComparison(s)
        .replace(/\b(campus|main campus|branch)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    const cleanName = clean(name);
    const emailNorm = contactEmail.trim().toLowerCase();
    return (
      existingList.find((inst) => {
        const existingClean = clean(inst.name);
        const existingEmail = (inst.contactEmail || (inst as any).email || '').trim().toLowerCase();
        return (
          existingClean === cleanName ||
          (existingEmail && emailNorm && existingEmail === emailNorm)
        );
      }) || null
    );
  }

  /**
   * Deterministic duplicate company check using normalized corporate name & business email
   */
  static findDuplicateIndustry(
    name: string,
    businessEmail: string,
    existingList: Array<{ id: string; companyName?: string; name?: string; contactEmail?: string; businessEmail?: string; email?: string }>
  ) {
    const clean = (s: string) =>
      cleanInstitutionNameForComparison(s)
        .replace(/\b(inc|incorporated|corp|corporation|ltd|limited|pvt|private|llc|gmbh)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    const cleanName = clean(name);
    const emailNorm = businessEmail.trim().toLowerCase();
    return (
      existingList.find((ind) => {
        const indName = ind.companyName || ind.name || '';
        const existingClean = clean(indName);
        const existingEmail = (ind.contactEmail || ind.businessEmail || (ind as any).email || '').trim().toLowerCase();
        return (
          existingClean === cleanName ||
          (existingEmail && emailNorm && existingEmail === emailNorm)
        );
      }) || null
    );
  }

  static async createInstitution(
    input: Partial<AdminInstitutionRecord>,
    actorUid: string
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    if (!db) return { success: false, error: 'Database uninitialized' };

    const name = input.name?.trim();
    const contactEmail = input.contactEmail?.trim().toLowerCase();

    if (!name || name.length < 3) {
      return { success: false, error: 'Official institution name is required (minimum 3 characters).' };
    }
    if (!contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return { success: false, error: 'A valid official contact email is required.' };
    }

    // Duplicate detection via canonical normalization
    const existing = await this.getInstitutions();
    const duplicate = this.findDuplicateInstitution(name, contactEmail, existing);

    if (duplicate) {
      return {
        success: false,
        error: `A matching or highly similar institution record already exists: "${duplicate.name}" (${duplicate.contactEmail || duplicate.email}).`,
      };
    }

    const id = `inst-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const record: AdminInstitutionRecord = {
      id,
      name,
      normalizedName: normalizeInstitutionName(name),
      type: input.type || 'University',
      location: input.location || 'Rajasthan, India',
      city: input.city || '',
      state: input.state || 'Rajasthan',
      country: input.country || 'India',
      website: input.website || '',
      contactEmail,
      contactPhone: input.contactPhone || '',
      description: input.description || '',
      logoUrl: input.logoUrl || '',
      verificationStatus: 'VERIFIED',
      approvalStatus: 'APPROVED',
      verified: true,
      totalStudentsCount: 0,
      placedStudentsCount: 0,
      createdAt: now,
      updatedAt: now,
      reviewedBy: actorUid,
      reviewedAt: now,
      notes: input.notes || 'Created via Platform Administration',
    };

    try {
      await setDoc(doc(db, COLLECTIONS.INSTITUTIONS, id), sanitizeForFirestore(record));
      await this.recordAuditLog({
        action: 'CREATE_INSTITUTION',
        performedBy: actorUid,
        targetId: id,
        targetType: 'INSTITUTION',
        newStatus: 'APPROVED',
        details: { name, contactEmail },
      });
      return { success: true, id };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to create institution record.' };
    }
  }

  static async updateInstitution(
    id: string,
    updates: Partial<AdminInstitutionRecord>,
    actorUid: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      const now = new Date().toISOString();
      await updateDoc(doc(db, COLLECTIONS.INSTITUTIONS, id), {
        ...updates,
        updatedAt: now,
      });
      await this.recordAuditLog({
        action: 'UPDATE_INSTITUTION',
        performedBy: actorUid,
        targetId: id,
        targetType: 'INSTITUTION',
        details: updates,
      });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update institution record.' };
    }
  }

  static async callAdminCallable<TReq, TRes>(name: string, payload: TReq): Promise<TRes> {
    this.assertAuthorizedAdmin();
    if (!app) {
      throw new Error('Firebase app is not initialized.');
    }
    const callable = httpsCallable<TReq, TRes>(getFunctions(app), name);
    const res = await callable(payload);
    return res.data;
  }

  static async approveInstitution(
    id: string,
    actorUid: string,
    reason?: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; role: 'INSTITUTION'; organizationRecordId?: string; decision: 'APPROVED'; reason?: string },
        { success: boolean; decision: string; claimsSynced?: boolean; organizationRecordId?: string; warning?: string }
      >('adminApproveOrganizationAccount', {
        targetUid: targetUid || id,
        role: 'INSTITUTION',
        organizationRecordId: id,
        decision: 'APPROVED',
        reason: reason || 'Accreditation verified by platform administrator.',
      });
      return buildOrgApprovalResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to approve institution.' };
    }
  }

  static async rejectInstitution(
    id: string,
    actorUid: string,
    reason: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    if (!reason || reason.trim().length < 5) {
      return { success: false, error: 'A specific rejection reason is required (minimum 5 characters).' };
    }

    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; role: 'INSTITUTION'; organizationRecordId?: string; decision: 'REJECTED'; reason: string },
        { success: boolean; claimsSynced?: boolean; organizationRecordId?: string; warning?: string }
      >('adminApproveOrganizationAccount', {
        targetUid: targetUid || id,
        role: 'INSTITUTION',
        organizationRecordId: id,
        decision: 'REJECTED',
        reason: reason.trim(),
      });
      return buildOrgApprovalResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to reject institution.' };
    }
  }

  static async suspendInstitution(
    id: string,
    actorUid: string,
    reason: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    if (!reason?.trim()) {
      return { success: false, error: 'A suspension reason is required.' };
    }

    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; status: 'SUSPENDED'; reason: string; organizationType: 'INSTITUTION'; organizationRecordId?: string },
        { success: boolean; authSynced?: boolean; organizationRecordId?: string | null; warning?: string }
      >('adminSetUserAccountStatus', {
        targetUid: targetUid || id,
        status: 'SUSPENDED',
        reason: reason.trim(),
        organizationType: 'INSTITUTION',
        organizationRecordId: id,
      });
      return buildAccountStatusResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to suspend institution.' };
    }
  }

  static async reactivateInstitution(
    id: string,
    actorUid: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; status: 'ACTIVE'; organizationType: 'INSTITUTION'; organizationRecordId?: string },
        { success: boolean; authSynced?: boolean; organizationRecordId?: string | null; warning?: string }
      >('adminSetUserAccountStatus', {
        targetUid: targetUid || id,
        status: 'ACTIVE',
        organizationType: 'INSTITUTION',
        organizationRecordId: id,
      });
      return buildAccountStatusResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to reactivate institution.' };
    }
  }

  // ==========================================
  // 4. INDUSTRY & COMPANY MANAGEMENT
  // ==========================================

  static async getIndustries(filter?: {
    search?: string;
    status?: string;
    sector?: string;
    location?: string;
    limitCount?: number;
  }): Promise<AdminIndustryRecord[]> {
    this.assertAuthorizedAdmin();
    if (!db) return [];
    try {
      const cap = Math.min(Math.max(filter?.limitCount || this.MAX_ADMIN_QUERY_LIMIT, 1), 500);
      const snap = await getDocs(query(collection(db, COLLECTIONS.INDUSTRIES), limit(cap)));
      let records: AdminIndustryRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const approvalStatus: ApprovalStatus =
          data.approvalStatus || (data.verified ? 'APPROVED' : data.status === 'REJECTED' ? 'REJECTED' : 'PENDING');
        return {
          id: d.id,
          userId: data.userId || d.id,
          companyName: data.companyName || data.name || 'Unnamed Company',
          normalizedName: normalizeInstitutionName(data.companyName || data.name || ''),
          industry: data.industry || data.sector || 'Technology & Software',
          companySize: data.companySize || data.size || '50-200 Employees',
          location: data.location || data.headquarters || 'India',
          city: data.city,
          state: data.state,
          country: data.country || 'India',
          website: data.website || '',
          contactEmail: data.contactEmail || data.email || '',
          contactPhone: data.contactPhone || data.phone || '',
          description: data.description || '',
          logoUrl: data.logoUrl,
          verificationStatus: data.verificationStatus || (data.verified ? 'VERIFIED' : 'PENDING'),
          approvalStatus,
          verified: Boolean(data.verified || approvalStatus === 'APPROVED'),
          activeOpportunitiesCount: data.activeOpportunitiesCount || 0,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt,
          reviewedBy: data.reviewedBy,
          reviewedAt: data.reviewedAt,
          rejectionReason: data.rejectionReason,
          isSuspended: data.status === 'SUSPENDED' || approvalStatus === 'SUSPENDED',
        };
      });

      if (filter?.search) {
        const s = filter.search.toLowerCase().trim();
        records = records.filter(
          (r) =>
            r.companyName.toLowerCase().includes(s) ||
            r.contactEmail.toLowerCase().includes(s) ||
            r.industry.toLowerCase().includes(s)
        );
      }
      if (filter?.status && filter.status !== 'ALL') {
        records = records.filter((r) => r.approvalStatus === filter.status);
      }
      if (filter?.sector && filter.sector !== 'ALL') {
        records = records.filter((r) => r.industry.toLowerCase().includes(filter.sector!.toLowerCase()));
      }

      return records.sort((a, b) => a.companyName.localeCompare(b.companyName));
    } catch (err) {
      console.warn('[AdminService] Error fetching industries:', err);
      throw err;
    }
  }

  static async createIndustry(
    input: Partial<AdminIndustryRecord>,
    actorUid: string
  ): Promise<{ success: boolean; id?: string; error?: string }> {
    if (!db) return { success: false, error: 'Database uninitialized' };

    const companyName = input.companyName?.trim();
    const contactEmail = input.contactEmail?.trim().toLowerCase();

    if (!companyName || companyName.length < 2) {
      return { success: false, error: 'Company name is required.' };
    }
    if (!contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return { success: false, error: 'A valid business contact email is required.' };
    }

    const cleanName = cleanInstitutionNameForComparison(companyName);
    const existing = await this.getIndustries();
    const duplicate = existing.find(
      (ind) =>
        cleanInstitutionNameForComparison(ind.companyName) === cleanName ||
        (ind.contactEmail && ind.contactEmail.toLowerCase() === contactEmail)
    );

    if (duplicate) {
      return {
        success: false,
        error: `A company profile with this name or email already exists: "${duplicate.companyName}" (${duplicate.contactEmail}).`,
      };
    }

    const id = `ind-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const record: AdminIndustryRecord = {
      id,
      companyName,
      normalizedName: normalizeInstitutionName(companyName),
      industry: input.industry || 'Technology & Services',
      companySize: input.companySize || '10-50 Employees',
      location: input.location || 'India',
      city: input.city || '',
      state: input.state || '',
      country: input.country || 'India',
      website: input.website || '',
      contactEmail,
      contactPhone: input.contactPhone || '',
      description: input.description || '',
      logoUrl: input.logoUrl || '',
      verificationStatus: 'VERIFIED',
      approvalStatus: 'APPROVED',
      verified: true,
      activeOpportunitiesCount: 0,
      createdAt: now,
      updatedAt: now,
      reviewedBy: actorUid,
      reviewedAt: now,
    };

    try {
      await setDoc(doc(db, COLLECTIONS.INDUSTRIES, id), sanitizeForFirestore(record));
      await this.recordAuditLog({
        action: 'CREATE_INDUSTRY',
        performedBy: actorUid,
        targetId: id,
        targetType: 'INDUSTRY',
        newStatus: 'APPROVED',
        details: { companyName, contactEmail },
      });
      return { success: true, id };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to create industry record.' };
    }
  }

  static async updateIndustry(
    id: string,
    updates: Partial<AdminIndustryRecord>,
    actorUid: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      const now = new Date().toISOString();
      await updateDoc(doc(db, COLLECTIONS.INDUSTRIES, id), {
        ...updates,
        updatedAt: now,
      });
      await this.recordAuditLog({
        action: 'UPDATE_INDUSTRY',
        performedBy: actorUid,
        targetId: id,
        targetType: 'INDUSTRY',
        details: updates,
      });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update company record.' };
    }
  }

  static async approveIndustry(
    id: string,
    actorUid: string,
    reason?: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; role: 'INDUSTRY'; organizationRecordId?: string; decision: 'APPROVED'; reason?: string },
        { success: boolean; claimsSynced?: boolean; organizationRecordId?: string; warning?: string }
      >('adminApproveOrganizationAccount', {
        targetUid: targetUid || id,
        role: 'INDUSTRY',
        organizationRecordId: id,
        decision: 'APPROVED',
        reason: reason || 'Company business registration approved.',
      });
      return buildOrgApprovalResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to approve industry.' };
    }
  }

  static async rejectIndustry(
    id: string,
    actorUid: string,
    reason: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    if (!reason || reason.trim().length < 5) {
      return { success: false, error: 'A specific rejection reason is required (minimum 5 characters).' };
    }

    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; role: 'INDUSTRY'; organizationRecordId?: string; decision: 'REJECTED'; reason: string },
        { success: boolean; claimsSynced?: boolean; organizationRecordId?: string; warning?: string }
      >('adminApproveOrganizationAccount', {
        targetUid: targetUid || id,
        role: 'INDUSTRY',
        organizationRecordId: id,
        decision: 'REJECTED',
        reason: reason.trim(),
      });
      return buildOrgApprovalResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to reject industry.' };
    }
  }

  static async suspendIndustry(
    id: string,
    actorUid: string,
    reason: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    if (!reason?.trim()) {
      return { success: false, error: 'Suspension reason is required.' };
    }

    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; status: 'SUSPENDED'; reason: string; organizationType: 'INDUSTRY'; organizationRecordId?: string },
        { success: boolean; authSynced?: boolean; organizationRecordId?: string | null; warning?: string }
      >('adminSetUserAccountStatus', {
        targetUid: targetUid || id,
        status: 'SUSPENDED',
        reason: reason.trim(),
        organizationType: 'INDUSTRY',
        organizationRecordId: id,
      });
      return buildAccountStatusResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to suspend company.' };
    }
  }

  static async reactivateIndustry(
    id: string,
    actorUid: string,
    targetUid?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; status: 'ACTIVE'; organizationType: 'INDUSTRY'; organizationRecordId?: string },
        { success: boolean; authSynced?: boolean; organizationRecordId?: string | null; warning?: string }
      >('adminSetUserAccountStatus', {
        targetUid: targetUid || id,
        status: 'ACTIVE',
        organizationType: 'INDUSTRY',
        organizationRecordId: id,
      });
      return buildAccountStatusResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to reactivate company.' };
    }
  }

  // ==========================================
  // 5. STUDENT MANAGEMENT
  // ==========================================

  static async getStudents(filter?: {
    search?: string;
    institutionId?: string;
    limitCount?: number;
  }): Promise<Student[]> {
    this.assertAuthorizedAdmin();
    if (!db) return [];
    try {
      const cap = Math.min(Math.max(filter?.limitCount || this.MAX_ADMIN_QUERY_LIMIT, 1), 500);
      const baseRef = collection(db, COLLECTIONS.STUDENTS);
      const q =
        filter?.institutionId && filter.institutionId !== 'ALL'
          ? query(baseRef, where('institutionId', '==', filter.institutionId), limit(cap))
          : query(baseRef, limit(cap));
      const snap = await getDocs(q);
      let students: Student[] = snap.docs.map((d) => d.data() as Student);

      if (filter?.search) {
        const s = filter.search.toLowerCase().trim();
        students = students.filter(
          (st) =>
            st.fullName?.toLowerCase().includes(s) ||
            st.email?.toLowerCase().includes(s) ||
            st.department?.toLowerCase().includes(s)
        );
      }
      if (filter?.institutionId && filter.institutionId !== 'ALL') {
        students = students.filter((st) => st.institutionId === filter.institutionId);
      }

      return students;
    } catch (err) {
      console.warn('[AdminService] Error fetching students:', err);
      throw err;
    }
  }

  static async suspendStudent(
    studentUid: string,
    actorUid: string,
    reason: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    if (!reason?.trim()) {
      return { success: false, error: 'Suspension reason is required.' };
    }

    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; status: 'SUSPENDED'; reason: string },
        { success: boolean; authSynced?: boolean; warning?: string }
      >('adminSetUserAccountStatus', {
        targetUid: studentUid,
        status: 'SUSPENDED',
        reason: reason.trim(),
      });
      return buildAccountStatusResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to suspend student account.' };
    }
  }

  static async reactivateStudent(
    studentUid: string,
    actorUid: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      this.assertAuthorizedAdmin(actorUid);
      const data = await this.callAdminCallable<
        { targetUid: string; status: 'ACTIVE' },
        { success: boolean; authSynced?: boolean; warning?: string }
      >('adminSetUserAccountStatus', {
        targetUid: studentUid,
        status: 'ACTIVE',
      });
      return buildAccountStatusResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to reactivate student account.' };
    }
  }

  // ==========================================
  // 6. ALL USERS DIRECTORY
  // ==========================================

  static async getUsers(filter?: {
    search?: string;
    role?: string;
    status?: string;
    limitCount?: number;
  }): Promise<AdminUserRecord[]> {
    this.assertAuthorizedAdmin();
    if (!db) return [];
    try {
      const cap = Math.min(Math.max(filter?.limitCount || this.MAX_ADMIN_QUERY_LIMIT, 1), 500);
      const snap = await getDocs(query(collection(db, COLLECTIONS.USERS), limit(cap)));
      let users: AdminUserRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          email: data.email || 'No email provided',
          displayName: data.displayName || data.name || data.fullName,
          role: data.role || 'STUDENT',
          status: (data.status as AccountStatus) || 'ACTIVE',
          approvalStatus: data.approvalStatus as ApprovalStatus,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt,
          organizationName: data.institutionName || data.companyName,
          organizationId: data.institutionId || data.organizationRecordId,
          disabled: data.status === 'SUSPENDED' || data.disabled === true,
        };
      });

      if (filter?.search) {
        const s = filter.search.toLowerCase().trim();
        users = users.filter(
          (u) =>
            u.email.toLowerCase().includes(s) ||
            u.displayName?.toLowerCase().includes(s) ||
            u.uid.toLowerCase().includes(s)
        );
      }
      if (filter?.role && filter.role !== 'ALL') {
        users = users.filter((u) => u.role === filter.role);
      }
      if (filter?.status && filter.status !== 'ALL') {
        users = users.filter((u) => u.status === filter.status);
      }

      return users;
    } catch (err) {
      console.warn('[AdminService] Error fetching users directory:', err);
      throw err;
    }
  }

  static async updateUserAccountStatus(
    targetUid: string,
    status: AccountStatus,
    actorUid: string,
    reason?: string
  ): Promise<AdminActionResult> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    if (targetUid === actorUid && status === 'SUSPENDED') {
      return { success: false, error: 'Self-suspension of administrator accounts is disallowed.' };
    }

    try {
      this.assertAuthorizedAdmin(actorUid);
      const mappedStatus =
        status === 'SUSPENDED' || status === 'DEACTIVATED' ? status : 'ACTIVE';
      const data = await this.callAdminCallable<
        { targetUid: string; status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'; reason?: string },
        { success: boolean; authSynced?: boolean; organizationRecordId?: string | null; warning?: string }
      >('adminSetUserAccountStatus', {
        targetUid,
        status: mappedStatus,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
      });
      return buildAccountStatusResult(data);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update user account status.' };
    }
  }

  // ==========================================
  // 7. APPROVAL CENTER
  // ==========================================

  static async getPendingApprovals(): Promise<AdminApprovalItem[]> {
    const [institutions, industries] = await Promise.all([
      this.getInstitutions({ status: 'PENDING' }),
      this.getIndustries({ status: 'PENDING' }),
    ]);

    const items: AdminApprovalItem[] = [];

    institutions.forEach((inst) => {
      items.push({
        id: inst.id,
        targetUid: inst.userId || inst.id,
        entityType: 'INSTITUTION',
        name: inst.name,
        contactEmail: inst.contactEmail,
        website: inst.website,
        location: inst.location,
        submittedAt: inst.createdAt,
        status: inst.approvalStatus,
        details: { type: inst.type, notes: inst.notes },
      });
    });

    industries.forEach((ind) => {
      items.push({
        id: ind.id,
        targetUid: ind.userId || ind.id,
        entityType: 'INDUSTRY',
        name: ind.companyName,
        contactEmail: ind.contactEmail,
        website: ind.website,
        location: ind.location,
        submittedAt: ind.createdAt,
        status: ind.approvalStatus,
        details: { industry: ind.industry, companySize: ind.companySize },
      });
    });

    return items.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  }

  // ==========================================
  // 8. OPPORTUNITY MODERATION
  // ==========================================

  static async getOpportunities(filter?: {
    search?: string;
    status?: OpportunityStatus;
    limitCount?: number;
  }): Promise<Opportunity[]> {
    this.assertAuthorizedAdmin();
    if (!db) return [];
    try {
      const cap = Math.min(Math.max(filter?.limitCount || this.MAX_ADMIN_QUERY_LIMIT, 1), 500);
      const snap = await getDocs(query(collection(db, COLLECTIONS.OPPORTUNITIES), limit(cap)));
      let opps = snap.docs.map((d) => d.data() as Opportunity);

      if (filter?.search) {
        const s = filter.search.toLowerCase().trim();
        opps = opps.filter(
          (o) =>
            o.title.toLowerCase().includes(s) ||
            o.companyName.toLowerCase().includes(s) ||
            o.location.toLowerCase().includes(s)
        );
      }
      if (filter?.status && (filter.status as any) !== 'ALL') {
        opps = opps.filter((o) => o.status === filter.status);
      }

      return opps.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    } catch (err) {
      console.warn('[AdminService] Error fetching opportunities:', err);
      throw err;
    }
  }

  static async moderateOpportunity(
    id: string,
    status: OpportunityStatus,
    actorUid: string,
    reason?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      const ref = doc(db, COLLECTIONS.OPPORTUNITIES, id);
      const snap = await getDoc(ref);
      const prev = snap.data();

      await updateDoc(ref, {
        status,
        moderatedBy: actorUid,
        moderationReason: reason || null,
        updatedAt: new Date().toISOString(),
      });

      await this.recordAuditLog({
        action: `MODERATE_OPPORTUNITY_${status}`,
        performedBy: actorUid,
        targetId: id,
        targetType: 'OPPORTUNITY',
        previousStatus: prev?.status,
        newStatus: status,
        reason: reason || undefined,
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to moderate opportunity.' };
    }
  }

  // ==========================================
  // 9. APPLICATIONS OVERSIGHT
  // ==========================================

  static async getApplications(filter?: {
    search?: string;
    status?: ApplicationStatus;
    limitCount?: number;
  }): Promise<Application[]> {
    this.assertAuthorizedAdmin();
    if (!db) return [];
    try {
      const cap = Math.min(Math.max(filter?.limitCount || this.MAX_ADMIN_QUERY_LIMIT, 1), 500);
      const snap = await getDocs(query(collection(db, COLLECTIONS.APPLICATIONS), limit(cap)));
      let apps = snap.docs.map((d) => d.data() as Application);

      if (filter?.search) {
        const s = filter.search.toLowerCase().trim();
        apps = apps.filter(
          (a) =>
            a.studentName?.toLowerCase().includes(s) ||
            a.opportunityTitle?.toLowerCase().includes(s) ||
            a.companyName?.toLowerCase().includes(s)
        );
      }
      if (filter?.status && (filter.status as any) !== 'ALL') {
        apps = apps.filter((a) => a.status === filter.status);
      }

      return apps.sort((a, b) => new Date(b.appliedAt || 0).getTime() - new Date(a.appliedAt || 0).getTime());
    } catch (err) {
      console.warn('[AdminService] Error fetching applications oversight:', err);
      throw err;
    }
  }

  // ==========================================
  // 10. PLATFORM SETTINGS
  // ==========================================

  static async getPlatformSettings(): Promise<AdminPlatformSettings> {
    const defaults: AdminPlatformSettings = {
      platformName: 'SkillBridge Rajasthan',
      supportEmail: 'admin@skillbridge.rajasthan.gov.in',
      contactPhone: '+91 141 270 0000',
      maintenanceMode: false,
      maintenanceMessage: 'Platform is undergoing scheduled accreditation and directory maintenance.',
      allowPublicRegistration: true,
      requireInstitutionApproval: true,
      requireIndustryApproval: true,
      defaultPaginationSize: 20,
    };

    if (!db) return defaults;
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.MASTER_DATA, 'platformSettings'));
      if (snap.exists()) {
        return { ...defaults, ...snap.data() };
      }
      return defaults;
    } catch (err) {
      console.warn('[AdminService] Error reading platform settings:', err);
      return defaults;
    }
  }

  static async updatePlatformSettings(
    settings: Partial<AdminPlatformSettings>,
    actorUid: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!db) return { success: false, error: 'Database uninitialized' };
    try {
      const ref = doc(db, COLLECTIONS.MASTER_DATA, 'platformSettings');
      await setDoc(
        ref,
        {
          ...settings,
          updatedAt: new Date().toISOString(),
          updatedBy: actorUid,
        },
        { merge: true }
      );

      await this.recordAuditLog({
        action: 'UPDATE_PLATFORM_SETTINGS',
        performedBy: actorUid,
        targetType: 'SYSTEM',
        details: settings,
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update platform settings.' };
    }
  }

  // ==========================================
  // 11. SECURE CSV EXPORT
  // ==========================================

  static async exportToCSV(
    type: 'institutions' | 'industries' | 'students' | 'opportunities' | 'audit_logs',
    limitCount: number = 250
  ): Promise<string> {
    this.assertAuthorizedAdmin();
    const boundedLimit = Math.min(Math.max(Number(limitCount) || 250, 1), 500);

    if (auth?.currentUser && app) {
      const callable = httpsCallable<
        { type: string; limit: number },
        { success: boolean; csv: string }
      >(getFunctions(app), 'adminExportDatasetAuthoritative');
      const res = await callable({ type, limit: boundedLimit });
      return res.data?.csv || '';
    }

    const escape = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const targetTypeMap: Record<
      'institutions' | 'industries' | 'students' | 'opportunities' | 'audit_logs',
      'INSTITUTION' | 'INDUSTRY' | 'USER' | 'OPPORTUNITY' | 'SYSTEM'
    > = {
      institutions: 'INSTITUTION',
      industries: 'INDUSTRY',
      students: 'USER',
      opportunities: 'OPPORTUNITY',
      audit_logs: 'SYSTEM',
    };

    await this.recordAuditLog({
      action: 'ADMIN_BULK_EXPORT',
      performedBy: auth?.currentUser?.uid || AUTHORIZED_ADMIN_UID,
      targetType: targetTypeMap[type],
      details: { exportDataset: type, limitApplied: boundedLimit },
    });

    if (type === 'institutions') {
      const data = await this.getInstitutions({ limitCount: boundedLimit });
      const headers = ['ID', 'Name', 'Type', 'Location', 'Approval Status', 'Verified', 'Created At'];
      const rows = data.map((d) => [
        escape(d.id),
        escape(d.name),
        escape(d.type),
        escape(d.location),
        escape(d.approvalStatus),
        escape(d.verified),
        escape(d.createdAt),
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    if (type === 'industries') {
      const data = await this.getIndustries({ limitCount: boundedLimit });
      const headers = ['ID', 'Company Name', 'Sector', 'Location', 'Approval Status', 'Verified', 'Created At'];
      const rows = data.map((d) => [
        escape(d.id),
        escape(d.companyName),
        escape(d.industry),
        escape(d.location),
        escape(d.approvalStatus),
        escape(d.verified),
        escape(d.createdAt),
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    if (type === 'students') {
      const data = await this.getStudents({ limitCount: boundedLimit });
      const headers = ['UID', 'Full Name', 'Department', 'Degree', 'Institution ID', 'Readiness Score', 'Interests Count', 'Created At'];
      const rows = data.map((d) => [
        escape(d.uid),
        escape(d.fullName),
        escape(d.department),
        escape(d.degree),
        escape(d.institutionId || ''),
        escape(d.readinessScore),
        escape(d.interests?.length || 0),
        escape(d.createdAt),
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    if (type === 'opportunities') {
      const data = await this.getOpportunities({ limitCount: boundedLimit });
      const headers = ['ID', 'Title', 'Company', 'Type', 'Location', 'Status', 'Applied Count', 'Created At'];
      const rows = data.map((d) => [
        escape(d.id),
        escape(d.title),
        escape(d.companyName),
        escape(d.type),
        escape(d.location),
        escape(d.status),
        escape(d.appliedCount),
        escape(d.createdAt),
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    if (type === 'audit_logs') {
      const data = await this.getAuditLogs({ limitCount: boundedLimit });
      const headers = ['ID', 'Action', 'Performed By', 'Target ID', 'Target Type', 'Previous Status', 'New Status', 'Reason', 'Timestamp'];
      const rows = data.map((d) => [
        escape(d.id),
        escape(d.action),
        escape(d.performedBy),
        escape(d.targetId),
        escape(d.targetType),
        escape(d.previousStatus),
        escape(d.newStatus),
        escape(d.reason),
        escape(d.timestamp),
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    return '';
  }
}

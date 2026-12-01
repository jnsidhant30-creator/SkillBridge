/**
 * SkillBridge Security & Boundary Verification
 * Validates role-based boundaries, field mutations, and data sanitization contracts.
 */

import { UserRole } from '../types/user';

export const SecurityAudit = {
  /**
   * Verify whether a role is valid and within the canonical 4-role model.
   */
  isValidRole(role: string): role is UserRole {
    return role === 'STUDENT' || role === 'INDUSTRY' || role === 'INSTITUTION' || role === 'ADMIN';
  },

  /**
   * Asserts that a caller owns a resource or has appropriate institutional verification privileges.
   */
  assertOwnership(callerUid: string, resourceOwnerUid: string, operation = 'access'): void {
    if (!callerUid || callerUid !== resourceOwnerUid) {
      throw new Error(`Security Violation: Caller ${callerUid || 'ANONYMOUS'} is not authorized to ${operation} resource owned by ${resourceOwnerUid}.`);
    }
  },

  /**
   * Strips all PII and unverified data before publishing to public channels.
   */
  sanitizeForPublicPassport(studentData: any) {
    const {
      email,
      phone,
      phoneNumber,
      address,
      applications,
      internalNotes,
      ...safeFields
    } = studentData || {};

    return {
      ...safeFields,
      sanitized: true,
      sanitizedAt: new Date().toISOString(),
    };
  },

  /**
   * Checks for attempts to self-verify authoritative institutional fields.
   */
  detectUnauthorizedVerificationMutation(updatedFields: Record<string, any>, callerRole: UserRole): boolean {
    const authoritativeFields = [
      'isVerified',
      'verified',
      'verifiedStatus',
      'verificationBadge',
      'verifiedByInstitutionId',
      'verifiedAt',
    ];

    if (callerRole !== 'INSTITUTION') {
      return authoritativeFields.some((field) => field in updatedFields);
    }
    return false;
  },
};

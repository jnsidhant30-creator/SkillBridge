/**
 * Canonical Authentication & Authorization Constants
 * SkillBridge Platform
 */

/**
 * The single explicitly authorized Firebase UID for platform administration.
 * All other UIDs are denied access to administrative routes and Firestore mutations,
 * regardless of Firestore document roles or client-side claims.
 */
export const AUTHORIZED_ADMIN_UID = 'vSqv8j3sima1LUvFSsaphAiwdKe2';

/**
 * Helper to verify whether a given UID is the explicitly authorized platform administrator.
 */
export function isAuthorizedAdminUid(uid?: string | null): boolean {
  if (!uid) return false;
  return uid === AUTHORIZED_ADMIN_UID;
}

import { UserRole } from '../types/user';

export type MentorshipStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'COMPLETED'
  | 'CANCELLED';

export const MENTORSHIP_TRANSITIONS: Record<MentorshipStatus, MentorshipStatus[]> = {
  PENDING: ['ACCEPTED', 'DECLINED', 'CANCELLED'],
  ACCEPTED: ['COMPLETED'],
  DECLINED: [],
  COMPLETED: [],
  CANCELLED: [],
};

export interface MentorshipTransitionResult {
  valid: boolean;
  reason?: string;
}

/**
 * Deterministic mentorship request lifecycle engine.
 * - PENDING -> ACCEPTED (Industry mentor only)
 * - PENDING -> DECLINED (Industry mentor only)
 * - PENDING -> CANCELLED (Student requester only)
 * - ACCEPTED -> COMPLETED (Industry mentor only)
 * - All other transitions and cross-role violations rejected.
 */
export function validateMentorshipTransition(
  current: MentorshipStatus,
  next: MentorshipStatus,
  actorRole: UserRole,
  isRequester: boolean,
  isTargetIndustry: boolean
): MentorshipTransitionResult {
  if (current === next) return { valid: true };

  const allowed = MENTORSHIP_TRANSITIONS[current] || [];
  if (!allowed.includes(next)) {
    return {
      valid: false,
      reason: `Invalid transition from ${current} to ${next}.`,
    };
  }

  // PENDING -> CANCELLED: Can only be done by the student requester
  if (next === 'CANCELLED') {
    if (!isRequester || actorRole !== 'STUDENT') {
      return {
        valid: false,
        reason: 'Only the student requester can cancel a pending mentorship request.',
      };
    }
    return { valid: true };
  }

  // PENDING -> ACCEPTED or DECLINED: Can only be done by the target industry mentor
  if (next === 'ACCEPTED' || next === 'DECLINED') {
    if (isRequester) {
      return {
        valid: false,
        reason: 'Requesters cannot accept or decline their own mentorship requests.',
      };
    }
    if (actorRole !== 'INDUSTRY' || !isTargetIndustry) {
      return {
        valid: false,
        reason: 'Only the targeted industry mentor can accept or decline this mentorship request.',
      };
    }
    return { valid: true };
  }

  // ACCEPTED -> COMPLETED: Can only be done by the target industry mentor
  if (next === 'COMPLETED') {
    if (actorRole !== 'INDUSTRY' || !isTargetIndustry) {
      return {
        valid: false,
        reason: 'Only the industry mentor can mark the mentorship as completed.',
      };
    }
    return { valid: true };
  }

  return { valid: true };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlacementStatus } from '../types/placement';
import { UserRole } from '../types/user';

/**
 * Pure, deterministic placement status transition map.
 * Defines strictly authorized next states from any given status.
 */
export const PLACEMENT_TRANSITIONS: Record<PlacementStatus, PlacementStatus[]> = {
  OFFERED: ['ACCEPTED', 'DECLINED', 'CANCELLED'],
  ACCEPTED: ['JOINED', 'CANCELLED'],
  JOINED: ['COMPLETED'],
  DECLINED: [],
  COMPLETED: [],
  CANCELLED: [],
};

export interface PlacementTransitionValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Returns true if the status is terminal (no further transitions permitted).
 */
export function isTerminalPlacementStatus(status: PlacementStatus): boolean {
  return status === 'DECLINED' || status === 'COMPLETED' || status === 'CANCELLED';
}

/**
 * Returns allowed next placement statuses for a given role.
 */
export function getAllowedPlacementTransitions(
  currentStatus: PlacementStatus,
  actorRole: UserRole
): PlacementStatus[] {
  if (isTerminalPlacementStatus(currentStatus)) {
    return [];
  }
  const allPossible = PLACEMENT_TRANSITIONS[currentStatus] || [];
  return allPossible.filter((next) => validatePlacementTransition(currentStatus, next, actorRole).valid);
}

/**
 * Returns whether a transition between two placement statuses is valid.
 */
export function canTransitionPlacementStatus(
  currentStatus: PlacementStatus,
  nextStatus: PlacementStatus,
  actorRole: UserRole
): boolean {
  return validatePlacementTransition(currentStatus, nextStatus, actorRole).valid;
}

/**
 * Interview status transitions map.
 */
export const INTERVIEW_TRANSITIONS: Record<string, string[]> = {
  SCHEDULED: ['COMPLETED', 'CANCELLED', 'RESCHEDULED'],
  RESCHEDULED: ['COMPLETED', 'CANCELLED', 'SCHEDULED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function isTerminalInterviewStatus(status: string): boolean {
  return status === 'COMPLETED' || status === 'CANCELLED';
}

export function canTransitionInterviewStatus(
  currentStatus: string,
  nextStatus: string,
  actorRole: UserRole
): boolean {
  if (currentStatus === nextStatus) return true;
  if (isTerminalInterviewStatus(currentStatus)) return false;
  if (actorRole === 'INSTITUTION') return false;
  const allowed = INTERVIEW_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

export function getAllowedInterviewTransitions(
  currentStatus: string,
  actorRole: UserRole
): string[] {
  if (isTerminalInterviewStatus(currentStatus)) return [];
  const allowed = INTERVIEW_TRANSITIONS[currentStatus] || [];
  return allowed.filter((next) => canTransitionInterviewStatus(currentStatus, next, actorRole));
}

export function assertPlacementPermission(
  action: 'CREATE_OFFER' | 'RESPOND_OFFER' | 'CONFIRM_FULFILLMENT',
  actorRole: UserRole
): void {
  if (action === 'CREATE_OFFER' && actorRole !== 'INDUSTRY') {
    throw new Error('Only industry recruiters can extend formal placement offers.');
  }
  if (action === 'RESPOND_OFFER' && actorRole !== 'STUDENT') {
    throw new Error('Only the student recipient can accept or decline a placement offer.');
  }
  if (action === 'CONFIRM_FULFILLMENT' && actorRole !== 'INDUSTRY') {
    throw new Error('Only employers can confirm candidate joining and completion.');
  }
}

export function assertInterviewPermission(
  action: 'SCHEDULE' | 'COMPLETE' | 'CANCEL',
  actorRole: UserRole
): void {
  if (actorRole !== 'INDUSTRY') {
    throw new Error('Only industry recruiters can schedule or update candidate interviews.');
  }
}

/**
 * Validates whether a placement status transition is permitted given current status,
 * requested status, and caller user role.
 *
 * Rules:
 * - Student can transition:
 *     OFFERED -> ACCEPTED
 *     OFFERED -> DECLINED
 * - Industry can transition:
 *     OFFERED -> CANCELLED
 *     ACCEPTED -> JOINED
 *     ACCEPTED -> CANCELLED
 *     JOINED -> COMPLETED
 * - Institution:
 *     Strictly read-only / aggregate analytics; cannot mutate placement status.
 */
export function validatePlacementTransition(
  currentStatus: PlacementStatus,
  nextStatus: PlacementStatus,
  actorRole: UserRole
): PlacementTransitionValidationResult {
  if (currentStatus === nextStatus) {
    return { valid: true };
  }

  if (isTerminalPlacementStatus(currentStatus)) {
    return {
      valid: false,
      reason: `Placement is in terminal state "${currentStatus}". No further transitions are permitted.`,
    };
  }

  const allowedNext = PLACEMENT_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    return {
      valid: false,
      reason: `Invalid transition from "${currentStatus}" to "${nextStatus}". Allowed: ${allowedNext.join(', ') || 'none'}.`,
    };
  }

  // Role-based restrictions
  if (actorRole === 'STUDENT') {
    if (currentStatus === 'OFFERED' && (nextStatus === 'ACCEPTED' || nextStatus === 'DECLINED')) {
      return { valid: true };
    }
    return {
      valid: false,
      reason: `Students can only ACCEPT or DECLINE an OFFERED placement. Status "${nextStatus}" requires employer recording.`,
    };
  }

  if (actorRole === 'INDUSTRY') {
    if (nextStatus === 'DECLINED') {
      return {
        valid: false,
        reason: 'DECLINED status is student-controlled.',
      };
    }
    return { valid: true };
  }

  if (actorRole === 'INSTITUTION') {
    return {
      valid: false,
      reason: 'Institutions cannot modify placement records; access is restricted to authorized aggregates.',
    };
  }

  return { valid: false, reason: 'Unauthorized role.' };
}

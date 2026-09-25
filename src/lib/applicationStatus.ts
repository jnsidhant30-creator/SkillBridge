import { ApplicationStatus } from '../types/application';
import { UserRole } from '../types/user';

export const APPLICATION_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  APPLIED: ['UNDER_REVIEW', 'REJECTED', 'WITHDRAWN'],
  UNDER_REVIEW: ['SHORTLISTED', 'REJECTED'],
  SHORTLISTED: ['INTERVIEW', 'REJECTED'],
  INTERVIEW: ['SELECTED', 'REJECTED', 'SHORTLISTED'],
  SELECTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export interface TransitionValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Deterministic application state transition validator.
 * Enforces strict recruiter/institution authorization:
 * - Students can only withdraw their own application when in APPLIED status.
 * - Industry partners can transition applicants along canonical recruitment pipelines.
 */
export function validateApplicationTransition(
  currentStatus: ApplicationStatus,
  nextStatus: ApplicationStatus,
  actorRole: UserRole
): TransitionValidationResult {
  if (actorRole === 'STUDENT') {
    if (currentStatus === 'APPLIED' && nextStatus === 'WITHDRAWN') {
      return { valid: true };
    }
    return {
      valid: false,
      reason: 'Students are strictly forbidden from modifying authoritative application status.',
    };
  }

  if (actorRole === 'INSTITUTION') {
    return {
      valid: false,
      reason: 'Institution users cannot advance recruitment stages. Recruitment status transitions are restricted to Industry partners.',
    };
  }

  if (currentStatus === nextStatus) {
    return { valid: true };
  }

  // WITHDRAWN is strictly student-controlled; recruiters cannot withdraw student applications
  if (actorRole === 'INDUSTRY' && nextStatus === 'WITHDRAWN') {
    return {
      valid: false,
      reason: 'Industry recruiters cannot withdraw student applications. Withdrawal is student-controlled.',
    };
  }

  if (isTerminalApplicationStatus(currentStatus)) {
    return {
      valid: false,
      reason: `Application is in terminal state "${currentStatus}". No further status transitions are permitted.`,
    };
  }

  const allowedNext = APPLICATION_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    return {
      valid: false,
      reason: `Illegal state transition from ${currentStatus} to ${nextStatus}. Allowed: ${allowedNext.filter((s) => s !== 'WITHDRAWN').join(', ') || 'None (Terminal)'}.`,
    };
  }

  return { valid: true };
}

export function isTerminalApplicationStatus(status: ApplicationStatus): boolean {
  return status === 'SELECTED' || status === 'REJECTED' || status === 'WITHDRAWN';
}

/**
 * Returns allowed next transitions for a given status and role.
 */
export function getAllowedTransitions(
  currentStatus: ApplicationStatus,
  actorRole: UserRole
): ApplicationStatus[] {
  if (actorRole === 'STUDENT' || actorRole === 'INSTITUTION') {
    return actorRole === 'STUDENT' && currentStatus === 'APPLIED' ? ['WITHDRAWN'] : [];
  }

  if (isTerminalApplicationStatus(currentStatus)) {
    return [];
  }

  const raw = APPLICATION_TRANSITIONS[currentStatus] || [];
  if (actorRole === 'INDUSTRY') {
    return raw.filter((s) => s !== 'WITHDRAWN');
  }

  return raw;
}

import { UserRole } from '../types/user';

export type InterviewStatus =
  | 'SCHEDULED'
  | 'RESCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED';

export const INTERVIEW_TRANSITIONS: Record<InterviewStatus, InterviewStatus[]> = {
  SCHEDULED: ['RESCHEDULED', 'COMPLETED', 'CANCELLED'],
  RESCHEDULED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export interface InterviewTransitionResult {
  valid: boolean;
  reason?: string;
}

/**
 * Deterministic interview status transitions.
 */
export function validateInterviewTransition(
  current: InterviewStatus,
  next: InterviewStatus,
  actorRole: UserRole
): InterviewTransitionResult {
  if (current === next) return { valid: true };

  const allowed = INTERVIEW_TRANSITIONS[current] || [];
  if (!allowed.includes(next)) {
    return {
      valid: false,
      reason: `Invalid transition from ${current} to ${next}.`,
    };
  }

  // Only Industry or Institution can mark an interview as completed with feedback
  if (next === 'COMPLETED' && actorRole === 'STUDENT') {
    return {
      valid: false,
      reason: 'Only industry recruiters or institutional coordinators can conclude interviews.',
    };
  }

  return { valid: true };
}

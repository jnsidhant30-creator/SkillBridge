/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type NotificationType =
  | 'APPLICATION_UPDATE'
  | 'INTERVIEW_UPDATE'
  | 'PLACEMENT_UPDATE'
  | 'MENTORSHIP_UPDATE'
  | 'LEARNING_UPDATE'
  | 'CAREER_UPDATE'
  | 'SYSTEM';

export type NotificationEntityType =
  | 'APPLICATION'
  | 'INTERVIEW'
  | 'PLACEMENT'
  | 'MENTORSHIP'
  | 'OPPORTUNITY'
  | 'LEARNING_RESOURCE'
  | 'CAREER_TARGET';

export interface AppNotification {
  id: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: NotificationEntityType;
  entityId?: string;
  actionUrl?: string;
  isRead: boolean;
  createdAt: string; // ISO string
  readAt?: string; // ISO string
}

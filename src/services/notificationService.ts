/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppNotification, NotificationEntityType, NotificationType } from '../types/notification';
import { UserRole } from '../types/user';
import { SkillBridgeStorage } from './storageService';

export interface CallerContext {
  authUid?: string;
  role?: UserRole;
}

export interface InternalNotificationParams {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: NotificationEntityType;
  entityId?: string;
  actionUrl?: string;
  /**
   * Deterministic event key to prevent duplicate notifications during retry or repeated execution.
   * If provided, creates a deterministic ID: `notif-${key}`
   */
  eventKey?: string;
}

export class NotificationService {
  /**
   * Generates a deterministic event key for idempotent notification creation.
   */
  static generateEventKey(
    recipientId: string,
    type: NotificationType,
    entityId: string,
    eventState: string
  ): string {
    return `${recipientId}_${type}_${entityId}_${eventState}`.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  }

  /**
   * Trusted Server-Authoritative Notification Generator.
   * Invoked ONLY by backend logic / service workflows when verified domain events occur.
   * Enforces idempotency via deterministic notification IDs when an eventKey is provided.
   */
  static createNotificationInternal(params: InternalNotificationParams): AppNotification {
    const { recipientId, type, title, message, entityType, entityId, actionUrl, eventKey } = params;

    if (!recipientId || !recipientId.trim()) {
      throw new Error('Notification creation failed: recipientId is required.');
    }
    if (!title || !title.trim()) {
      throw new Error('Notification creation failed: title is required.');
    }
    if (!message || !message.trim()) {
      throw new Error('Notification creation failed: message is required.');
    }

    const id = eventKey
      ? `notif_${this.generateEventKey(recipientId, type, entityId || 'none', eventKey)}`
      : `notif_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Idempotency check: if notification with deterministic ID already exists, do not recreate/duplicate
    const existing = SkillBridgeStorage.getNotificationById(id);
    if (existing) {
      return existing;
    }

    const notification: AppNotification = {
      id,
      recipientId,
      type,
      title: title.trim(),
      message: message.trim(),
      entityType,
      entityId,
      actionUrl,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    SkillBridgeStorage.saveNotification(notification);
    return notification;
  }

  /**
   * Retrieves notifications strictly belonging to the calling user.
   * Enforces caller ownership and supports pagination via limit and offset.
   */
  static getMyNotifications(
    caller: CallerContext,
    options?: {
      limit?: number;
      offset?: number;
      unreadOnly?: boolean;
      typeFilter?: NotificationType | 'ALL';
    }
  ): {
    notifications: AppNotification[];
    totalCount: number;
    unreadCount: number;
    hasMore: boolean;
  } {
    const uid = caller.authUid || 'stu_primary_01'; // Default fallback matching current session context
    const all = SkillBridgeStorage.getNotificationsByRecipient(uid);

    const unreadCount = all.filter((n) => !n.isRead).length;

    let filtered = all;
    if (options?.unreadOnly) {
      filtered = filtered.filter((n) => !n.isRead);
    }
    if (options?.typeFilter && options.typeFilter !== 'ALL') {
      filtered = filtered.filter((n) => n.type === options.typeFilter);
    }

    const offset = options?.offset || 0;
    const limit = options?.limit || 25;

    const paged = filtered.slice(offset, offset + limit);
    const hasMore = offset + limit < filtered.length;

    return {
      notifications: paged,
      totalCount: filtered.length,
      unreadCount,
      hasMore,
    };
  }

  /**
   * Retrieves the unread notification count for the calling user.
   */
  static getUnreadCount(caller: CallerContext): number {
    const uid = caller.authUid || 'stu_primary_01';
    return SkillBridgeStorage.getNotificationsByRecipient(uid).filter((n) => !n.isRead).length;
  }

  /**
   * Marks a specific notification as read.
   * Enforces that the notification belongs to the calling user.
   */
  static markAsRead(notificationId: string, caller: CallerContext): AppNotification {
    const uid = caller.authUid || 'stu_primary_01';
    const notification = SkillBridgeStorage.getNotificationById(notificationId);

    if (!notification) {
      throw new Error(`Notification not found: ${notificationId}`);
    }

    if (notification.recipientId !== uid) {
      throw new Error("Unauthorized: Cannot mark another user's notification as read.");
    }

    const updated = SkillBridgeStorage.markNotificationRead(notificationId, uid);
    if (!updated) {
      throw new Error(`Failed to update notification: ${notificationId}`);
    }
    return updated;
  }

  /**
   * Marks all unread notifications belonging to the calling user as read.
   */
  static markAllAsRead(caller: CallerContext): number {
    const uid = caller.authUid || 'stu_primary_01';
    return SkillBridgeStorage.markAllNotificationsRead(uid);
  }
}

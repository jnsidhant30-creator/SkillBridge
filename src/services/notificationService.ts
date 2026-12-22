/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AppNotification, NotificationEntityType, NotificationType } from '../types/notification';
import { UserRole } from '../types/user';
import { SkillBridgeStorage } from './storageService';
import { auth, db } from '../lib/firebase';
import { isUnitTestFixtureMode } from '../lib/runtimeMode';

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
  eventKey?: string;
}

function normalizeFirestoreNotification(id: string, data: Record<string, any>): AppNotification {
  const created =
    typeof data.createdAt === 'string'
      ? data.createdAt
      : data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString();
  const readAt =
    typeof data.readAt === 'string'
      ? data.readAt
      : data.readAt?.toDate?.()?.toISOString?.();

  return {
    id,
    recipientId: String(data.recipientId || data.userId || ''),
    type: (data.type as NotificationType) || 'SYSTEM',
    title: String(data.title || 'Platform Update'),
    message: String(data.message || ''),
    entityType: data.entityType,
    entityId: data.entityId,
    actionUrl: data.actionUrl,
    isRead: Boolean(data.isRead ?? data.read ?? false),
    createdAt: created,
    ...(readAt ? { readAt } : {}),
  };
}

export class NotificationService {
  static generateEventKey(
    recipientId: string,
    type: NotificationType,
    entityId: string,
    eventState: string
  ): string {
    return `${recipientId}_${type}_${entityId}_${eventState}`.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  }

  /**
   * Authoritative notifications are generated server-side (Cloud Functions).
   * Unit-test fixture mode retains internal generation for offline state-machine tests only.
   */
  static createNotificationInternal(params: InternalNotificationParams): AppNotification {
    if (!isUnitTestFixtureMode()) {
      throw new Error(
        'Forbidden: Client applications cannot forge authoritative notifications directly.'
      );
    }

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
   * Authoritative paginated Firestore notifications query for the authenticated recipient.
   */
  static async fetchMyNotifications(
    caller: CallerContext,
    options?: {
      limit?: number;
      offset?: number;
      unreadOnly?: boolean;
      typeFilter?: NotificationType | 'ALL';
    }
  ): Promise<{
    notifications: AppNotification[];
    totalCount: number;
    unreadCount: number;
    hasMore: boolean;
  }> {
    if (isUnitTestFixtureMode()) {
      return this.getMyNotifications(caller, options);
    }

    const uid = auth?.currentUser?.uid;
    if (!uid || !db) {
      return { notifications: [], totalCount: 0, unreadCount: 0, hasMore: false };
    }
    if (caller.authUid && caller.authUid !== uid) {
      throw new Error("Unauthorized: Cannot read another user's notifications.");
    }

    const cap = Math.min(Math.max(options?.limit || 30, 1), 100);
    const snap = await getDocs(
      query(
        collection(db, 'notifications'),
        where('recipientId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(cap)
      )
    );

    const all = snap.docs.map((d) => normalizeFirestoreNotification(d.id, d.data() as Record<string, any>));
    const unreadCount = all.filter((n) => !n.isRead).length;

    let filtered = all;
    if (options?.unreadOnly) {
      filtered = filtered.filter((n) => !n.isRead);
    }
    if (options?.typeFilter && options.typeFilter !== 'ALL') {
      filtered = filtered.filter((n) => n.type === options.typeFilter);
    }

    const offset = options?.offset || 0;
    const paged = filtered.slice(offset, offset + cap);
    return {
      notifications: paged,
      totalCount: filtered.length,
      unreadCount,
      hasMore: offset + cap < filtered.length || snap.size >= cap,
    };
  }

  static async markAsReadAsync(notificationId: string, caller: CallerContext): Promise<AppNotification> {
    if (isUnitTestFixtureMode()) {
      return this.markAsRead(notificationId, caller);
    }
    const uid = auth?.currentUser?.uid;
    if (!uid || !db) {
      throw new Error('Authentication required to update notification.');
    }
    if (caller.authUid && caller.authUid !== uid) {
      throw new Error("Unauthorized: Cannot mark another user's notification as read.");
    }
    const ref = doc(db, 'notifications', notificationId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error(`Notification not found: ${notificationId}`);
    }
    const existing = normalizeFirestoreNotification(snap.id, snap.data() as Record<string, any>);
    if (existing.recipientId !== uid) {
      throw new Error("Unauthorized: Cannot mark another user's notification as read.");
    }
    const readAt = new Date().toISOString();
    await updateDoc(ref, { isRead: true, readAt });
    return { ...existing, isRead: true, readAt };
  }

  static async markAllAsReadAsync(caller: CallerContext): Promise<number> {
    if (isUnitTestFixtureMode()) {
      return this.markAllAsRead(caller);
    }
    const uid = auth?.currentUser?.uid;
    if (!uid || !db) {
      throw new Error('Authentication required to update notifications.');
    }
    if (caller.authUid && caller.authUid !== uid) {
      throw new Error("Unauthorized: Cannot modify another user's notifications.");
    }
    const snap = await getDocs(
      query(
        collection(db, 'notifications'),
        where('recipientId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(100)
      )
    );
    const unreadDocs = snap.docs.filter((d) => {
      const data = d.data() || {};
      return !(data.isRead ?? data.read ?? false);
    });
    if (unreadDocs.length === 0) return 0;

    const readAt = new Date().toISOString();
    const batch = writeBatch(db);
    unreadDocs.forEach((d) => batch.update(d.ref, { isRead: true, readAt }));
    await batch.commit();
    return unreadDocs.length;
  }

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
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous NotificationService.getMyNotifications is disabled in runtime; use fetchMyNotifications().');
    }
    const uid = caller.authUid || 'stu_primary_01';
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
    const lim = options?.limit || 25;
    const paged = filtered.slice(offset, offset + lim);

    return {
      notifications: paged,
      totalCount: filtered.length,
      unreadCount,
      hasMore: offset + lim < filtered.length,
    };
  }

  static getUnreadCount(caller: CallerContext): number {
    if (!isUnitTestFixtureMode()) {
      return 0;
    }
    const uid = caller.authUid || 'stu_primary_01';
    return SkillBridgeStorage.getNotificationsByRecipient(uid).filter((n) => !n.isRead).length;
  }

  static markAsRead(notificationId: string, caller: CallerContext): AppNotification {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous NotificationService.markAsRead is disabled in runtime; use markAsReadAsync().');
    }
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

  static markAllAsRead(caller: CallerContext): number {
    if (!isUnitTestFixtureMode()) {
      throw new Error('Synchronous NotificationService.markAllAsRead is disabled in runtime; use markAllAsReadAsync().');
    }
    const uid = caller.authUid || 'stu_primary_01';
    return SkillBridgeStorage.markAllNotificationsRead(uid);
  }
}

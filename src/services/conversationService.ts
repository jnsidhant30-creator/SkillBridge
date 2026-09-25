/**
 * Phase 21 — Conversation Service (Client-Side)
 *
 * Calls Firebase Cloud Functions for privileged operations.
 * Uses Firestore real-time listeners for conversation/message subscriptions.
 */

import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  getDoc,
  getDocs,
  updateDoc,
  Unsubscribe,
  Timestamp,
  QueryDocumentSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, app } from '../lib/firebase';
import type {
  Conversation,
  Message,
  ConversationType,
  CreateConversationInput,
  SendMessageInput,
  MessageAttachment,
} from '../types/conversation';

// ---------------------------------------------------------------------------
// Cloud Function Callables
// ---------------------------------------------------------------------------
function getFns() {
  if (!app) throw new Error('Firebase not initialized');
  return getFunctions(app);
}

export class ConversationService {
  // -----------------------------------------------------------------------
  // 1. Create Conversation (via Cloud Function)
  // -----------------------------------------------------------------------
  static async createConversation(input: CreateConversationInput): Promise<{
    success: boolean;
    conversationId: string;
    existing: boolean;
  }> {
    const fn = httpsCallable(getFns(), 'startConversation');
    const result = await fn(input);
    return result.data as any;
  }

  // -----------------------------------------------------------------------
  // 2. Send Message (via Cloud Function)
  // -----------------------------------------------------------------------
  static async sendMessage(input: SendMessageInput): Promise<{
    success: boolean;
    messageId: string;
  }> {
    const fn = httpsCallable(getFns(), 'sendMessage');
    const result = await fn(input);
    return result.data as any;
  }

  // -----------------------------------------------------------------------
  // 3. Mark Conversation Read (via Cloud Function)
  // -----------------------------------------------------------------------
  static async markConversationRead(conversationId: string): Promise<{ success: boolean }> {
    const fn = httpsCallable(getFns(), 'markConversationRead');
    const result = await fn({ conversationId });
    return result.data as any;
  }

  // -----------------------------------------------------------------------
  // 4. Report Message (via Cloud Function)
  // -----------------------------------------------------------------------
  static async reportMessage(
    conversationId: string,
    messageId: string,
    reason: string
  ): Promise<{ success: boolean; reportId: string }> {
    const fn = httpsCallable(getFns(), 'reportMessage');
    const result = await fn({ conversationId, messageId, reason });
    return result.data as any;
  }

  // -----------------------------------------------------------------------
  // 5. Upload Attachment to Firebase Storage
  // -----------------------------------------------------------------------
  static async uploadAttachment(
    conversationId: string,
    messageId: string,
    file: File
  ): Promise<MessageAttachment> {
    if (!storage) throw new Error('Firebase Storage not initialized');

    const ALLOWED_TYPES = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png',
      'image/jpg',
      'image/jpeg',
    ];
    const MAX_SIZE = 10 * 1024 * 1024;

    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error(`File type "${file.type}" is not allowed.`);
    }
    if (file.size > MAX_SIZE) {
      throw new Error(`File exceeds maximum size of 10 MB.`);
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    const storagePath = `messageAttachments/${conversationId}/${messageId}/${safeName}`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, file);

    return {
      name: file.name,
      storagePath,
      contentType: file.type,
      size: file.size,
    };
  }

  // -----------------------------------------------------------------------
  // 6. Get Attachment Download URL
  // -----------------------------------------------------------------------
  static async getAttachmentUrl(storagePath: string): Promise<string> {
    if (!storage) throw new Error('Firebase Storage not initialized');
    return getDownloadURL(ref(storage, storagePath));
  }

  // -----------------------------------------------------------------------
  // 7. Subscribe to Conversations (Real-time Firestore listener)
  // -----------------------------------------------------------------------
  static subscribeToConversations(
    userId: string,
    callback: (conversations: Conversation[]) => void
  ): Unsubscribe | null {
    if (!db) return null;
    try {
      const q = query(
        collection(db, 'conversations'),
        where('participantIds', 'array-contains', userId),
        orderBy('updatedAt', 'desc')
      );
      return onSnapshot(q, (snapshot) => {
        const convos = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            type: data.type,
            participantIds: data.participantIds,
            relationshipId: data.relationshipId,
            title: data.title,
            createdAt: data.createdAt?.toDate?.()?.toISOString?.() || data.createdAt || '',
            updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || data.updatedAt || '',
            lastMessageAt: data.lastMessageAt?.toDate?.()?.toISOString?.() || data.lastMessageAt || null,
            lastMessagePreview: data.lastMessagePreview || null,
            createdBy: data.createdBy,
            readState: data.readState || {},
          } as Conversation;
        });
        callback(convos);
      }, (err) => {
        console.warn('[ConversationService] Subscription error:', err);
      });
    } catch (e) {
      console.warn('[ConversationService] Subscribe error:', e);
      return null;
    }
  }

  // -----------------------------------------------------------------------
  // 8. Subscribe to Messages (Real-time Firestore listener)
  // -----------------------------------------------------------------------
  static subscribeToMessages(
    conversationId: string,
    callback: (messages: Message[]) => void,
    messageLimit = 50
  ): Unsubscribe | null {
    if (!db) return null;
    try {
      const q = query(
        collection(db, 'conversations', conversationId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(messageLimit)
      );
      return onSnapshot(q, (snapshot) => {
        const msgs = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: data.senderId,
            text: data.text || null,
            attachment: data.attachment || null,
            createdAt: data.createdAt?.toDate?.()?.toISOString?.() || data.createdAt || '',
            updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || data.updatedAt || '',
          } as Message;
        });
        callback(msgs);
      }, (err) => {
        console.warn('[ConversationService] Messages subscription error:', err);
      });
    } catch (e) {
      console.warn('[ConversationService] Messages subscribe error:', e);
      return null;
    }
  }

  // -----------------------------------------------------------------------
  // 9. Load Older Messages (Pagination via Cloud Function)
  // -----------------------------------------------------------------------
  static async loadOlderMessages(
    conversationId: string,
    beforeMessageId: string,
    pageLimit = 30
  ): Promise<Message[]> {
    const fn = httpsCallable(getFns(), 'getMessages');
    const result = await fn({ conversationId, limit: pageLimit, beforeMessageId });
    return (result.data as any)?.messages || [];
  }

  // -----------------------------------------------------------------------
  // 10. Check Unread State for a Participant
  // -----------------------------------------------------------------------
  static hasUnreadMessages(conversation: Conversation, userId: string): boolean {
    if (!conversation.lastMessageAt) return false;
    const readTimestamp = conversation.readState?.[userId];
    if (!readTimestamp) return true; // Never read
    return new Date(conversation.lastMessageAt).getTime() > new Date(readTimestamp).getTime();
  }

  // -----------------------------------------------------------------------
  // 11. Count Unread Conversations
  // -----------------------------------------------------------------------
  static countUnread(conversations: Conversation[], userId: string): number {
    return conversations.filter((c) => this.hasUnreadMessages(c, userId)).length;
  }
}

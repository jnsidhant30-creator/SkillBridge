/**
 * Phase 21 — Conversation & Messaging Types
 */

export type ConversationType = 'MENTORSHIP' | 'APPLICATION' | 'RECRUITMENT' | 'FACULTY_COLLABORATION';

export interface ConversationReadState {
  [participantId: string]: string | null; // ISO timestamp or null
}

export interface Conversation {
  id: string;
  type: ConversationType;
  participantIds: string[];
  relationshipId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  createdBy: string;
  readState: ConversationReadState;
}

export interface MessageAttachment {
  name: string;
  storagePath: string;
  contentType: string;
  size: number;
}

export interface Message {
  id: string;
  senderId: string;
  text: string | null;
  attachment: MessageAttachment | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConversationInput {
  participantUid: string;
  type: ConversationType;
  relationshipId: string;
  title?: string;
}

export interface SendMessageInput {
  conversationId: string;
  text?: string;
  attachment?: MessageAttachment;
}

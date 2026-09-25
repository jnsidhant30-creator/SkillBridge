/**
 * Phase 21 — MessagingView Component
 *
 * Shared messaging UI for Student, Industry, and Institution roles.
 * Uses Firestore real-time listeners for live message updates.
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Send,
  Paperclip,
  ArrowLeft,
  Clock,
  AlertCircle,
  CheckCircle2,
  Users,
  Flag,
  Loader2,
  FileText,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { ConversationService } from '../../services/conversationService';
import type { Conversation, Message, ConversationType } from '../../types/conversation';
import type { UserRole } from '../../types/user';

interface MessagingViewProps {
  activeRole: UserRole;
}

const TYPE_LABELS: Record<ConversationType, string> = {
  MENTORSHIP: 'Mentorship',
  APPLICATION: 'Application',
  RECRUITMENT: 'Recruitment',
  FACULTY_COLLABORATION: 'Faculty Collaboration',
};

const TYPE_COLORS: Record<ConversationType, string> = {
  MENTORSHIP: 'bg-purple-100 text-purple-700 border-purple-200',
  APPLICATION: 'bg-blue-100 text-blue-700 border-blue-200',
  RECRUITMENT: 'bg-amber-100 text-amber-700 border-amber-200',
  FACULTY_COLLABORATION: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

export const MessagingView: React.FC<MessagingViewProps> = ({ activeRole }) => {
  const { currentUser } = useFirebaseAuth();
  const userId = currentUser?.uid || '';

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [reportingMessageId, setReportingMessageId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to conversations
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = ConversationService.subscribeToConversations(userId, (convos) => {
      setConversations(convos);
      setLoading(false);
    });

    return () => { if (unsub) unsub(); };
  }, [userId]);

  // Subscribe to messages when active conversation changes
  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }

    setMessagesLoading(true);
    const unsub = ConversationService.subscribeToMessages(
      activeConversation.id,
      (msgs) => {
        setMessages(msgs);
        setMessagesLoading(false);
      }
    );

    // Mark as read
    ConversationService.markConversationRead(activeConversation.id).catch(() => {});

    return () => { if (unsub) unsub(); };
  }, [activeConversation?.id]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!activeConversation || (!messageText.trim() && !attachmentFile)) return;

    setSending(true);
    setError(null);

    try {
      let attachment = undefined;
      if (attachmentFile) {
        const tempMsgId = `tmp_${Date.now()}`;
        attachment = await ConversationService.uploadAttachment(
          activeConversation.id,
          tempMsgId,
          attachmentFile
        );
      }

      await ConversationService.sendMessage({
        conversationId: activeConversation.id,
        text: messageText.trim() || undefined,
        attachment,
      });

      setMessageText('');
      setAttachmentFile(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ALLOWED = ['application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png', 'image/jpg', 'image/jpeg'];
    const MAX_SIZE = 10 * 1024 * 1024;

    if (!ALLOWED.includes(file.type)) {
      setError('Invalid file type. Allowed: PDF, DOC, DOCX, PNG, JPG.');
      return;
    }
    if (file.size > MAX_SIZE) {
      setError('File exceeds 10 MB limit.');
      return;
    }

    setAttachmentFile(file);
    setError(null);
  };

  const handleReportSubmit = async () => {
    if (!activeConversation || !reportingMessageId || reportReason.trim().length < 5) return;
    setReportSubmitting(true);
    try {
      await ConversationService.reportMessage(activeConversation.id, reportingMessageId, reportReason);
      setReportingMessageId(null);
      setReportReason('');
    } catch (err: any) {
      setError(err?.message || 'Failed to submit report.');
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getOtherParticipantId = (conv: Conversation) => {
    return conv.participantIds.find((p) => p !== userId) || 'Unknown';
  };

  const unreadCount = ConversationService.countUnread(conversations, userId);

  // Format time display
  const formatTime = (isoStr: string | null) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      const now = new Date();
      const diff = now.getTime() - d.getTime();
      if (diff < 60000) return 'Just now';
      if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
      if (diff < 86400000) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch { return ''; }
  };

  if (!userId) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 text-center">
        <AlertCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-800 mb-2">Sign In Required</h2>
        <p className="text-slate-500">Please sign in to access your messages.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden" style={{ height: 'calc(100vh - 220px)', minHeight: '500px' }}>
      <div className="flex h-full">
        {/* Conversation List Sidebar */}
        <div className={`w-full md:w-80 lg:w-96 border-r border-slate-200 flex flex-col ${activeConversation ? 'hidden md:flex' : 'flex'}`}>
          {/* Sidebar Header */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/80">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <MessageSquare className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-bold text-slate-800">Messages</h2>
                {unreadCount > 0 && (
                  <span className="bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                    {unreadCount}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center h-40">
                <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-600 mb-1">No Conversations Yet</p>
                <p className="text-xs text-slate-400">
                  Start a conversation from a mentorship, application, or collaboration.
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = activeConversation?.id === conv.id;
                const hasUnread = ConversationService.hasUnreadMessages(conv, userId);
                return (
                  <button
                    key={conv.id}
                    onClick={() => setActiveConversation(conv)}
                    className={`w-full text-left px-4 py-3 border-b border-slate-100 transition-colors ${
                      isActive
                        ? 'bg-indigo-50 border-l-2 border-l-indigo-500'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${TYPE_COLORS[conv.type]}`}>
                            {TYPE_LABELS[conv.type]}
                          </span>
                          {hasUnread && (
                            <span className="w-2 h-2 bg-indigo-600 rounded-full flex-shrink-0" />
                          )}
                        </div>
                        <p className={`text-sm truncate ${hasUnread ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                          {conv.title}
                        </p>
                        <p className="text-xs text-slate-400 truncate mt-0.5">
                          {conv.lastMessagePreview || 'No messages yet'}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-400 whitespace-nowrap mt-1">
                        {formatTime(conv.lastMessageAt || conv.updatedAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Message Area */}
        <div className={`flex-1 flex flex-col ${!activeConversation ? 'hidden md:flex' : 'flex'}`}>
          {activeConversation ? (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center gap-3">
                <button
                  onClick={() => setActiveConversation(null)}
                  className="md:hidden p-1 text-slate-400 hover:text-slate-600"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-800 truncate">{activeConversation.title}</h3>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${TYPE_COLORS[activeConversation.type]}`}>
                      {TYPE_LABELS[activeConversation.type]}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {activeConversation.participantIds.length} participants
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/30">
                {messagesLoading ? (
                  <div className="flex items-center justify-center h-40">
                    <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 text-center">
                    <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
                    <p className="text-sm text-slate-500 font-medium">No messages yet</p>
                    <p className="text-xs text-slate-400">Start the conversation!</p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === userId;
                    return (
                      <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 relative group ${
                          isMine
                            ? 'bg-indigo-600 text-white rounded-br-md'
                            : 'bg-white text-slate-800 border border-slate-200 rounded-bl-md shadow-sm'
                        }`}>
                          {msg.text && (
                            <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>
                          )}
                          {msg.attachment && (
                            <div className={`flex items-center gap-2 mt-1 text-xs ${isMine ? 'text-indigo-200' : 'text-slate-500'}`}>
                              {msg.attachment.contentType?.startsWith('image/') ? (
                                <ImageIcon className="w-3.5 h-3.5" />
                              ) : (
                                <FileText className="w-3.5 h-3.5" />
                              )}
                              <span className="truncate">{msg.attachment.name}</span>
                              <span className="text-[10px]">
                                ({(msg.attachment.size / 1024).toFixed(0)} KB)
                              </span>
                            </div>
                          )}
                          <div className={`flex items-center justify-between mt-1 ${isMine ? 'text-indigo-300' : 'text-slate-400'}`}>
                            <span className="text-[10px]">{formatTime(msg.createdAt)}</span>
                            {!isMine && (
                              <button
                                onClick={() => setReportingMessageId(msg.id)}
                                className="opacity-0 group-hover:opacity-100 ml-2 p-0.5 rounded hover:bg-slate-100 transition"
                                title="Report message"
                              >
                                <Flag className="w-3 h-3 text-slate-400" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Report Modal */}
              {reportingMessageId && (
                <div className="px-4 py-3 border-t border-amber-200 bg-amber-50">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-amber-800 flex items-center gap-1">
                      <Flag className="w-3.5 h-3.5" /> Report Message
                    </p>
                    <button onClick={() => { setReportingMessageId(null); setReportReason(''); }}>
                      <X className="w-4 h-4 text-amber-600" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Reason for report (min 5 chars)..."
                      className="flex-1 text-sm px-3 py-1.5 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300"
                    />
                    <button
                      onClick={handleReportSubmit}
                      disabled={reportSubmitting || reportReason.trim().length < 5}
                      className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                    >
                      {reportSubmitting ? 'Submitting...' : 'Submit'}
                    </button>
                  </div>
                </div>
              )}

              {/* Error Display */}
              {error && (
                <div className="px-4 py-2 bg-red-50 border-t border-red-100">
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {error}
                  </p>
                </div>
              )}

              {/* Attachment Preview */}
              {attachmentFile && (
                <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-500" />
                  <span className="text-xs text-indigo-700 truncate flex-1">{attachmentFile.name}</span>
                  <span className="text-[10px] text-indigo-500">({(attachmentFile.size / 1024).toFixed(0)} KB)</span>
                  <button onClick={() => setAttachmentFile(null)} className="p-0.5">
                    <X className="w-3.5 h-3.5 text-indigo-500" />
                  </button>
                </div>
              )}

              {/* Message Composer */}
              <div className="px-4 py-3 border-t border-slate-200 bg-white">
                <div className="flex items-end gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    className="hidden"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                    title="Attach file"
                  >
                    <Paperclip className="w-5 h-5" />
                  </button>
                  <textarea
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message..."
                    rows={1}
                    className="flex-1 resize-none text-sm px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-300 bg-slate-50"
                    style={{ maxHeight: '100px' }}
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={sending || (!messageText.trim() && !attachmentFile)}
                    className="p-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
                  >
                    {sending ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Send className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* Empty State */
            <div className="flex-1 flex items-center justify-center bg-slate-50/30">
              <div className="text-center p-8">
                <MessageSquare className="w-14 h-14 text-slate-200 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-slate-700 mb-1">Select a Conversation</h3>
                <p className="text-sm text-slate-400 max-w-sm">
                  Choose a conversation from the sidebar to view messages. Conversations are created through mentorship, applications, and collaborations.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

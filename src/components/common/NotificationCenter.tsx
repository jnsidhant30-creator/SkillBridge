/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  GraduationCap,
  Briefcase,
  Layers,
  Award,
  Sparkles,
  Compass,
  X,
} from 'lucide-react';
import { AppNotification, NotificationType } from '../../types/notification';
import { NotificationService } from '../../services/notificationService';
import { UserRole } from '../../types/user';

interface NotificationCenterProps {
  activeRole: UserRole;
  currentUserId?: string;
  onNavigate?: (actionUrl?: string) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  activeRole,
  currentUserId,
  onNavigate,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<NotificationType | 'ALL'>('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const effectiveUid = currentUserId || (activeRole === 'STUDENT' ? 'stu_primary_01' : activeRole === 'INDUSTRY' ? 'ind-cloudscale' : 'inst-nitk');

  const fetchNotifications = () => {
    try {
      const res = NotificationService.getMyNotifications(
        { authUid: effectiveUid, role: activeRole },
        {
          unreadOnly,
          typeFilter: filter,
          limit: 30,
        }
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      console.warn('[NotificationCenter] Fetch error:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 5000);
    return () => clearInterval(interval);
  }, [effectiveUid, activeRole, filter, unreadOnly]);

  // Close dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleMarkAsRead = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      NotificationService.markAsRead(id, { authUid: effectiveUid, role: activeRole });
      fetchNotifications();
    } catch (err) {
      console.warn('[NotificationCenter] Mark read failed:', err);
    }
  };

  const handleMarkAllAsRead = () => {
    try {
      NotificationService.markAllAsRead({ authUid: effectiveUid, role: activeRole });
      fetchNotifications();
    } catch (err) {
      console.warn('[NotificationCenter] Mark all read failed:', err);
    }
  };

  const handleItemClick = (n: AppNotification) => {
    if (!n.isRead) {
      handleMarkAsRead(n.id);
    }
    if (n.actionUrl) {
      setIsOpen(false);
      if (onNavigate) {
        onNavigate(n.actionUrl);
      } else {
        window.history.pushState({}, '', n.actionUrl);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  };

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'APPLICATION_UPDATE':
        return <Briefcase className="w-4 h-4 text-indigo-400" />;
      case 'INTERVIEW_UPDATE':
        return <Sparkles className="w-4 h-4 text-purple-400" />;
      case 'PLACEMENT_UPDATE':
        return <Award className="w-4 h-4 text-emerald-400" />;
      case 'MENTORSHIP_UPDATE':
        return <GraduationCap className="w-4 h-4 text-amber-400" />;
      case 'LEARNING_UPDATE':
        return <Layers className="w-4 h-4 text-cyan-400" />;
      case 'CAREER_UPDATE':
        return <Compass className="w-4 h-4 text-sky-400" />;
      default:
        return <Bell className="w-4 h-4 text-slate-400" />;
    }
  };

  const formatTimeAgo = (iso: string) => {
    try {
      const diffMs = Date.now() - new Date(iso).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch {
      return 'Recently';
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Bell Button */}
      <button
        id="notification-bell-btn"
        data-testid="notification-bell-btn"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        className="relative p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition border border-transparent hover:border-slate-700/60 focus:outline-none"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            id="notification-badge"
            className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 text-[10px] font-bold text-white bg-indigo-600 rounded-full border-2 border-slate-900 animate-pulse"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown Panel */}
      {isOpen && (
        <div
          id="notification-dropdown-panel"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900/95 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden text-slate-100 divide-y divide-slate-800"
        >
          {/* Header */}
          <div className="p-3.5 bg-slate-800/60 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-sm tracking-tight text-white">Notifications</span>
              {unreadCount > 0 && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center space-x-1">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  title="Mark all as read"
                  className="flex items-center space-x-1 px-2 py-1 text-[11px] text-slate-400 hover:text-white rounded-lg hover:bg-slate-700/50 transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-700/50 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="px-3 py-2 bg-slate-800/40 flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                onClick={() => setFilter('ALL')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                  filter === 'ALL'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('APPLICATION_UPDATE')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition ${
                  filter === 'APPLICATION_UPDATE'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Applications
              </button>
              <button
                onClick={() => setFilter('INTERVIEW_UPDATE')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition ${
                  filter === 'INTERVIEW_UPDATE'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Interviews
              </button>
              <button
                onClick={() => setFilter('PLACEMENT_UPDATE')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition ${
                  filter === 'PLACEMENT_UPDATE'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Placements
              </button>
              <button
                onClick={() => setFilter('MENTORSHIP_UPDATE')}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition ${
                  filter === 'MENTORSHIP_UPDATE'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Mentorship
              </button>
            </div>

            <label className="flex items-center space-x-1 cursor-pointer pl-2 border-l border-slate-700/50 text-[11px] whitespace-nowrap select-none">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-0 w-3 h-3"
              />
              <span>Unread</span>
            </label>
          </div>

          {/* Notification Items List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-slate-500">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400" />
                <p className="text-xs font-medium">No notifications yet</p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Platform events will appear here in real time
                </p>
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleItemClick(n)}
                  className={`p-3 transition cursor-pointer flex items-start space-x-3 hover:bg-slate-800/60 ${
                    !n.isRead ? 'bg-indigo-950/20' : 'bg-transparent'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center shrink-0 mt-0.5">
                    {getNotificationIcon(n.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <p
                        className={`text-xs tracking-tight truncate ${
                          !n.isRead ? 'font-semibold text-white' : 'font-medium text-slate-300'
                        }`}
                      >
                        {n.title}
                      </p>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {formatTimeAgo(n.createdAt)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                      {n.message}
                    </p>

                    <div className="flex items-center justify-between mt-2 pt-1">
                      {n.actionUrl ? (
                        <span className="inline-flex items-center space-x-1 text-[11px] font-medium text-indigo-400 hover:text-indigo-300">
                          <span>View details</span>
                          <ChevronRight className="w-3 h-3" />
                        </span>
                      ) : (
                        <span></span>
                      )}

                      {!n.isRead && (
                        <button
                          onClick={(e) => handleMarkAsRead(n.id, e)}
                          title="Mark as read"
                          className="text-[10px] text-slate-400 hover:text-indigo-300 underline underline-offset-2"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 bg-slate-900 text-center">
            <span className="text-[10px] text-slate-500 font-medium">
              Event-driven notifications · SkillBridge Cloud
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

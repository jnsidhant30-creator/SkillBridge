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
 Calendar,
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
  const [loadError, setLoadError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const effectiveUid = currentUserId || '';

  const fetchNotifications = async () => {
    try {
      setLoadError(null);
      const res = await NotificationService.fetchMyNotifications(
        { authUid: effectiveUid, role: activeRole },
        {
          unreadOnly,
          typeFilter: filter,
          limit: 30,
        }
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err: any) {
      console.warn('[NotificationCenter] Fetch error:', err);
      setLoadError(err?.message || 'Unable to load notifications.');
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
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

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await NotificationService.markAsReadAsync(id, { authUid: effectiveUid, role: activeRole });
      await fetchNotifications();
    } catch (err) {
      console.warn('[NotificationCenter] Mark read failed:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await NotificationService.markAllAsReadAsync({ authUid: effectiveUid, role: activeRole });
      await fetchNotifications();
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
 return <Briefcase className="w-4 h-4 text-[#1457D9]" />;
 case 'INTERVIEW_UPDATE':
 return <Calendar className="w-4 h-4 text-[#1457D9]" />;
 case 'PLACEMENT_UPDATE':
 return <Award className="w-4 h-4 text-emerald-400" />;
 case 'MENTORSHIP_UPDATE':
 return <GraduationCap className="w-4 h-4 text-amber-400" />;
 case 'LEARNING_UPDATE':
 return <Layers className="w-4 h-4 text-cyan-400" />;
 case 'CAREER_UPDATE':
 return <Compass className="w-4 h-4 text-sky-400" />;
 default:
 return <Bell className="w-4 h-4 text-[#52627A]" />;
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
 className="relative p-2 rounded-lg text-[#52627A] hover:text-[#15243D] hover:bg-slate-100 transition border border-transparent focus:outline-none cursor-pointer"
 >
 <Bell className="w-4 h-4" />
 {unreadCount > 0 && (
 <span
 id="notification-badge"
 className="absolute top-1 right-1 flex items-center justify-center min-w-[16px] h-4 px-1 text-[10px] font-bold text-white bg-[#1457D9] rounded border-2 border-white"
 >
 {unreadCount > 99 ? '99+' : unreadCount}
 </span>
 )}
 </button>

 {/* Notification Dropdown Panel */}
 {isOpen && (
 <div
 id="notification-dropdown-panel"
 className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#DBE8F7] rounded-lg shadow-lg z-50 overflow-hidden text-[#15243D] divide-y divide-slate-100"
 >
 {/* Header */}
 <div className="p-3.5 bg-[#F8FBFE]/70 flex items-center justify-between border-b border-[#DBE8F7]">
 <div className="flex items-center space-x-2">
 <span className="font-semibold text-sm tracking-tight text-[#15243D]">Notifications</span>
 {unreadCount > 0 && (
 <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]">
 {unreadCount} new
 </span>
 )}
 </div>

 <div className="flex items-center space-x-1">
 {unreadCount > 0 && (
 <button
 onClick={handleMarkAllAsRead}
 title="Mark all as read"
 className="flex items-center space-x-1 px-2 py-1 text-[11px] text-[#52627A] hover:text-[#1457D9] rounded-md hover:bg-slate-100 transition cursor-pointer"
 >
 <CheckCheck className="w-3.5 h-3.5" />
 <span>Mark all read</span>
 </button>
 )}
 <button
 onClick={() => setIsOpen(false)}
 className="p-1 text-[#52627A] hover:text-[#15243D] rounded-md hover:bg-slate-100 transition cursor-pointer"
 >
 <X className="w-3.5 h-3.5" />
 </button>
 </div>
 </div>

 {/* Filter Bar */}
 <div className="px-3 py-2 bg-white flex items-center justify-between text-xs text-[#52627A] border-b border-[#DBE8F7]">
 <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar py-0.5">
 <button
 onClick={() => setFilter('ALL')}
 className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer ${
 filter === 'ALL'
 ? 'bg-[#1457D9] text-white shadow-xs'
 : 'bg-slate-100 text-[#52627A] hover:bg-slate-200'
 }`}
 >
 All
 </button>
 <button
 onClick={() => setFilter('APPLICATION_UPDATE')}
 className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
 filter === 'APPLICATION_UPDATE'
 ? 'bg-[#1457D9] text-white shadow-xs'
 : 'bg-slate-100 text-[#52627A] hover:bg-slate-200'
 }`}
 >
 Applications
 </button>
 <button
 onClick={() => setFilter('INTERVIEW_UPDATE')}
 className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
 filter === 'INTERVIEW_UPDATE'
 ? 'bg-[#1457D9] text-white shadow-xs'
 : 'bg-slate-100 text-[#52627A] hover:bg-slate-200'
 }`}
 >
 Interviews
 </button>
 <button
 onClick={() => setFilter('PLACEMENT_UPDATE')}
 className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
 filter === 'PLACEMENT_UPDATE'
 ? 'bg-[#1457D9] text-white shadow-xs'
 : 'bg-slate-100 text-[#52627A] hover:bg-slate-200'
 }`}
 >
 Placements
 </button>
 <button
 onClick={() => setFilter('MENTORSHIP_UPDATE')}
 className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition cursor-pointer ${
 filter === 'MENTORSHIP_UPDATE'
 ? 'bg-[#1457D9] text-white shadow-xs'
 : 'bg-slate-100 text-[#52627A] hover:bg-slate-200'
 }`}
 >
 Mentorship
 </button>
 </div>

 <label className="flex items-center space-x-1 cursor-pointer pl-2 border-l border-[#DBE8F7] text-[11px] whitespace-nowrap select-none">
 <input
 type="checkbox"
 checked={unreadOnly}
 onChange={(e) => setUnreadOnly(e.target.checked)}
 className="rounded border-slate-300 text-[#1457D9] focus:ring-0 w-3 h-3"
 />
 <span className="text-[#52627A]">Unread</span>
 </label>
 </div>

 {/* Notification Items List */}
 <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
 {notifications.length === 0 ? (
 <div className="py-8 text-center text-[#52627A]">
 <Bell className="w-8 h-8 mx-auto mb-2 opacity-30 text-[#52627A]" />
 <p className="text-xs font-medium text-[#52627A]">No notifications yet</p>
 <p className="text-[11px] text-[#52627A] mt-0.5">
 Platform events will appear here in real time
 </p>
 </div>
 ) : (
 notifications.map((n) => (
 <div
 key={n.id}
 onClick={() => handleItemClick(n)}
 className={`p-3 transition cursor-pointer flex items-start space-x-3 hover:bg-[#F8FBFE] ${
 !n.isRead ? 'bg-[#EAF4FF]/40' : 'bg-transparent'
 }`}
 >
 <div className="w-8 h-8 rounded-lg bg-[#F8FBFE] border border-[#DBE8F7] flex items-center justify-center shrink-0 mt-0.5">
 {getNotificationIcon(n.type)}
 </div>

 <div className="flex-1 min-w-0">
 <div className="flex items-center justify-between gap-1">
 <p
 className={`text-xs tracking-tight truncate ${
 !n.isRead ? 'font-semibold text-[#15243D]' : 'font-medium text-[#15243D]'
 }`}
 >
 {n.title}
 </p>
 <span className="text-[10px] text-[#52627A] shrink-0">
 {formatTimeAgo(n.createdAt)}
 </span>
 </div>

 <p className="text-xs text-[#52627A] mt-0.5 line-clamp-2 leading-relaxed">
 {n.message}
 </p>

 <div className="flex items-center justify-between mt-2 pt-1">
 {n.actionUrl ? (
 <span className="inline-flex items-center space-x-1 text-[11px] font-medium text-[#1457D9] hover:text-[#1457D9]">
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
 className="text-[10px] text-[#52627A] hover:text-[#1457D9] underline underline-offset-2 cursor-pointer"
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
 <div className="p-2.5 bg-[#F8FBFE] text-center border-t border-[#DBE8F7]">
 <span className="text-[10px] text-[#52627A] font-medium">
 Event-driven notifications · SkillBridge Cloud
 </span>
 </div>
 </div>
 )}
 </div>
 );
};

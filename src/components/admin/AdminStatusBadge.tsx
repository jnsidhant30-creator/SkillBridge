/**
 * AdminStatusBadge Component
 * SkillBridge Platform
 *
 * Displays human-friendly, accessible badges for status codes.
 */

import React from 'react';
import { CheckCircle2, Clock, Ban, XCircle, AlertCircle, Globe } from 'lucide-react';

interface AdminStatusBadgeProps {
  status?: string | null;
  className?: string;
}

export const AdminStatusBadge: React.FC<AdminStatusBadgeProps> = ({ status, className = '' }) => {
  const norm = (status || 'UNKNOWN').toUpperCase();

  switch (norm) {
    case 'APPROVED':
    case 'VERIFIED':
    case 'ACTIVE':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-[#E6F8F0] text-[#16844F] border border-[#B3E8CE] ${className}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-[#16844F]" />
          <span>{norm === 'VERIFIED' ? 'Verified' : 'Approved'}</span>
        </span>
      );

    case 'PENDING':
    case 'PENDING_APPROVAL':
    case 'PENDING_VERIFICATION':
    case 'UNDER_REVIEW':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-[#FFF3D6] text-[#7C5200] border border-[#FFE08A] ${className}`}
        >
          <Clock className="w-3.5 h-3.5 text-[#7C5200]" />
          <span>{norm === 'PENDING_VERIFICATION' ? 'Pending verification' : 'Pending Review'}</span>
        </span>
      );

    case 'SUSPENDED':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 ${className}`}
        >
          <Ban className="w-3.5 h-3.5 text-rose-600" />
          <span>Suspended</span>
        </span>
      );

    case 'REJECTED':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 ${className}`}
        >
          <XCircle className="w-3.5 h-3.5 text-rose-500" />
          <span>Rejected</span>
        </span>
      );

    case 'PUBLISHED':
    case 'OPEN':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#EFF6FF] text-[#1457D9] border border-[#BFDBFE] ${className}`}
        >
          <Globe className="w-3.5 h-3.5 text-[#1457D9]" />
          <span>Published</span>
        </span>
      );

    case 'DRAFT':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-[#F0F6FF] text-[#475872] border border-[#DBE8F7] ${className}`}
        >
          <span>Draft</span>
        </span>
      );

    case 'CLOSED':
    case 'ARCHIVED':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-[#F0F6FF] text-[#52627A] border border-[#DBE8F7] ${className}`}
        >
          <span>{norm === 'ARCHIVED' ? 'Archived' : 'Closed'}</span>
        </span>
      );

    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-[#F0F6FF] text-[#475872] border border-[#DBE8F7] ${className}`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          <span>{status || 'Unknown'}</span>
        </span>
      );
  }
};

/**
 * AdminEmptyState Component
 * SkillBridge Platform
 *
 * Visual empty state with action trigger.
 */

import React from 'react';
import { Inbox } from 'lucide-react';

interface AdminEmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}

export const AdminEmptyState: React.FC<AdminEmptyStateProps> = ({
  title,
  description,
  icon,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="bg-white rounded-lg border border-[#DBE8F7] p-10 text-center my-3 shadow-2xs">
      <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] text-[#1457D9] mx-auto flex items-center justify-center mb-3.5 border border-[#DBE8F7]">
        {icon || <Inbox className="w-6 h-6 text-[#1457D9]" />}
      </div>
      <h3 className="text-base font-semibold text-[#15243D]">{title}</h3>
      <p className="text-xs sm:text-sm text-[#52627A] max-w-md mx-auto mt-1.5 mb-5 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white font-semibold text-xs rounded-md transition-colors shadow-xs cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

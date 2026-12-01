/**
 * AdminStatCard Component
 * SkillBridge Platform
 *
 * Professional metric card with icons, description, and link action.
 */

import React from 'react';
import { ChevronRight } from 'lucide-react';

interface AdminStatCardProps {
  title: string;
  value: number | string;
  description?: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconColor?: string; // 'indigo' | 'emerald' | 'purple' | 'amber' | 'rose'
  variant?: string;
  badgeText?: string;
  onClick?: () => void;
  actionLabel?: string;
}

export const AdminStatCard: React.FC<AdminStatCardProps> = ({
  title,
  value,
  description,
  subtitle,
  icon,
  iconColor = 'indigo',
  variant,
  badgeText,
  onClick,
  actionLabel,
}) => {
  const colorMap: Record<string, { bg: string; text: string; border: string; accent: string }> = {
    indigo: { bg: 'bg-[#EFF6FF]', text: 'text-[#1457D9]', border: 'border-[#DBE8F7]', accent: '#1457D9' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', accent: '#059669' },
    purple: { bg: 'bg-[#EFF6FF]', text: 'text-[#1457D9]', border: 'border-[#BFDBFE]', accent: '#1457D9' },
    amber: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', accent: '#D97706' },
    rose: { bg: 'bg-rose-50', text: 'text-rose-600', border: 'border-rose-200', accent: '#E11D48' },
    blue: { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200', accent: '#0284C7' },
  };

  const scheme = colorMap[variant || iconColor] || colorMap.indigo;

  return (
    <div
      onClick={onClick}
      style={{ borderTop: `3px solid ${scheme.accent}` }}
      className={`bg-white rounded-lg p-5 border border-[#DBE8F7] shadow-2xs transition-colors ${
        onClick ? 'cursor-pointer group hover:border-[#9DBFE8] hover:shadow-xs' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div>
          <span className="text-xs font-medium text-[#52627A]">{title}</span>
          <div className="text-2xl sm:text-3xl font-bold text-[#15243D] mt-1 tracking-tight tabular-nums">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </div>
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${scheme.bg} ${scheme.text} ${scheme.border} border`}>
          {icon}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs">
        <p className="text-[#52627A] font-medium leading-relaxed">{description || subtitle}</p>
        {badgeText && (
          <span className="ml-2 shrink-0 px-2.5 py-0.5 rounded bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7] font-bold text-[11px]">
            {badgeText}
          </span>
        )}
      </div>

      {actionLabel && (
        <div className="mt-3 pt-2.5 border-t border-[#EDF3FA] flex items-center text-xs font-bold text-[#1457D9] group-hover:text-[#0F2C5C] transition">
          <span>{actionLabel}</span>
          <ChevronRight className="w-3.5 h-3.5 ml-1 transition-transform group-hover:translate-x-1" />
        </div>
      )}
    </div>
  );
};

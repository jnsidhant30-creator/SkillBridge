import React from 'react';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  progressPercent?: number;
  progressColor?: string;
  className?: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  badge,
  icon,
  progressPercent,
  progressColor = 'bg-[#1457D9]',
  className = '',
  onClick,
}) => {
  return (
    <Card
      padding="sm"
      className={`flex flex-col justify-between ${onClick ? 'cursor-pointer hover:border-[#9DBFE8] hover:shadow-xs' : ''} ${className}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-medium text-[#52627A]">{label}</span>
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] flex items-center justify-center shrink-0">
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2.5 my-1">
        <div className="text-xl sm:text-2xl font-bold tracking-tight text-[#15243D] tabular-nums">
          {value}
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>

      {progressPercent !== undefined && (
        <div className="w-full bg-[#F1F6FC] border border-[#DBE8F7] h-2 rounded-xs mt-3 overflow-hidden">
          <div
            className={`h-full rounded-none transition-all duration-300 ${progressColor}`}
            style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
          />
        </div>
      )}

      {subtext && (
        <p className="text-[11px] text-[#52627A] mt-1.5 flex items-center gap-1.5 font-medium leading-tight">
          {subtext}
        </p>
      )}
    </Card>
  );
};

import React from 'react';

export type BadgeVariant = 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate' | 'purple' | 'blue';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
  icon?: React.ReactNode;
  dot?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  indigo: 'bg-[#EFF6FF] text-[#1457D9] border border-[#BFDBFE]',
  emerald: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border border-rose-200',
  slate: 'bg-[#F1F6FC] text-[#4B5F7B] border border-[#DBE8F7]',
  purple: 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]',
  blue: 'bg-sky-50 text-sky-700 border border-sky-200',
};

const dotStyles: Record<BadgeVariant, string> = {
  indigo: 'bg-[#1457D9]',
  emerald: 'bg-emerald-600',
  amber: 'bg-amber-600',
  rose: 'bg-rose-600',
  slate: 'bg-[#52627A]',
  purple: 'bg-[#1457D9]',
  blue: 'bg-[#20BDF3]',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'slate',
  size = 'md',
  className = '',
  icon,
  dot = false,
}) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-md ${variantStyles[variant]} ${sizeClasses} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-xs shrink-0 ${dotStyles[variant]}`} />}
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};

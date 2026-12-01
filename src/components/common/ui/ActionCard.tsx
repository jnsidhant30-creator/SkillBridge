import React from 'react';

export interface ActionCardProps {
  id?: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  metric?: string | number;
  badge?: React.ReactNode;
  isActive?: boolean;
  onClick?: () => void;
  className?: string;
  'data-module'?: string;
}

export const ActionCard: React.FC<ActionCardProps> = ({
  id,
  title,
  description,
  icon,
  metric,
  badge,
  isActive = false,
  onClick,
  className = '',
  'data-module': dataModule,
}) => {
  return (
    <button
      id={id}
      data-module={dataModule}
      type="button"
      onClick={onClick}
      className={`group relative p-4 rounded-lg border text-left transition-colors duration-150 cursor-pointer flex flex-col justify-between h-full min-h-[116px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] focus-visible:ring-offset-1 ${
        isActive
          ? 'bg-[#F1F6FC] border-[#1457D9] shadow-2xs ring-1 ring-[#1457D9]/25'
          : 'bg-white border-[#DBE8F7] hover:border-[#9DBFE8] hover:bg-[#F8FBFE] shadow-2xs'
      } ${className}`}
    >
      <div className="w-full">
        <div className="flex items-start justify-between gap-2.5 mb-2.5">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
              isActive
                ? 'bg-white border-[#1457D9]/30 shadow-2xs'
                : 'bg-[#F8FBFE] border-[#DBE8F7] group-hover:bg-[#F0F6FF] group-hover:border-[#1457D9]/30'
            }`}
          >
            {icon}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {metric !== undefined && (
              <span className="text-[11px] font-mono font-bold text-[#1457D9] bg-[#EAF4FF] px-2 py-0.5 rounded-md border border-[#DBE8F7]">
                {metric}
              </span>
            )}
            {badge}
            {isActive && (
              <span className="inline-flex items-center text-[10px] font-bold text-[#1457D9] bg-white border border-[#1457D9]/25 px-2 py-0.5 rounded-md shadow-2xs">
                Active
              </span>
            )}
          </div>
        </div>
        <h3
          className={`text-sm font-bold transition-colors ${
            isActive ? 'text-[#1457D9]' : 'text-[#15243D] group-hover:text-[#1457D9]'
          }`}
        >
          {title}
        </h3>
        <p className="text-xs text-[#52627A] mt-1 leading-relaxed">
          {description}
        </p>
      </div>
    </button>
  );
};

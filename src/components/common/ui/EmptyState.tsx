import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`text-center py-10 px-6 rounded-lg border border-dashed border-[#DBE8F7] bg-white flex flex-col items-center justify-center ${className}`}
    >
      {icon && (
        <div className="w-11 h-11 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] flex items-center justify-center text-[#1457D9] mb-3.5">
          {icon}
        </div>
      )}
      <h3 className="text-sm sm:text-base font-semibold text-[#15243D]">{title}</h3>
      <p className="text-xs sm:text-sm text-[#52627A] max-w-md mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};

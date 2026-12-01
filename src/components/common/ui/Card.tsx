import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  variant?: 'default' | 'glass' | 'subtle';
}

const paddingStyles = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  padding = 'md',
  variant = 'default',
  ...props
}) => {
  const variantClasses =
    variant === 'glass'
      ? 'bg-white border border-[#DBE8F7] rounded-lg shadow-2xs'
      : variant === 'subtle'
      ? 'bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg'
      : 'bg-white rounded-lg border border-[#DBE8F7] shadow-2xs';

  return (
    <div
      className={`${variantClasses} transition-colors duration-150 ${paddingStyles[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, className = '' }) => (
  <div className={`flex items-start justify-between gap-3 mb-3.5 ${className}`}>
    <div>
      <h3 className="text-[15px] sm:text-base font-semibold text-[#15243D] tracking-tight">{title}</h3>
      {subtitle && <p className="text-xs text-[#52627A] mt-1 leading-relaxed">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

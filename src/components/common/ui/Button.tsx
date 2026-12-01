import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1457D9] hover:bg-[#1048B8] active:bg-[#0D3C9B] text-white border border-[#1457D9] hover:border-[#1048B8] shadow-xs focus-visible:ring-2 focus-visible:ring-[#1457D9] focus-visible:ring-offset-1 focus:outline-none',
  secondary:
    'text-[#15243D] bg-white border border-[#DBE8F7] shadow-2xs hover:bg-[#F1F6FC] hover:border-[#B9D6F7] focus-visible:ring-2 focus-visible:ring-[#1457D9] focus-visible:ring-offset-1 focus:outline-none',
  outline:
    'bg-transparent hover:bg-[#EFF6FF] text-[#1457D9] border border-[#DBE8F7] hover:border-[#9DBFE8] font-semibold focus-visible:ring-2 focus-visible:ring-[#1457D9] focus-visible:ring-offset-1 focus:outline-none',
  ghost:
    'bg-transparent hover:bg-[#EFF6FF] text-[#4B5F7B] hover:text-[#1457D9] border border-transparent focus-visible:ring-2 focus-visible:ring-[#1457D9] focus-visible:ring-offset-1 focus:outline-none font-medium',
  danger:
    'bg-rose-600 hover:bg-rose-700 text-white shadow-xs focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 focus:outline-none border border-rose-600 font-semibold',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-md gap-1.5 font-semibold',
  md: 'px-4 py-2 text-xs sm:text-sm rounded-md gap-2 font-semibold',
  lg: 'px-5 py-2.5 text-sm rounded-md gap-2 font-semibold',
};

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  iconRight,
  disabled,
  className = '',
  ...props
}) => {
  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
      {!isLoading && iconRight && <span className="shrink-0">{iconRight}</span>}
    </button>
  );
};

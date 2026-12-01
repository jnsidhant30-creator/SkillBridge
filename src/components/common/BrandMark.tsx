import React from 'react';

interface BrandMarkProps {
  className?: string;
  size?: number;
  variant?: 'default' | 'inverted';
}

/**
 * Geometric SkillBridge emblem representing connected pathways
 * between learners, institutions, and employers.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = '',
  size = 36,
  variant = 'default',
}) => {
  const isInverted = variant === 'inverted';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        width="36"
        height="36"
        rx="8"
        fill={isInverted ? '#FFFFFF' : '#1457D9'}
      />
      {/* Bridge span connecting two foundation pillars */}
      <path
        d="M8.5 24.5V19C8.5 13.7533 12.7533 9.5 18 9.5C23.2467 9.5 27.5 13.7533 27.5 19V24.5"
        stroke={isInverted ? '#1457D9' : '#FFFFFF'}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Verified horizon deck */}
      <path
        d="M7 21.5H29"
        stroke={isInverted ? '#20BDF3' : '#7DD3FC'}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Keystone node */}
      <circle
        cx="18"
        cy="14.5"
        r="2.2"
        fill={isInverted ? '#1457D9' : '#FFFFFF'}
      />
    </svg>
  );
};

interface BrandLogoProps {
  className?: string;
  markSize?: number;
  subtitle?: string;
  showText?: boolean;
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = '',
  markSize = 32,
  subtitle,
  showText = true,
  onClick,
}) => {
  const content = (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <BrandMark size={markSize} />
      {showText && (
        <div className="flex flex-col text-left leading-none">
          <span className="text-[16px] font-bold tracking-tight text-[#15243D]">
            SkillBridge
          </span>
          {subtitle && (
            <span className="mt-0.5 text-[11px] font-medium text-[#52627A]">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] rounded-md"
      >
        {content}
      </button>
    );
  }

  return content;
};

export default BrandMark;

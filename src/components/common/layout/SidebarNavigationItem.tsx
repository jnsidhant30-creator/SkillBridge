/**
 * SidebarNavigationItem Component
 * SkillBridge Platform
 *
 * Reusable navigation item for role-based persistent sidebars.
 * Follows the design system with active gradients, subtle hover states,
 * collapsed tooltips, and badge counters.
 */

import React from 'react';

export interface NavItemConfig {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
  badgeVariant?: 'warning' | 'info' | 'success' | 'brand';
}

export interface SidebarNavigationItemProps {
  item: NavItemConfig;
  isActive: boolean;
  isCollapsed: boolean;
  onSelect: (id: string) => void;
}

export const SidebarNavigationItem: React.FC<SidebarNavigationItemProps> = ({
  item,
  isActive,
  isCollapsed,
  onSelect,
}) => {
  const getBadgeStyle = () => {
    if (isActive) {
      return 'bg-white/20 text-white';
    }
    switch (item.badgeVariant) {
      case 'brand':
        return 'bg-[#EAF4FF] text-[#1457D9] border border-[#DBE8F7]';
      case 'success':
        return 'bg-[#E8FAF2] text-[#059669] border border-[#B4F0D4]';
      case 'info':
        return 'bg-[#EBF7FD] text-[#0284C7] border border-[#BAE6FD]';
      case 'warning':
      default:
        return 'bg-[#FFF3D6] text-[#7C5200] border border-[#FFE08A]';
    }
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      title={isCollapsed ? item.label : undefined}
      aria-label={item.label}
      aria-current={isActive ? 'page' : undefined}
      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150 cursor-pointer relative group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] ${
        isActive
          ? 'bg-[#1457D9] text-white font-semibold shadow-2xs'
          : 'text-[#4B5F7B] hover:text-[#15243D] hover:bg-[#F1F6FC]'
      } ${isCollapsed ? 'justify-center px-2' : ''}`}
    >
      <span
        className={`shrink-0 transition-colors ${
          isActive ? 'text-white' : 'text-[#70819B] group-hover:text-[#1457D9]'
        }`}
      >
        {item.icon}
      </span>

      {!isCollapsed && (
        <span className="truncate flex-1 text-left tracking-tight">
          {item.label}
        </span>
      )}

      {!isCollapsed && item.badge !== undefined && (
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${getBadgeStyle()}`}
        >
          {item.badge}
        </span>
      )}

      {isCollapsed && item.badge !== undefined && (
        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-xs bg-[#E2A619] shadow-xs" />
      )}
    </button>
  );
};

import React, { useState } from 'react';
import {
  Compass,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/user';
import { AuthModal } from './AuthModal';
import { BrandMark } from './BrandMark';
import { NotificationCenter } from './NotificationCenter';
import { Badge } from './ui/Badge';

interface HeaderProps {
  activeRole: UserRole;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenPassport?: () => void;
  onNavigate?: (actionUrl?: string) => void;
  onToggleSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeRole,
  activeTab,
  onTabChange,
  onOpenPassport,
  onNavigate,
  onToggleSidebar,
}) => {
  const { currentUser, isConfigured, logout } = useFirebaseAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);

  const getRoleBadgeVariant = (role: UserRole) => {
    switch (role) {
      case 'ADMIN':
        return 'rose';
      case 'STUDENT':
        return 'blue';
      case 'INDUSTRY':
        return 'indigo';
      case 'INSTITUTION':
        return 'emerald';
      default:
        return 'slate';
    }
  };

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case 'ADMIN':
        return 'Platform Admin';
      case 'STUDENT':
        return 'Student';
      case 'INDUSTRY':
        return 'Industry Partner';
      case 'INSTITUTION':
        return 'Academic Institution';
      default:
        return 'Guest';
    }
  };

  return (
    <header className="bg-white border-b border-[#DBE8F7] text-[#15243D] sticky top-0 z-40 select-none shadow-2xs">
      <div className="w-full mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Left: Mobile Sidebar Toggle & Brand Mark */}
          <div className="flex items-center gap-3">
            <button
              onClick={onToggleSidebar}
              className="lg:hidden p-2 -ml-1 text-[#52627A] hover:text-[#15243D] hover:bg-[#F1F6FC] rounded-lg transition-colors cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div
              onClick={() => onTabChange(activeRole === 'STUDENT' ? 'dashboard' : activeRole === 'INDUSTRY' ? 'industry-dashboard' : 'inst-overview')}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <BrandMark size={34} />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-base sm:text-lg tracking-tight text-[#15243D] group-hover:text-[#1457D9] transition-colors">
                    SkillBridge
                  </span>
                </div>
                <span className="text-[11px] text-[#52627A] font-medium hidden sm:block -mt-0.5">
                  Skills, Assessments &amp; Career Pathways
                </span>
              </div>
            </div>
          </div>

          {/* Center: Global Navigation Quick Tabs */}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              id="header-discover-tab"
              onClick={() => onTabChange('discover')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === 'discover'
                  ? 'bg-[#EAF4FF] text-[#1457D9] border border-[#B9D6F7] shadow-[0_2px_8px_rgba(20,87,217,0.08)]'
                  : 'text-[#52627A] hover:text-[#15243D] hover:bg-[#F5F9FF]'
              }`}
            >
              <Compass className="w-4 h-4 text-[#1457D9]" />
              <span>Discover Hub</span>
            </button>

            <button
              id="header-messaging-tab"
              onClick={() => onTabChange('messages')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === 'messages'
                  ? 'bg-[#EAF4FF] text-[#1457D9] border border-[#B9D6F7] shadow-[0_2px_8px_rgba(20,87,217,0.08)]'
                  : 'text-[#52627A] hover:text-[#15243D] hover:bg-[#F5F9FF]'
              }`}
            >
              <MessageSquare className="w-4 h-4 text-[#20BDF3]" />
              <span>Messages</span>
            </button>

            {activeRole === 'STUDENT' && onOpenPassport && (
              <button
                onClick={onOpenPassport}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer"
                title="Open Skill Passport"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Skill Passport</span>
              </button>
            )}
          </div>

          {/* Right: Notifications, Role Pill & User Profile */}
          <div className="flex items-center gap-3">
            {/* In-App Notifications Center */}
            <NotificationCenter
              activeRole={activeRole}
              currentUserId={currentUser?.uid}
              onNavigate={onNavigate}
            />

            {/* Role Badge */}
            <div className="hidden sm:block">
              <Badge variant={getRoleBadgeVariant(activeRole)} size="md">
                {getRoleLabel(activeRole)}
              </Badge>
            </div>

            {/* User Profile / Auth State */}
            <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-[#DBE8F7]">
              {currentUser ? (
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#1457D9] flex items-center justify-center text-white font-semibold text-xs overflow-hidden border border-[#1048B8]">
                    {currentUser.photoURL ? (
                      <img
                        src={currentUser.photoURL}
                        alt={currentUser.displayName || 'User'}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      currentUser.displayName?.[0] || currentUser.email?.[0]?.toUpperCase() || 'U'
                    )}
                  </div>
                  <div className="hidden xl:block text-left">
                    <p className="text-xs font-semibold text-[#15243D] leading-tight truncate max-w-[130px]">
                      {currentUser.displayName || currentUser.email?.split('@')[0] || 'User'}
                    </p>
                    <p className="text-[10px] text-[#52627A] capitalize">
                      {activeRole.toLowerCase()}
                    </p>
                  </div>
                  <button
                    onClick={logout}
                    title="Sign Out"
                    className="p-2 text-[#52627A] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    aria-label="Sign Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {isConfigured && (
                    <button
                      onClick={() => {
                        window.history.pushState(null, '', '/login');
                        window.dispatchEvent(new Event('popstate'));
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-lg transition-colors cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </header>
  );
};

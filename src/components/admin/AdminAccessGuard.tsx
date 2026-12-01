/**
 * AdminAccessGuard Component
 * SkillBridge Platform
 *
 * Enforces strict role and custom-claim validation for administrative routes.
 * Ordinary students, industries, institutions, and unauthenticated sessions
 * are safely intercepted with an explanatory barrier and safe redirect.
 */

import React from 'react';
import { ShieldAlert, ArrowLeft, LogOut, Lock } from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { AUTHORIZED_ADMIN_UID } from '../../constants/auth';
import { BrandMark } from '../common/BrandMark';

interface AdminAccessGuardProps {
  children: React.ReactNode;
  onNavigate?: (path: string) => void;
}

export const AdminAccessGuard: React.FC<AdminAccessGuardProps> = ({ children, onNavigate }) => {
  const { currentUser, customRole, isPlatformAdmin, loading, logout } = useFirebaseAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-6 text-[#15243D]">
        <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] flex items-center justify-center mb-4 text-[#1457D9]">
          <Lock className="w-6 h-6" />
        </div>
        <p className="text-sm font-medium text-[#52627A]">Verifying administrative security claims...</p>
      </div>
    );
  }

  // Not authenticated
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="max-w-md w-full bg-white rounded-lg p-8 border border-[#DBE8F7] text-center shadow-xs">
          <div className="flex justify-center mb-5">
            <BrandMark size={38} />
          </div>
          <div className="w-12 h-12 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center mb-4 mx-auto text-amber-700">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[#15243D] mb-2">Platform Administration</h2>
          <p className="text-sm text-[#52627A] mb-6 leading-relaxed">
            Administrative access requires an authorized SkillBridge platform operator account. Please sign in with your administrator credentials.
          </p>
          <button
            onClick={() => {
              if (onNavigate) onNavigate('/login');
              else window.location.href = '/login';
            }}
            className="w-full py-2.5 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-lg font-semibold text-sm transition-colors shadow-xs cursor-pointer"
          >
            Sign In to Continue
          </button>
        </div>
      </div>
    );
  }

  // Strict UID and elevated permission verification:
  // ONLY the single explicitly authorized UID can be granted access
  const isAuthorized =
    currentUser.uid === AUTHORIZED_ADMIN_UID &&
    (isPlatformAdmin || customRole === 'ADMIN');

  if (!isAuthorized) {
    const returnDashboard =
      customRole === 'STUDENT'
        ? '/student/dashboard'
        : customRole === 'INDUSTRY'
        ? '/industry/recruitment'
        : customRole === 'INSTITUTION'
        ? '/institution/dashboard'
        : '/login';

    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="max-w-md w-full bg-white rounded-lg p-8 border border-rose-200 text-center shadow-xs">
          <div className="w-12 h-12 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center mb-5 mx-auto text-rose-600">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[#15243D] mb-2">Restricted Area</h2>
          <p className="text-sm text-[#52627A] mb-6 leading-relaxed">
            Your account ({currentUser.email || currentUser.uid}) does not have platform administration privileges.
            Access to the SkillBridge Admin Panel is restricted exclusively to authorized platform personnel.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => {
                if (onNavigate) onNavigate(returnDashboard);
                else window.location.href = returnDashboard;
              }}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-lg font-semibold text-xs transition-colors shadow-xs cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to My Portal
            </button>
            <button
              onClick={() => logout?.()}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] rounded-lg font-semibold text-xs transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

import React from 'react';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { UserRole } from '../../types/user';
import { navigateTo } from '../../utils/navigation';

interface UnauthorizedViewProps {
  userRole: UserRole | null;
}

export const UnauthorizedView: React.FC<UnauthorizedViewProps> = ({ userRole }) => {
  const getDashboardPath = () => {
    switch (userRole) {
      case 'STUDENT':
        return '/student/dashboard';
      case 'INDUSTRY':
        return '/industry/recruitment';
      case 'INSTITUTION':
        return '/institution/dashboard';
      default:
        return '/login';
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <div className="w-14 h-14 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-center mb-5">
        <ShieldAlert className="w-7 h-7 text-rose-600" />
      </div>
      <h2 className="text-xl font-bold text-[#15243D] mb-2">Access restricted</h2>
      <p className="text-sm text-[#52627A] mb-6 max-w-md leading-relaxed">
        Your account does not have permission to access this module.
      </p>
      <button
        type="button"
        onClick={() => navigateTo(getDashboardPath())}
        className="inline-flex items-center gap-2 bg-[#1457D9] hover:bg-[#1048B8] text-white px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer shadow-xs"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return to Dashboard</span>
      </button>
    </div>
  );
};

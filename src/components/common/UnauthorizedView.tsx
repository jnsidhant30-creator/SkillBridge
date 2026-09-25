import React from 'react';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { UserRole } from '../../types/user';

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

  const handleReturnToDashboard = () => {
    const path = getDashboardPath();
    window.history.pushState(null, '', path);
    window.dispatchEvent(new Event('popstate'));
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
        <ShieldAlert className="w-8 h-8 text-red-600" />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-2">Access restricted</h2>
      <p className="text-slate-600 mb-8 max-w-md">
        Your account does not have permission to access this module.
      </p>
      <button
        onClick={handleReturnToDashboard}
        className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-medium transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return to Dashboard</span>
      </button>
    </div>
  );
};

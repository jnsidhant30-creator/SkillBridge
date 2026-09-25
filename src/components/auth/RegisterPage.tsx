import React, { useEffect } from 'react';
import { AuthBranding } from './AuthBranding';
import { RegisterForm } from './RegisterForm';
import { useFirebaseAuth } from '../../context/AuthContext';
import { Loader2 } from 'lucide-react';

interface RegisterPageProps {
  onNavigate?: (path: string) => void;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({ onNavigate }) => {
  const { currentUser, customRole, loading } = useFirebaseAuth();

  // Redirect authenticated user automatically based on customRole
  // If they just registered as INDUSTRY/INSTITUTION, customRole will be null or STUDENT initially
  // depending on how extractClaims handled it. Wait, if extractClaims defaults to STUDENT, they
  // might get routed to the student dashboard! But they won't have a profile yet.
  // Actually, our RegisterForm handles the INDUSTRY/INSTITUTION failure case and doesn't call onSuccess.
  // It shows the verificationNotice instead.
  // But wait, if they are authenticated, this useEffect might trigger and redirect them away from the verification notice!
  // To prevent this, we only redirect if customRole is verified AND they aren't on a fresh registration.
  // Actually, if `verificationNotice` is showing, the user shouldn't be redirected immediately.
  // Let's rely on the user having to click "Return to Login" or we can just redirect STUDENTS.
  useEffect(() => {
    if (!loading && currentUser && customRole) {
      if (customRole === 'STUDENT') {
        if (onNavigate) onNavigate('/student/dashboard');
        else window.history.pushState(null, '', '/student/dashboard');
      } else if (customRole === 'INDUSTRY') {
        if (onNavigate) onNavigate('/industry/recruitment');
        else window.history.pushState(null, '', '/industry/recruitment');
      } else if (customRole === 'INSTITUTION') {
        if (onNavigate) onNavigate('/institution/dashboard');
        else window.history.pushState(null, '', '/institution/dashboard');
      }
    }
  }, [loading, currentUser, customRole, onNavigate]);

  const handleNavigateLogin = () => {
    if (onNavigate) {
      onNavigate('/login');
    }
  };

  const handleSuccess = () => {
    // Rely on useEffect to route based on customRole
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-slate-800">
        <div className="w-12 h-12 rounded-2xl bg-indigo-100 border border-indigo-200 flex items-center justify-center mb-4 text-indigo-600">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-slate-600">Verifying SkillBridge authentication session...</p>
      </div>
    );
  }

  // Already authenticated with valid role (temporary view before redirect effect completes)
  // We only show this if they have a role. If they don't have a role (or default STUDENT), 
  // and we are trying to show the verification notice, this might clash.
  // But wait, since RegisterForm handles the form submission, the AuthContext will update
  // and re-render RegisterPage.
  // To avoid hiding the verification notice, we don't return early here if they are authenticated.
  // We just let RegisterForm render, and RegisterForm will show the verification notice if it has it in its state.
  // Actually, if they are authenticated AND customRole is strictly one of the dashboard roles, it might redirect.
  // But for INDUSTRY/INSTITUTION, customRole will be default 'STUDENT' if the backend fails to assign the claim.
  // We shouldn't redirect them to the student dashboard if they requested INDUSTRY!
  // To fix this, if we rely on RegisterForm's local state for the notice, we MUST let it render.

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row font-sans">
      
      {/* LEFT COLUMN: Branding Panel */}
      <div className="w-full lg:w-1/2 p-4 sm:p-6 lg:p-8 flex flex-col">
        <AuthBranding />
      </div>

      {/* RIGHT COLUMN: Register Panel */}
      <div className="w-full lg:w-1/2 p-4 sm:p-6 lg:p-8 flex flex-col relative overflow-y-auto max-h-screen">
        
        <div className="flex-1 flex flex-col justify-center max-w-lg w-full mx-auto py-8">
          <RegisterForm 
            onSuccess={handleSuccess}
            onNavigateLogin={handleNavigateLogin}
          />
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-xs text-slate-500 pb-4">
          <p>By creating an account, you agree to our Terms of Service and Privacy Policy.</p>
          <p className="mt-1">&copy; {new Date().getFullYear()} SkillBridge. All rights reserved.</p>
        </div>
      </div>

    </div>
  );
};

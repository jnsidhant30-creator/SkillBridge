import React, { useEffect, useState } from 'react';
import { AuthBranding } from './AuthBranding';
import { LoginForm } from './LoginForm';
import { useFirebaseAuth } from '../../context/AuthContext';
import { BrandLogo } from '../common/BrandMark';
import { navigateTo } from '../../utils/navigation';
import { db } from '../../lib/firebase';
import { doc, writeBatch } from 'firebase/firestore';
import { Loader2, ShieldAlert, LogOut, Briefcase, Building } from 'lucide-react';

interface LoginPageProps {
  onNavigate?: (path: string) => void;
  defaultMode?: 'login' | 'register';
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate, defaultMode = 'login' }) => {
  const { currentUser, customRole, loading, logout, refreshClaims, authError, retryAuth } = useFirebaseAuth();
  const [currentMode, setCurrentMode] = useState<'login' | 'register'>(defaultMode);

  // Sync mode with prop
  useEffect(() => {
    setCurrentMode(defaultMode);
  }, [defaultMode]);

  // Route authenticated user automatically based on verified customRole
  useEffect(() => {
    if (!loading && currentUser && customRole) {
      if (customRole === 'STUDENT') {
        if (onNavigate) onNavigate('/student/dashboard');
        else {
          window.history.pushState(null, '', '/student/dashboard');
          window.dispatchEvent(new Event('popstate'));
        }
      } else if (customRole === 'INDUSTRY') {
        if (onNavigate) onNavigate('/industry/recruitment');
        else {
          window.history.pushState(null, '', '/industry/recruitment');
          window.dispatchEvent(new Event('popstate'));
        }
      } else if (customRole === 'INSTITUTION') {
        if (onNavigate) onNavigate('/institution/dashboard');
        else {
          window.history.pushState(null, '', '/institution/dashboard');
          window.dispatchEvent(new Event('popstate'));
        }
      } else if (customRole === 'ADMIN') {
        if (onNavigate) onNavigate('/admin');
        else {
          window.history.pushState(null, '', '/admin');
          window.dispatchEvent(new Event('popstate'));
        }
      }
    }
  }, [loading, currentUser, customRole, onNavigate]);

  const handleModeChange = (mode: 'login' | 'register') => {
    setCurrentMode(mode);
    const targetPath = mode === 'register' ? '/register' : '/login';
    if (onNavigate) {
      onNavigate(targetPath);
    } else {
      window.history.pushState(null, '', targetPath);
      window.dispatchEvent(new Event('popstate'));
    }
  };

  // Error recovery state if session verification fails or times out
  if (authError && !currentUser) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="max-w-md w-full bg-white rounded-lg p-8 border border-[#DBE8F7] text-center shadow-[0_8px_24px_rgba(21,36,61,0.06)]">
          <div className="w-12 h-12 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center mb-5 mx-auto text-rose-600">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold mb-2 text-[#15243D]">Connection Notice</h2>
          <p className="text-sm text-[#52627A] mb-6 leading-relaxed">{authError}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => retryAuth()}
              className="px-5 py-2.5 bg-[#1457D9] hover:bg-[#1048B8] rounded-md font-semibold text-sm text-white transition cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] rounded-md font-semibold text-sm transition cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Initial authentication verification loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D]">
        <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center mb-4 text-[#1457D9]">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-[#15243D]">Verifying SkillBridge session...</p>
        <span className="text-xs text-[#52627A] mt-1">Secure Authentication Gateway</span>
      </div>
    );
  }

  // Pending verification state for partner accounts
  if (currentUser && (customRole === ('PENDING_INDUSTRY' as any) || customRole === ('PENDING_INSTITUTION' as any))) {
    const isIndustry = customRole === ('PENDING_INDUSTRY' as any);
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white border border-[#DBE8F7] rounded-lg p-8 text-center text-[#15243D] shadow-[0_8px_24px_rgba(21,36,61,0.06)]">
          <div className="w-12 h-12 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center mx-auto mb-4 text-[#B45309]">
            {isIndustry ? <Briefcase className="w-6 h-6" /> : <Building className="w-6 h-6" />}
          </div>
          <h2 className="text-xl font-bold text-[#15243D]">Account Pending Verification</h2>
          <p className="text-sm text-[#52627A] mt-2 leading-relaxed">
            Your {isIndustry ? 'Industry Partner' : 'Academic Institution'} account has been created and is currently awaiting verification by a platform administrator.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              onClick={logout}
              className="px-5 py-2.5 rounded-md bg-[#1457D9] hover:bg-[#1048B8] text-white text-sm font-semibold flex items-center space-x-2 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Already authenticated state with missing or orphan role
  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '')) {
    const isError = (customRole as any) === 'ROLE_ERROR';
    const isMissing = (customRole as any) === 'ROLE_MISSING';

    let title = 'Role Verification Notice';
    let message = 'Your account does not have a verified role assigned.';
    if (isError) {
      title = 'Authorization Error';
      message = 'A security configuration error prevented your role from being loaded.';
    } else if (isMissing) {
      title = 'Incomplete Profile Detected';
      message = 'Your authentication credentials exist, but your profile configuration needs to be completed.';
    }

    const handleRepair = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const formData = new FormData(form);
      const role = formData.get('role') as string;
      const name = formData.get('name') as string;
      if (!role || !name) return;

      try {
        if (!db) throw new Error('Firestore service is unavailable');
        const batch = writeBatch(db);
        const uid = currentUser.uid;

        batch.set(doc(db, 'users', uid), {
          role: role,
          approvalStatus: role === 'STUDENT' ? 'APPROVED' : 'PENDING',
          createdAt: new Date().toISOString(),
          email: currentUser.email,
        });

        if (role === 'STUDENT') {
          const now = new Date().toISOString();
          batch.set(doc(db, 'students', uid), {
            uid: uid,
            fullName: name.trim(),
            email: currentUser.email,
            phone: '',
            institutionId: '',
            institutionName: '',
            registrationNumber: '',
            department: '',
            degree: '',
            branch: '',
            section: '',
            location: '',
            interests: [],
            bio: '',
            profilePhotoUrl: '',
            skills: [],
            certifications: [],
            projects: [],
            experience: [],
            github: '',
            linkedin: '',
            portfolio: '',
            resumeUrl: '',
            readinessScore: 0,
            profileCompletion: 20,
            createdAt: now,
            updatedAt: now,
          });
        }

        await batch.commit();
        await refreshClaims();
        window.location.reload();
      } catch (err) {
        console.error('Failed to configure profile:', err);
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white border border-[#DBE8F7] rounded-lg p-8 text-center text-[#15243D] shadow-xs">
          <div className="w-12 h-12 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto mb-4 text-amber-600">
            <ShieldAlert className="w-6 h-6" />
          </div>

          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Signed in as <span className="font-semibold text-slate-900">{currentUser.email}</span>. {message}
          </p>

          {isMissing && (
            <form onSubmit={handleRepair} className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-lg text-left">
              <h3 className="text-xs font-bold text-slate-800 mb-1">Complete Student Onboarding:</h3>
              <p className="text-[11px] text-slate-500 mb-3">Provide your details to initialize your student profile.</p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#15243D] mb-1">Full Name</label>
                  <input
                    type="text"
                    name="name"
                    required
                    placeholder="Enter your full name"
                    className="w-full text-xs sm:text-sm p-2.5 border border-[#DBE8F7] rounded-md bg-white text-[#15243D] focus:outline-none focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#15243D] mb-1">Account Role</label>
                  <select
                    name="role"
                    required
                    className="w-full text-xs sm:text-sm p-2.5 border border-[#DBE8F7] rounded-md bg-white text-[#15243D] focus:outline-none focus:ring-2 focus:ring-[#1457D9]/20 focus:border-[#1457D9]"
                  >
                    <option value="STUDENT">Student</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Complete Onboarding
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 flex justify-center">
            <button
              onClick={logout}
              className="px-4 py-2 rounded-md bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] text-xs font-semibold flex items-center space-x-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out &amp; Retry</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Already authenticated and redirect in progress
  if (currentUser && customRole) {
    return (
      <div className="min-h-screen bg-[#F8FBFE] flex flex-col items-center justify-center p-4 text-[#15243D] font-sans">
        <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] flex items-center justify-center mb-3 text-[#1457D9]">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-[#15243D]">
          Redirecting to your {customRole.toLowerCase()} dashboard...
        </p>
      </div>
    );
  }

  // Unauthenticated: Clean Split-Screen Authentication Layout
  return (
    <div className="min-h-screen bg-[#F8FBFE] flex flex-col lg:flex-row font-sans selection:bg-[#20BDF3]/20 selection:text-[#1457D9]">
      {/* Mobile Branding Bar (Visible only on smaller screens) */}
      <div className="lg:hidden p-4 bg-white text-[#15243D] flex items-center justify-between border-b border-[#DBE8F7]">
        <BrandLogo markSize={30} onClick={() => navigateTo('/')} />
        <a
          href="/about"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('/about');
          }}
          className="text-xs font-semibold text-[#1457D9] hover:underline"
        >
          About
        </a>
      </div>

      {/* LEFT COLUMN: Structured SaaS Overview Panel */}
      <div className="hidden lg:flex lg:w-1/2 p-5 lg:p-6 flex-col shrink-0">
        <AuthBranding />
      </div>

      {/* RIGHT COLUMN: Interactive Authentication Form Panel */}
      <div className="w-full lg:w-1/2 p-4 sm:p-6 flex flex-col justify-center items-center overflow-y-auto">
        <div className="w-full max-w-[460px] my-auto">
          {/* Main Authentication Card */}
          <div className="bg-white border border-[#DBE8F7] rounded-lg p-6 sm:p-8 shadow-xs">
            <LoginForm
              defaultMode={currentMode}
              onModeChange={handleModeChange}
              onNavigateForgotPassword={() => {
                if (onNavigate) onNavigate('/forgot-password');
                else {
                  navigateTo('/forgot-password');
                }
              }}
              onNavigateRegister={() => handleModeChange('register')}
              onSuccess={() => {
                // AuthContext triggers redirect via useEffect upon claims refresh
              }}
            />
          </div>

          {/* Footer Copyright */}
          <div className="mt-4 text-center text-xs text-[#52627A]">
            <p>&copy; {new Date().getFullYear()} SkillBridge. All rights reserved.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

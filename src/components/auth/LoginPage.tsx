import React, { useEffect } from 'react';
import { AuthBranding } from './AuthBranding';
import { LoginForm } from './LoginForm';
import { useFirebaseAuth } from '../../context/AuthContext';
import { Loader2, ShieldAlert, LogOut, GraduationCap, Briefcase, Building } from 'lucide-react';

interface LoginPageProps {
  onNavigate?: (path: string) => void;
  onOpenRegisterModal?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate, onOpenRegisterModal }) => {
  const { currentUser, customRole, loading, logout } = useFirebaseAuth();

  // Redirect authenticated user automatically based on customRole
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

  const handleRegisterClick = () => {
    if (onNavigate) {
      onNavigate('/register');
    }
  };

  // Loading state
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

  // Pending Verification State
  if (currentUser && (customRole === ('PENDING_INDUSTRY' as any) || customRole === ('PENDING_INSTITUTION' as any))) {
    const isIndustry = customRole === ('PENDING_INDUSTRY' as any);
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center text-slate-800 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto mb-4 text-amber-600">
            {isIndustry ? <Briefcase className="w-6 h-6" /> : <Building className="w-6 h-6" />}
          </div>
          <h2 className="text-lg font-bold">Account Pending Approval</h2>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed">
            Your {isIndustry ? 'Industry' : 'Institution'} account is currently pending verification by a platform administrator. Please check back later.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center space-x-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Already authenticated state with missing or unexpected role
  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '')) {
    const isError = (customRole as any) === 'ROLE_ERROR';
    const isMissing = (customRole as any) === 'ROLE_MISSING';
    
    let title = 'Role Verification Notice';
    let message = 'Your account does not have a verified role assigned.';
    if (isError) {
      title = 'Authorization Error';
      message = 'A security configuration error prevented your role from being loaded.';
    } else if (isMissing) {
      title = 'Orphaned Account Detected';
      message = 'Your account exists in Firebase Auth but is missing its authoritative users/{uid} document. You must recover your account.';
    }
    
    const handleRepair = async (e: any) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const role = formData.get('role') as string;
      const name = formData.get('name') as string;
      if (!role || !name) return;
      
      try {
        const { getFirestore, writeBatch, doc } = await import('firebase/firestore');
        const { app } = await import('../../lib/firebase');
        if (!app) throw new Error("Firebase app not initialized");
        const db = getFirestore(app);
        const batch = writeBatch(db);
        const uid = currentUser.uid;
        
        batch.set(doc(db, 'users', uid), {
          role: role,
          approvalStatus: role === 'STUDENT' ? 'APPROVED' : 'PENDING',
          createdAt: new Date().toISOString(),
          email: currentUser.email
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
        } else if (role === 'INDUSTRY') {
          batch.set(doc(db, 'industries', uid), {
            uid: uid,
            email: currentUser.email,
            companyName: name.trim(),
            status: 'PENDING_APPROVAL',
            createdAt: new Date().toISOString()
          });
        } else if (role === 'INSTITUTION') {
          batch.set(doc(db, 'institutions', uid), {
            uid: uid,
            email: currentUser.email,
            institutionName: name.trim(),
            status: 'PENDING_APPROVAL',
            createdAt: new Date().toISOString()
          });
        }
        await batch.commit();
        window.location.reload();
      } catch (err) {
        console.error("Failed to repair account:", err);
        alert("Failed to repair account: " + String(err));
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center text-slate-800 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto mb-4 text-amber-600">
            <ShieldAlert className="w-6 h-6" />
          </div>
          
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Signed in as <span className="font-semibold text-slate-900">{currentUser.email}</span>. {message}
          </p>
          
          {isMissing && (
            <form onSubmit={handleRepair} className="mt-4 p-4 bg-red-50 border border-red-100 rounded-xl text-left">
              <h3 className="text-sm font-semibold text-red-800 mb-2">Account Recovery:</h3>
              <p className="text-xs text-red-700 mb-3">Please select your intended role to complete registration.</p>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name / Company Name</label>
                  <input type="text" name="name" required className="w-full text-sm p-2 border border-slate-300 rounded" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Account Role</label>
                  <select name="role" required className="w-full text-sm p-2 border border-slate-300 rounded bg-white">
                    <option value="">Select Role...</option>
                    <option value="STUDENT">Student</option>
                    <option value="INDUSTRY">Industry (Company)</option>
                    <option value="INSTITUTION">Institution (University)</option>
                  </select>
                </div>
                <button type="submit" className="w-full py-2 bg-indigo-600 text-white rounded text-sm font-semibold">
                  Complete Registration
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 flex justify-center">
            <button
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center space-x-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Already authenticated state with missing or unexpected role
  if (currentUser && !['STUDENT', 'INDUSTRY', 'INSTITUTION'].includes(customRole || '')) {
    const isError = (customRole as any) === 'ROLE_ERROR';
    const isMissing = (customRole as any) === 'ROLE_MISSING';
    
    let title = 'Role Verification Notice';
    let message = 'Your account does not have a verified role assigned.';
    if (isError) {
      title = 'Authorization Error';
      message = 'A security configuration error prevented your role from being loaded.';
    } else if (isMissing) {
      title = 'Orphaned Account Detected';
      message = 'Your account exists in Firebase Auth but is missing its authoritative users/{uid} document. You must re-register or contact support.';
    }
    
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 text-center text-slate-800 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center mx-auto mb-4 text-amber-600">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Signed in as <span className="font-semibold text-slate-900">{currentUser.email}</span>. {message}
          </p>
          <div className="mt-6 flex justify-center">
            <button
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center space-x-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out & Retry</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Already authenticated with valid role (temporary view before redirect effect completes)
  if (currentUser && customRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 text-slate-800">
        <div className="w-10 h-10 rounded-2xl bg-indigo-100 border border-indigo-200 flex items-center justify-center mb-3 text-indigo-600">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
        <p className="text-sm font-semibold text-slate-600">Redirecting to your {customRole.toLowerCase()} dashboard...</p>
      </div>
    );
  }

  // Unauthenticated: Show dedicated login page UI
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row font-sans">
      
      {/* LEFT COLUMN: Branding Panel */}
      <div className="w-full lg:w-1/2 p-4 sm:p-6 lg:p-8 flex flex-col">
        <AuthBranding />
      </div>

      {/* RIGHT COLUMN: Login Panel */}
      <div className="w-full lg:w-1/2 p-4 sm:p-6 lg:p-8 flex flex-col relative">
        
        {/* Top Right Register Link */}
        {/* Top Right Register Link */}
        <div className="absolute top-8 right-8 hidden lg:flex items-center gap-3 text-sm z-20">
          <span className="text-slate-500 font-medium">New to SkillBridge?</span>
          <button
            onClick={handleRegisterClick}
            className="text-indigo-600 font-bold hover:text-indigo-800 transition flex items-center gap-1"
          >
            Create an account <span className="text-lg leading-none">→</span>
          </button>
        </div>

        <div className="flex-1 flex flex-col justify-center items-center max-w-md mx-auto w-full mt-4 lg:mt-0">
          
          {/* Main Login Card */}
          <div className="w-full max-w-[420px] bg-white border border-slate-200 rounded-3xl p-8 sm:p-10 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative z-10 mb-8">
            <LoginForm
              onNavigateForgotPassword={() => {
                if (onNavigate) onNavigate('/forgot-password');
                else {
                  window.history.pushState(null, '', '/forgot-password');
                  window.dispatchEvent(new Event('popstate'));
                }
              }}
            />

            <div className="mt-8 relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <span className="bg-white px-3">Or</span>
              </div>
            </div>

            <div className="mt-6 text-center text-sm font-medium">
              <span className="text-slate-500 block mb-1">Don't have an account?</span>
              <button
                type="button"
                onClick={handleRegisterClick}
                className="text-indigo-600 hover:text-indigo-800 transition font-bold"
              >
                Create your SkillBridge account
              </button>
            </div>
          </div>

          {/* Role Informational Cards */}
          <div className="w-full max-w-[500px] grid grid-cols-1 sm:grid-cols-3 gap-4 px-2">
            
            <div className="flex flex-col gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Student</h4>
                <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">Access your learning & career tools.</p>
              </div>
            </div>

            <div className="flex flex-col gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
              <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600 shrink-0">
                <Briefcase className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Industry</h4>
                <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">Find talent & create opportunities.</p>
              </div>
            </div>

            <div className="flex flex-col gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
              <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center text-teal-600 shrink-0">
                <Building className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Institution</h4>
                <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed">Track progress & make better decisions.</p>
              </div>
            </div>

          </div>

        </div>
      </div>
      
    </div>
  );
};

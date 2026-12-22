import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User as UserIcon,
  AlertCircle,
  Loader2,
  ArrowRight,
  Building2,
  Briefcase,
  CheckCircle2,
} from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { navigateTo } from '../../utils/navigation';
import { formatAuthError } from '../../utils/authErrors';
import { auth, db } from '../../lib/firebase';
import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { deleteUser, updateProfile } from 'firebase/auth';

interface RegisterFormProps {
  onSuccess?: () => void;
  onNavigateLogin?: () => void;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({ onSuccess, onNavigateLogin }) => {
  const { signUpWithEmail, signInWithGoogle, refreshClaims } = useFirebaseAuth();

  const [accountType, setAccountType] = useState<'STUDENT' | 'INSTITUTION' | 'INDUSTRY'>('STUDENT');
  const [organizationName, setOrganizationName] = useState('');
  const [organizationCode, setOrganizationCode] = useState('');
  const [organizationError, setOrganizationError] = useState('');
  const [pendingNotice, setPendingNotice] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [termsError, setTermsError] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    let valid = true;
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setConfirmPasswordError('');
    setTermsError('');
    setAuthError('');

    if (!name.trim()) {
      setNameError('Full Name is required.');
      valid = false;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Email address is required.');
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      valid = false;
    }

    if (!password) {
      setPasswordError('Password is required.');
      valid = false;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      valid = false;
    }

    if (password !== confirmPassword) {
      setConfirmPasswordError('Passwords do not match.');
      valid = false;
    }

    if (accountType !== 'STUDENT' && (!organizationName.trim() || organizationName.trim().length < 2)) {
      setOrganizationError(
        accountType === 'INSTITUTION'
          ? 'Please enter the official institution name.'
          : 'Please enter the organization or company name.'
      );
      valid = false;
    } else {
      setOrganizationError('');
    }

    if (!termsAccepted) {
      setTermsError('You must agree to the Terms of Service and Privacy Policy.');
      valid = false;
    }

    return valid;
  };

  const handleGoogleSignIn = async () => {
    if (loading) return;
    setLoading(true);
    setAuthError('');
    try {
      const res = await signInWithGoogle();
      if (res.success) {
        await refreshClaims();
        if (onSuccess) {
          onSuccess();
        }
      } else {
        setAuthError(res.error || 'Google Sign-In failed.');
      }
    } catch (err: any) {
      setAuthError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!validate()) {
      return;
    }

    setLoading(true);
    setAuthError('');

    try {
      const res = await signUpWithEmail(email.trim(), password);

      if (res.success) {
        if (auth?.currentUser) {
          await updateProfile(auth.currentUser, { displayName: name.trim() });
        }

        const uid = auth?.currentUser?.uid;
        if (!uid || !db) {
          setAuthError('Authentication session not ready. Please try again.');
          return;
        }

        try {
          const batch = writeBatch(db as any);
          const now = serverTimestamp();

          if (accountType === 'STUDENT') {
            // 1. Authoritative users/{uid} document (strictly STUDENT role, APPROVED)
            batch.set(doc(db as any, 'users', uid), {
              role: 'STUDENT',
              approvalStatus: 'APPROVED',
              createdAt: now,
              email: email.trim(),
            });

            // 2. Authoritative students/{uid} profile document
            batch.set(doc(db as any, 'students', uid), {
              uid: uid,
              fullName: name.trim(),
              email: email.trim(),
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
          } else {
            // Organization signup enters strict PENDING approval workflow (never auto-verified by email domain)
            const orgName = organizationName.trim();
            batch.set(doc(db as any, 'users', uid), {
              role: accountType,
              approvalStatus: 'PENDING',
              organizationRecordId: uid,
              createdAt: now,
              email: email.trim(),
            });

            if (accountType === 'INSTITUTION') {
              batch.set(doc(db as any, 'institutions', uid), {
                id: uid,
                userId: uid,
                name: orgName,
                contactName: name.trim(),
                email: email.trim(),
                officialEmail: email.trim(),
                status: 'PENDING_APPROVAL',
                approvalStatus: 'PENDING',
                verificationStatus: 'PENDING',
                verified: false,
                submittedRegistrationRef: organizationCode.trim(),
                createdAt: now,
                updatedAt: now,
              });
            } else {
              batch.set(doc(db as any, 'industries', uid), {
                id: uid,
                userId: uid,
                companyName: orgName,
                name: orgName,
                contactName: name.trim(),
                email: email.trim(),
                status: 'PENDING_APPROVAL',
                approvalStatus: 'PENDING',
                verificationStatus: 'PENDING',
                verified: false,
                submittedRegistrationRef: organizationCode.trim(),
                createdAt: now,
                updatedAt: now,
              });
            }
          }

          await batch.commit();
        } catch (batchErr: any) {
          console.error('[Registration] Atomic profile creation failed:', batchErr);
          if (auth?.currentUser) {
            await deleteUser(auth.currentUser).catch((delErr) => {
              console.error('[Registration] Cleanup orphaned auth account failed:', delErr);
            });
          }
          setAuthError('Unable to complete account initialization due to a network or database error. Please try again.');
          return;
        }

        await refreshClaims();
        if (accountType !== 'STUDENT') {
          setPendingNotice(
            `Your ${accountType === 'INSTITUTION' ? 'institution' : 'employer'} registration is pending manual platform administrator verification.`
          );
        }
        if (onSuccess) {
          onSuccess();
        }
      } else {
        setAuthError(res.error || 'Registration failed. Please check your details.');
      }
    } catch (err: any) {
      setAuthError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      {/* Form Header */}
      <div className="mb-6">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Create Student Account
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1.5 font-medium">
          Join SkillBridge to build verified skill evidence and get discovered by employers.
        </p>
      </div>

      {authError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start space-x-2.5 text-xs text-rose-700 shadow-sm animate-in fade-in"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
          <div className="flex-1 font-medium">{authError}</div>
        </div>
      )}

      {pendingNotice && (
        <div
          role="status"
          className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start space-x-2.5 text-xs text-emerald-800 shadow-sm"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
          <div className="flex-1 font-medium">{pendingNotice}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Account Role Selection */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Account Type
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'STUDENT', label: 'Student', icon: UserIcon },
                { id: 'INSTITUTION', label: 'Institution', icon: Building2 },
                { id: 'INDUSTRY', label: 'Employer', icon: Briefcase },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = accountType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAccountType(opt.id);
                    setOrganizationError('');
                    setPendingNotice('');
                  }}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#EAF4FF] border-[#1457D9] text-[#1457D9]'
                      : 'bg-white border-[#DBE8F7] text-[#52627A] hover:bg-[#F8FBFE]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
          {accountType !== 'STUDENT' && (
            <p className="mt-1.5 text-[11px] text-[#52627A]">
              Organization accounts require manual Platform Admin review before access is activated.
            </p>
          )}
        </div>

        {accountType !== 'STUDENT' && (
          <div className="space-y-3 p-3 rounded-md bg-[#F8FBFE] border border-[#DBE8F7]">
            <div>
              <label htmlFor="reg-org-name-field" className="block text-xs font-bold text-slate-700 mb-1">
                {accountType === 'INSTITUTION' ? 'Institution Name' : 'Company / Organization Name'}
              </label>
              <input
                id="reg-org-name-field"
                type="text"
                required
                value={organizationName}
                onChange={(e) => {
                  setOrganizationName(e.target.value);
                  if (organizationError) setOrganizationError('');
                }}
                placeholder={accountType === 'INSTITUTION' ? 'e.g. Indian Institute of Technology Madras' : 'e.g. Acme Systems Pvt Ltd'}
                className="w-full bg-white border border-[#DBE8F7] focus:border-[#1457D9] rounded-md px-3 py-2 text-xs text-[#15243D] focus:outline-none"
              />
              {organizationError && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600">{organizationError}</p>
              )}
            </div>
            <div>
              <label htmlFor="reg-org-code-field" className="block text-xs font-bold text-slate-700 mb-1">
                {accountType === 'INSTITUTION'
                  ? 'AISHE / AICTE Code (Optional — verified manually)'
                  : 'CIN / Official Website Domain (Optional — verified manually)'}
              </label>
              <input
                id="reg-org-code-field"
                type="text"
                value={organizationCode}
                onChange={(e) => setOrganizationCode(e.target.value)}
                placeholder={accountType === 'INSTITUTION' ? 'e.g. U-0456' : 'e.g. acme.example'}
                className="w-full bg-white border border-[#DBE8F7] focus:border-[#1457D9] rounded-md px-3 py-2 text-xs text-[#15243D] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Full Name */}
        <div>
          <label htmlFor="reg-name-field" className="block text-xs font-bold text-slate-700 mb-1.5">
            Full Name
          </label>
          <div className="relative">
            <UserIcon
              className={`w-4 h-4 absolute left-3.5 top-3 ${
                nameError ? 'text-rose-400' : 'text-slate-400'
              } pointer-events-none`}
            />
            <input
              id="reg-name-field"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError('');
              }}
              placeholder="Jane Doe"
              className={`w-full bg-white border ${
                nameError
                  ? 'border-rose-300 ring-2 ring-rose-100'
                  : 'border-[#DBE8F7] focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15'
              } rounded-md pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#15243D] placeholder-slate-400 focus:outline-none transition-colors font-medium`}
            />
          </div>
          {nameError && (
            <p className="mt-1.5 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {nameError}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label htmlFor="reg-email-field" className="block text-xs font-bold text-slate-700 mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail
              className={`w-4 h-4 absolute left-3.5 top-3 ${
                emailError ? 'text-rose-400' : 'text-slate-400'
              } pointer-events-none`}
            />
            <input
              id="reg-email-field"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError('');
              }}
              placeholder="jane.doe@university.edu"
              className={`w-full bg-white border ${
                emailError
                  ? 'border-rose-300 ring-2 ring-rose-100'
                  : 'border-[#DBE8F7] focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15'
              } rounded-md pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#15243D] placeholder-slate-400 focus:outline-none transition-colors font-medium`}
            />
          </div>
          {emailError && (
            <p className="mt-1.5 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {emailError}
            </p>
          )}
        </div>

        {/* Password Fields Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Password */}
          <div>
            <label htmlFor="reg-password-field" className="block text-xs font-bold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock
                className={`w-4 h-4 absolute left-3.5 top-3 ${
                  passwordError ? 'text-rose-400' : 'text-slate-400'
                } pointer-events-none`}
              />
              <input
                id="reg-password-field"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError('');
                }}
                placeholder="••••••••"
                className={`w-full bg-white border ${
                  passwordError
                    ? 'border-rose-300 ring-2 ring-rose-100'
                    : 'border-[#DBE8F7] focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15'
                } rounded-md pl-10 pr-9 py-2.5 text-xs sm:text-sm text-[#15243D] placeholder-slate-400 focus:outline-none transition-colors font-medium`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordError && (
              <p className="mt-1 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {passwordError}
              </p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label htmlFor="reg-confirm-password-field" className="block text-xs font-bold text-slate-700 mb-1.5">
              Confirm Password
            </label>
            <div className="relative">
              <Lock
                className={`w-4 h-4 absolute left-3.5 top-3 ${
                  confirmPasswordError ? 'text-rose-400' : 'text-slate-400'
                } pointer-events-none`}
              />
              <input
                id="reg-confirm-password-field"
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (confirmPasswordError) setConfirmPasswordError('');
                }}
                placeholder="••••••••"
                className={`w-full bg-white border ${
                  confirmPasswordError
                    ? 'border-rose-300 ring-2 ring-rose-100'
                    : 'border-[#DBE8F7] focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15'
                } rounded-md pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#15243D] placeholder-slate-400 focus:outline-none transition-colors font-medium`}
              />
            </div>
            {confirmPasswordError && (
              <p className="mt-1 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {confirmPasswordError}
              </p>
            )}
          </div>
        </div>


        {/* Terms Acceptance */}
        <div>
          <label className="flex items-start space-x-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              id="register-terms"
              checked={termsAccepted}
              onChange={(e) => {
                setTermsAccepted(e.target.checked);
                if (termsError) setTermsError('');
              }}
              className="w-4 h-4 mt-0.5 rounded border-[#DBE8F7] text-[#1457D9] focus:ring-[#1457D9] accent-[#1457D9]"
            />
            <span>
              I agree to the{' '}
              <a
                href="/terms-and-conditions"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigateTo('/terms-and-conditions');
                }}
                className="text-[#1457D9] font-semibold underline underline-offset-2 hover:text-[#1048B8]"
              >
                Terms &amp; Conditions
              </a>{' '}
              and{' '}
              <a
                href="/privacy-policy"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigateTo('/privacy-policy');
                }}
                className="text-[#1457D9] font-semibold underline underline-offset-2 hover:text-[#1048B8]"
              >
                Privacy Policy
              </a>.
            </span>
          </label>
          {termsError && (
            <p className="mt-1 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {termsError}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-md bg-[#1457D9] hover:bg-[#1048B8] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1457D9] cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating your account...</span>
              </>
            ) : (
              <>
                <span>Create Student Account</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Switch to Login */}
      {onNavigateLogin && (
        <div className="mt-6 text-center text-xs sm:text-sm font-medium">
          <span className="text-[#52627A]">Already registered? </span>
          <button
            type="button"
            onClick={onNavigateLogin}
            className="text-[#1457D9] hover:text-[#1048B8] transition-colors font-semibold cursor-pointer"
          >
            Sign in to your account
          </button>
        </div>
      )}

      {/* OR Divider */}
      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200"></div>
        </div>
        <div className="relative flex justify-center text-xs font-medium text-slate-500">
          <span className="bg-white px-3">or</span>
        </div>
      </div>

      {/* Sign up with Google Button */}
      <div>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-md bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-3 transition shadow-xs cursor-pointer"
        >
          <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" viewBox="0 0 24 24">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          <span>Sign up with Google</span>
        </button>
      </div>
    </div>
  );
};

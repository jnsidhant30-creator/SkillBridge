import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User as UserIcon,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { navigateTo } from '../../utils/navigation';
import { formatAuthError } from '../../utils/authErrors';
import { auth, db } from '../../lib/firebase';
import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { deleteUser, updateProfile } from 'firebase/auth';

interface LoginFormProps {
  onSuccess?: () => void;
  onNavigateForgotPassword?: () => void;
  onNavigateRegister?: () => void;
  defaultMode?: 'login' | 'register';
  onModeChange?: (mode: 'login' | 'register') => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onNavigateForgotPassword,
  onNavigateRegister,
  defaultMode = 'login',
  onModeChange,
}) => {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, refreshClaims } = useFirebaseAuth();

  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);

  // Sync mode if defaultMode changes
  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  // Login & Shared Form States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Registration-specific States
  const [name, setName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Validation & Error States
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [termsError, setTermsError] = useState('');
  const [authError, setAuthError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Load remembered email on mount
  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem('sb_remember_email');
      if (savedEmail) {
        setEmail(savedEmail);
      }
    } catch {
      // localStorage may be unavailable in some sandboxes
    }
  }, []);

  const switchMode = (newMode: 'login' | 'register') => {
    setMode(newMode);
    setAuthError('');
    setEmailError('');
    setPasswordError('');
    setNameError('');
    setConfirmPasswordError('');
    setTermsError('');
    setSuccessMessage('');
    if (onModeChange) {
      onModeChange(newMode);
    }
  };

  const validateLogin = (): boolean => {
    let valid = true;
    setEmailError('');
    setPasswordError('');
    setAuthError('');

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

    return valid;
  };

  const validateRegister = (): boolean => {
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

    if (!termsAccepted) {
      setTermsError('You must agree to the Terms of Service and Privacy Policy.');
      valid = false;
    }

    return valid;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!validateLogin()) {
      return;
    }

    setLoading(true);
    setAuthError('');

    try {
      const res = await signInWithEmail(email.trim(), password);
      if (res.success) {
        if (rememberMe) {
          try {
            localStorage.setItem('sb_remember_email', email.trim());
          } catch {
            // ignore
          }
        } else {
          try {
            localStorage.removeItem('sb_remember_email');
          } catch {
            // ignore
          }
        }
        await refreshClaims();
        if (onSuccess) {
          onSuccess();
        }
      } else {
        setAuthError(res.error || 'Authentication failed. Please check your credentials.');
      }
    } catch (err: any) {
      setAuthError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!validateRegister()) {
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

        setSuccessMessage('Student account created successfully! Setting up your workspace...');
        await refreshClaims();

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

  return (
    <div className="w-full">
      {/* Tab Switcher: Sign In vs Create Account */}
      <div className="flex items-center p-1 bg-[#F1F6FC] rounded-md mb-6 border border-[#DBE8F7]">
        <button
          type="button"
          onClick={() => switchMode('login')}
          className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            mode === 'login'
              ? 'bg-[#1457D9] text-white shadow-2xs'
              : 'text-[#4B5F7B] hover:text-[#15243D]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            mode === 'register'
              ? 'bg-[#1457D9] text-white shadow-2xs'
              : 'text-[#4B5F7B] hover:text-[#15243D]'
          }`}
        >
          Create Account
        </button>
      </div>

      {/* Auth Card Header */}
      <div className="mb-5 text-center">
        <h2 className="text-xl sm:text-2xl font-bold text-[#15243D] tracking-tight">
          {mode === 'login' ? 'Sign in to your account' : 'Create a student account'}
        </h2>
        <p className="text-xs sm:text-sm text-[#52627A] mt-1.5 leading-relaxed max-w-sm mx-auto">
          {mode === 'login'
            ? 'Access your student, institution, or employer workspace.'
            : 'Build verified skill records and apply for internships and jobs.'}
        </p>
      </div>

      {/* Global Alert Banners */}
      {authError && (
        <div
          role="alert"
          className="mb-3.5 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start space-x-2.5 text-xs text-rose-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
          <div className="flex-1 font-medium">{authError}</div>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mb-3.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start space-x-2.5 text-xs text-emerald-800"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
          <div className="flex-1 font-medium">{successMessage}</div>
        </div>
      )}


      {/* FORM: LOGIN MODE */}
      {mode === 'login' && (
        <form onSubmit={handleLoginSubmit} noValidate className="space-y-3.5">
          {/* Email Field */}
          <div>
            <label htmlFor="login-email" className="block text-xs font-bold text-[#455872] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail
                className={`w-4 h-4 absolute left-3.5 top-3.5 ${
                  emailError ? 'text-rose-400' : 'text-[#52627A]'
                } pointer-events-none`}
              />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError('');
                }}
                placeholder="you@college.edu"
                className={`w-full h-11 bg-white border ${
                  emailError
                    ? 'border-rose-300 ring-3 ring-rose-50'
                    : 'border-[#DBE8F7] focus:border-[#75BFF0] focus:ring-3 focus:ring-[#20BDF3]/15'
                } rounded-md pl-10 pr-4 text-xs text-[#15243D] placeholder-[#8A97AA] focus:outline-none transition font-medium`}
              />
            </div>
            {emailError && (
              <p className="mt-1.5 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {emailError}
              </p>
            )}
          </div>

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-xs font-bold text-[#455872]">
                Password
              </label>
              {onNavigateForgotPassword && (
                <button
                  type="button"
                  onClick={onNavigateForgotPassword}
                  className="text-xs font-bold text-[#1457D9] hover:text-[#0F2C5C] transition cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock
                className={`w-4 h-4 absolute left-3.5 top-3.5 ${
                  passwordError ? 'text-rose-400' : 'text-[#52627A]'
                } pointer-events-none`}
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError('');
                }}
                placeholder="••••••••"
                className={`w-full h-11 bg-white border ${
                  passwordError
                    ? 'border-rose-300 ring-3 ring-rose-50'
                    : 'border-[#DBE8F7] focus:border-[#75BFF0] focus:ring-3 focus:ring-[#20BDF3]/15'
                } rounded-md pl-10 pr-12 text-xs text-[#15243D] placeholder-[#8A97AA] focus:outline-none transition font-medium`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-2 p-1.5 bg-[#EEF6FF] text-[#1457D9] hover:bg-[#E0EFFF] rounded-md transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordError && (
              <p className="mt-1.5 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {passwordError}
              </p>
            )}
          </div>

          {/* Remember Me */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center space-x-2 text-xs font-semibold text-[#52627A] cursor-pointer select-none">
              <input
                type="checkbox"
                id="remember-me"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-[#DBE8F7] text-[#1457D9] focus:ring-[#1457D9] transition accent-[#1457D9]"
              />
              <span>Remember me on this browser</span>
            </label>
          </div>

          {/* Sign In Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-md bg-[#1457D9] hover:bg-[#1048B8] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* FORM: REGISTER MODE */}
      {mode === 'register' && (
        <form onSubmit={handleRegisterSubmit} noValidate className="space-y-3.5">
          {/* Full Name */}
          <div>
            <label htmlFor="reg-name" className="block text-xs font-bold text-[#455872] mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <UserIcon
                className={`w-4 h-4 absolute left-3.5 top-3.5 ${
                  nameError ? 'text-rose-400' : 'text-[#52627A]'
                } pointer-events-none`}
              />
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError('');
                }}
                placeholder="Jane Doe"
                className={`w-full h-11 bg-white border ${
                  nameError
                    ? 'border-rose-300 ring-3 ring-rose-50'
                    : 'border-[#DBE8F7] focus:border-[#75BFF0] focus:ring-3 focus:ring-[#20BDF3]/15'
                } rounded-md pl-10 pr-4 text-xs text-[#15243D] placeholder-[#8A97AA] focus:outline-none transition font-medium`}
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
            <label htmlFor="reg-email" className="block text-xs font-bold text-[#455872] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail
                className={`w-4 h-4 absolute left-3.5 top-3.5 ${
                  emailError ? 'text-rose-400' : 'text-[#52627A]'
                } pointer-events-none`}
              />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError('');
                }}
                placeholder="jane.doe@university.edu"
                className={`w-full h-11 bg-white border ${
                  emailError
                    ? 'border-rose-300 ring-3 ring-rose-50'
                    : 'border-[#DBE8F7] focus:border-[#75BFF0] focus:ring-3 focus:ring-[#20BDF3]/15'
                } rounded-md pl-10 pr-4 text-xs text-[#15243D] placeholder-[#8A97AA] focus:outline-none transition font-medium`}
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
              <label htmlFor="reg-password" className="block text-xs font-bold text-[#455872] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 absolute left-3.5 top-3.5 ${
                    passwordError ? 'text-rose-400' : 'text-[#52627A]'
                  } pointer-events-none`}
                />
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="••••••••"
                  className={`w-full h-11 bg-white border ${
                    passwordError
                      ? 'border-rose-300 ring-3 ring-rose-50'
                      : 'border-[#DBE8F7] focus:border-[#75BFF0] focus:ring-3 focus:ring-[#20BDF3]/15'
                  } rounded-lg pl-10 pr-9 text-xs text-[#15243D] placeholder-[#8A97AA] focus:outline-none transition font-medium`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-2 p-1.5 bg-[#EEF6FF] text-[#1457D9] hover:bg-[#E0EFFF] rounded-md transition cursor-pointer"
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
              <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-[#455872] mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 absolute left-3.5 top-3.5 ${
                    confirmPasswordError ? 'text-rose-400' : 'text-[#52627A]'
                  } pointer-events-none`}
                />
                <input
                  id="reg-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (confirmPasswordError) setConfirmPasswordError('');
                  }}
                  placeholder="••••••••"
                  className={`w-full h-11 bg-white border ${
                    confirmPasswordError
                      ? 'border-rose-300 ring-3 ring-rose-50'
                      : 'border-[#DBE8F7] focus:border-[#75BFF0] focus:ring-3 focus:ring-[#20BDF3]/15'
                  } rounded-md pl-10 pr-4 text-xs text-[#15243D] placeholder-[#8A97AA] focus:outline-none transition font-medium`}
                />
              </div>
              {confirmPasswordError && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {confirmPasswordError}
                </p>
              )}
            </div>
          </div>

          {/* Terms & Privacy Acceptance */}
          <div>
            <label className="flex items-start space-x-2 text-xs font-semibold text-[#52627A] cursor-pointer select-none">
              <input
                type="checkbox"
                id="reg-terms"
                checked={termsAccepted}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (termsError) setTermsError('');
                }}
                className="w-4 h-4 mt-0.5 rounded border-[#DBE8F7] text-[#1457D9] focus:ring-[#1457D9] transition accent-[#1457D9]"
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

          {/* Submit Register Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-md bg-[#1457D9] hover:bg-[#1048B8] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Switcher Link */}
      <div className="mt-5 text-center text-xs font-medium">
        {mode === 'login' ? (
          <div>
            <span className="text-[#52627A]">Don&apos;t have a student account? </span>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className="text-[#1457D9] hover:text-[#1048B8] transition-colors font-semibold cursor-pointer"
            >
              Sign up here
            </button>
          </div>
        ) : (
          <div>
            <span className="text-[#52627A]">Already registered? </span>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="text-[#1457D9] hover:text-[#1048B8] transition-colors font-semibold cursor-pointer"
            >
              Sign in to your account
            </button>
          </div>
        )}
      </div>

      {/* Bottom Placement: OR Divider & Google Sign-In Button (Both Modes) */}
      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#DBE8F7]"></div>
        </div>
        <div className="relative flex justify-center text-xs font-medium text-[#52627A]">
          <span className="bg-white px-3">or</span>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full h-11 px-3 rounded-md bg-white border border-[#DBE8F7] hover:bg-[#F8FBFE] disabled:opacity-50 text-[#15243D] text-xs sm:text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
          <span>{mode === 'login' ? 'Continue with Google' : 'Sign up with Google'}</span>
        </button>
      </div>

      {/* Footer Links */}
      <div className="flex items-center justify-center gap-4 mt-6 pt-4 border-t border-[#DBE8F7] text-[11px] font-medium text-[#52627A]">
        <a
          href="/privacy-policy"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('/privacy-policy');
          }}
          className="hover:text-[#1457D9] transition-colors"
        >
          Privacy Policy
        </a>
        <span>&middot;</span>
        <a
          href="/terms-and-conditions"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('/terms-and-conditions');
          }}
          className="hover:text-[#1457D9] transition-colors"
        >
          Terms &amp; Conditions
        </a>
        <span>&middot;</span>
        <a
          href="/contact"
          onClick={(e) => {
            e.preventDefault();
            navigateTo('/contact');
          }}
          className="hover:text-[#1457D9] transition-colors"
        >
          Support
        </a>
      </div>
    </div>
  );
};

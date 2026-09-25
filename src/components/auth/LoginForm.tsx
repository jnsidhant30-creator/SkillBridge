import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, LogIn, AlertCircle, Loader2 } from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { formatAuthError } from '../../utils/authErrors';

interface LoginFormProps {
  onSuccess?: () => void;
  onNavigateForgotPassword?: () => void;
  onNavigateRegister?: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onNavigateForgotPassword,
  onNavigateRegister,
}) => {
  const { signInWithEmail } = useFirebaseAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!validate()) {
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
            // ignore localStorage quota error
          }
        } else {
          try {
            localStorage.removeItem('sb_remember_email');
          } catch {
            // ignore
          }
        }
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

  return (
    <div className="w-full">
      {/* Auth Form Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-6 lg:hidden">
          {/* Mobile Logo display if left panel is hidden */}
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
          </div>
          <span className="font-bold text-lg text-slate-900">SkillBridge</span>
        </div>
        <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Welcome Back</h2>
        <p className="text-sm text-slate-500 mt-2">
          Sign in to continue your SkillBridge journey.
        </p>
      </div>

      {/* Global Error Alert Banner */}
      {authError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2.5 text-xs text-rose-700 shadow-sm"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
          <div className="flex-1 font-medium">{authError}</div>
        </div>
      )}

      {/* Main Login Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Email Field */}
        <div>
          <label htmlFor="login-email" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className={`w-5 h-5 absolute left-3.5 top-3 ${emailError ? 'text-rose-400' : 'text-slate-400'} pointer-events-none`} />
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
              placeholder="Enter your email address"
              className={`w-full bg-white border ${
                emailError ? 'border-rose-300 ring-4 ring-rose-50' : 'border-slate-300 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-50'
              } rounded-xl pl-11 pr-4 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none transition font-medium`}
            />
          </div>
          {emailError && <p className="mt-1.5 text-xs font-semibold text-rose-600 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {emailError}</p>}
        </div>

        {/* Password Field */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800">
              Password
            </label>
            {onNavigateForgotPassword && (
              <button
                type="button"
                onClick={onNavigateForgotPassword}
                className="text-sm font-semibold text-indigo-600 hover:text-indigo-800 transition"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <Lock className={`w-5 h-5 absolute left-3.5 top-3 ${passwordError ? 'text-rose-400' : 'text-slate-400'} pointer-events-none`} />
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
              placeholder="Enter your password"
              className={`w-full bg-white border ${
                passwordError ? 'border-rose-300 ring-4 ring-rose-50' : 'border-slate-300 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-50'
              } rounded-xl pl-11 pr-11 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none transition font-medium`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 focus:outline-none transition"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {passwordError && <p className="mt-1.5 text-xs font-semibold text-rose-600 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> {passwordError}</p>}
        </div>

        {/* Remember Me Checkbox */}
        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center space-x-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              id="remember-me"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 focus:ring-2 transition"
            />
            <span>Remember me on this browser</span>
          </label>
        </div>

        {/* Submit Login Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center space-x-2 transition shadow-md focus:outline-none focus:ring-4 focus:ring-indigo-500/30 active:scale-[0.99]"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <span className="text-lg leading-none ml-1">→</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

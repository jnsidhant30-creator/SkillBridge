import React, { useState } from 'react';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { formatAuthError } from '../../utils/authErrors';
import { BrandLogo } from '../common/BrandMark';

interface ForgotPasswordPageProps {
  onNavigateLogin?: () => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({ onNavigateLogin }) => {
  const { sendPasswordReset } = useFirebaseAuth();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setStatusMessage(null);
    setEmailError('');

    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError('Please enter your email address.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      const res = await sendPasswordReset(trimmed);
      if (res.success) {
        setStatusMessage({
          type: 'success',
          text: 'Password reset link sent! Please check your email inbox for instructions to set a new password.',
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: res.error || 'Failed to send password reset email. Please try again.',
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: formatAuthError(err),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FBFE] flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="w-full max-w-md bg-white border border-[#DBE8F7] rounded-lg p-6 sm:p-8 shadow-xs">
        {/* Brand Header */}
        <div className="mb-6">
          <BrandLogo markSize={34} />
        </div>

        <div className="mb-6">
          <h1 className="text-xl sm:text-2xl font-bold text-[#15243D] tracking-tight">Reset password</h1>
          <p className="text-xs sm:text-sm text-[#52627A] mt-1.5 leading-relaxed">
            Enter your registered SkillBridge email address and we will send you a password reset link.
          </p>
        </div>

        {/* Status Alerts */}
        {statusMessage && (
          <div
            role="alert"
            className={`mb-5 p-3 rounded-lg border flex items-start space-x-2.5 text-xs ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            )}
            <div className="flex-1 font-medium leading-relaxed">{statusMessage.text}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-xs font-semibold text-[#15243D] mb-1.5">
              Account Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-[#52627A] pointer-events-none" />
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError('');
                }}
                placeholder="name@university.edu"
                className={`w-full h-11 bg-white border ${
                  emailError
                    ? 'border-rose-300 ring-2 ring-rose-100'
                    : 'border-[#DBE8F7] focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15'
                } rounded-md pl-10 pr-4 text-sm text-[#15243D] placeholder-[#8A97AA] focus:outline-none transition-colors`}
              />
            </div>
            {emailError && <p className="mt-1 text-[11px] font-semibold text-rose-600">{emailError}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-md bg-[#1457D9] hover:bg-[#1048B8] disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>Send Password Reset Link</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#DBE8F7] text-center">
          <button
            type="button"
            onClick={onNavigateLogin}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1457D9] hover:text-[#1048B8] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Sign In</span>
          </button>
        </div>
      </div>
    </div>
  );
};

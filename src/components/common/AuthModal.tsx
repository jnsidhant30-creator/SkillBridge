import React, { useState } from 'react';
import { X, Mail, Lock, LogIn, UserPlus, AlertCircle, CheckCircle } from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { BrandMark } from './BrandMark';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useFirebaseAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setLoading(true);

    try {
      const res = isRegister
        ? await signUpWithEmail(email, password)
        : await signInWithEmail(email, password);

      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          onClose();
          setSuccess(false);
          setEmail('');
          setPassword('');
        }, 1200);
      } else {
        setErrorMessage(res.error || 'Authentication failed. Please check credentials.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected authentication error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res.success) {
        onClose();
      } else {
        setErrorMessage(res.error || 'Google sign-in failed.');
      }
    } catch (e: any) {
      setErrorMessage(e.message || 'Google sign-in error.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
        <div className="relative w-full max-w-sm bg-white border border-[#DBE8F7] rounded-lg p-6 text-center shadow-md">
          <div className="w-12 h-12 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 mx-auto mb-3">
            <CheckCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#15243D]">Signed in</h3>
          <p className="text-xs text-[#52627A] mt-1">Loading your SkillBridge workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isRegister ? 'Create SkillBridge Account' : 'Sign in to SkillBridge'}
        className="relative w-full max-w-md bg-white border border-[#DBE8F7] rounded-lg p-6 shadow-md text-[#15243D]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-1.5 text-[#52627A] hover:text-[#15243D] hover:bg-[#F1F6FC] rounded-md transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <BrandMark size={36} />
          <div>
            <h2 className="text-lg font-bold text-[#15243D]">
              {isRegister ? 'Create SkillBridge Account' : 'Sign in to SkillBridge'}
            </h2>
            <p className="text-xs text-[#52627A]">Access your role-verified account</p>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#15243D] mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3 top-3 text-[#52627A]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.edu"
                className="w-full bg-white border border-[#DBE8F7] rounded-md pl-9 pr-3 py-2 text-sm text-[#15243D] placeholder-[#8A97AA] focus:outline-none focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#15243D] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3 top-3 text-[#52627A]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-white border border-[#DBE8F7] rounded-md pl-9 pr-3 py-2 text-sm text-[#15243D] placeholder-[#8A97AA] focus:outline-none focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15 transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-md bg-[#1457D9] hover:bg-[#1048B8] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
          >
            {loading ? (
              <span>Authenticating...</span>
            ) : isRegister ? (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Register with Email</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </>
            )}
          </button>
        </form>

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#DBE8F7]"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-3 text-[#52627A]">or</span>
          </div>
        </div>

        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          type="button"
          className="w-full py-2.5 px-4 rounded-md bg-white hover:bg-[#F8FBFE] border border-[#DBE8F7] text-[#15243D] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loading ? <span>Connecting...</span> : <span>Continue with Google</span>}
        </button>

        <div className="mt-4 pt-4 border-t border-[#DBE8F7] flex items-center justify-between text-xs">
          <span className="text-[#52627A]">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}
          </span>
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setErrorMessage('');
            }}
            className="text-[#1457D9] hover:text-[#1048B8] font-semibold transition-colors cursor-pointer"
          >
            {isRegister ? 'Sign in' : 'Create an account'}
          </button>
        </div>
      </div>
    </div>
  );
};

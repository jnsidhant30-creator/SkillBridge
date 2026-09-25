import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, UserPlus, GraduationCap, Building2, School, AlertCircle, Loader2, User as UserIcon } from 'lucide-react';
import { useFirebaseAuth } from '../../context/AuthContext';
import { formatAuthError } from '../../utils/authErrors';
import { app, auth, db } from '../../lib/firebase';
import { doc, setDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { deleteUser, updateProfile } from 'firebase/auth';

type AccountType = 'STUDENT' | 'INDUSTRY' | 'INSTITUTION' | null;

interface RegisterFormProps {
  onSuccess?: () => void;
  onNavigateLogin?: () => void;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({ onSuccess, onNavigateLogin }) => {
  const { signUpWithEmail, refreshClaims, logout } = useFirebaseAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accountType, setAccountType] = useState<AccountType>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [accountTypeError, setAccountTypeError] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  // Success message state for unverified accounts
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const validate = (): boolean => {
    let valid = true;
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setConfirmPasswordError('');
    setAccountTypeError('');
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

    if (!accountType) {
      setAccountTypeError('Please select how you will use SkillBridge.');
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
      const res = await signUpWithEmail(email.trim(), password);
      
      if (res.success) {
        // Update user profile with full name
        if (auth?.currentUser) {
          await updateProfile(auth.currentUser, { displayName: name.trim() });
        }

        // ATOMIC REGISTRATION BATCH
        try {
          const batch = writeBatch(db as any);
            if (!auth?.currentUser) {
              setAuthError('User not authenticated');
              return;
            }
            const uid = auth.currentUser?.uid;
            
            // 1. users/{uid}
            batch.set(doc(db as any, 'users', uid), {
              role: accountType,
              approvalStatus: accountType === 'STUDENT' ? 'APPROVED' : 'PENDING',
              createdAt: serverTimestamp(),
              email: email.trim()
            });
            
            // 2. profile document
            if (accountType === 'STUDENT') {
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
                profileCompletion: 20, // baseline for having fullName and email
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else if (accountType === 'INDUSTRY') {
              batch.set(doc(db as any, 'industries', uid), {
                uid: uid,
                email: email.trim(),
                companyName: name.trim(),
                status: 'PENDING_APPROVAL',
                createdAt: serverTimestamp()
              });
            } else if (accountType === 'INSTITUTION') {
              batch.set(doc(db as any, 'institutions', uid), {
                uid: uid,
                email: email.trim(),
                institutionName: name.trim(),
                status: 'PENDING_APPROVAL',
                createdAt: serverTimestamp()
              });
            }

            await batch.commit();
          } catch (batchErr: any) {
            console.error('[Registration] Atomic batch failed:', batchErr);
            // CLEAN UP: Delete the orphaned Firebase Auth account
            if (auth?.currentUser) {
              await deleteUser(auth.currentUser).catch((delErr) => {
                console.error('[Registration] Failed to cleanup orphaned auth account:', delErr);
              });
            }
            setAuthError('Registration failed due to a security policy or network error. Please try again.');
            return;
          }

          // Force AuthContext to refresh claims/profiles
          await refreshClaims();

          if (accountType === 'INDUSTRY' || accountType === 'INSTITUTION') {
            await logout();
            setVerificationNotice(`Your account has been created. A platform administrator must verify and activate your ${accountType === 'INDUSTRY' ? 'Industry' : 'Institution'} account before you can access the platform.`);
          } else if (onSuccess) {
            onSuccess();
          }
        } else {

        console.error('[RegisterForm] setting authError to:', res.error);
        setAuthError(res.error || 'Unable to create your account. Please try again.');
      }
    } catch (err: any) {
      console.error('[RegisterForm] Catch block triggered with err:', err);
      setAuthError("CAUGHT: " + String(err.message || err));
    } finally {
      setLoading(false);
    }
  };

  if (verificationNotice) {
    return (
      <div className="w-full text-center">
        <div className="w-16 h-16 bg-green-100 border border-green-200 rounded-full flex items-center justify-center mx-auto mb-6">
          <School className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-4">Registration Complete</h2>
        <p className="text-slate-600 leading-relaxed mb-8">{verificationNotice}</p>
        <button
          onClick={onNavigateLogin}
          className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-2 transition"
        >
          Return to Login
        </button>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Auth Form Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Create your SkillBridge account</h2>
        <p className="text-sm text-slate-500 mt-1.5 font-medium">
          Join the platform and start your journey today.
        </p>
      </div>

      {authError && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-sm text-rose-700">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="font-medium leading-relaxed">{authError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        
        {/* Name Field */}
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">
            Full Name
          </label>
          <div className="relative">
            <UserIcon className={`w-5 h-5 absolute left-3.5 top-3 ${nameError ? 'text-rose-400' : 'text-slate-400'}`} />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => { setName(e.target.value); setNameError(''); }}
              placeholder="Jane Doe"
              className={`w-full bg-white border ${nameError ? 'border-rose-300 ring-4 ring-rose-50' : 'border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50'} rounded-xl pl-11 pr-4 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none transition font-medium`}
            />
          </div>
          {nameError && (
            <p className="mt-2 text-xs font-semibold text-rose-500 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" /> {nameError}
            </p>
          )}
        </div>

        {/* Email Field */}
        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2">
            Email Address
          </label>
          <div className="relative">
            <Mail className={`w-5 h-5 absolute left-3.5 top-3 ${emailError ? 'text-rose-400' : 'text-slate-400'}`} />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
              placeholder="jane.doe@university.edu"
              className={`w-full bg-white border ${emailError ? 'border-rose-300 ring-4 ring-rose-50' : 'border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50'} rounded-xl pl-11 pr-4 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none transition font-medium`}
            />
          </div>
          {emailError && (
            <p className="mt-2 text-xs font-semibold text-rose-500 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" /> {emailError}
            </p>
          )}
        </div>

        {/* Password Fields Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Password Field */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">
              Password
            </label>
            <div className="relative">
              <Lock className={`w-5 h-5 absolute left-3.5 top-3 ${passwordError ? 'text-rose-400' : 'text-slate-400'}`} />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => { setPassword(e.target.value); setPasswordError(''); }}
                placeholder="••••••••"
                className={`w-full bg-white border ${passwordError ? 'border-rose-300 ring-4 ring-rose-50' : 'border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50'} rounded-xl pl-11 pr-11 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none transition font-medium`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 transition"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {passwordError && (
              <p className="mt-2 text-xs font-semibold text-rose-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" /> {passwordError}
              </p>
            )}
          </div>

          {/* Confirm Password Field */}
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className={`w-5 h-5 absolute left-3.5 top-3 ${confirmPasswordError ? 'text-rose-400' : 'text-slate-400'}`} />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setConfirmPasswordError(''); }}
                placeholder="••••••••"
                className={`w-full bg-white border ${confirmPasswordError ? 'border-rose-300 ring-4 ring-rose-50' : 'border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50'} rounded-xl pl-11 pr-11 py-2.5 text-slate-900 placeholder-slate-400 focus:outline-none transition font-medium`}
              />
            </div>
            {confirmPasswordError && (
              <p className="mt-2 text-xs font-semibold text-rose-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" /> {confirmPasswordError}
              </p>
            )}
          </div>
        </div>

        {/* Account Type Selection */}
        <div className="pt-4 pb-2">
          <label className="block text-sm font-bold text-slate-700 mb-4">
            How will you use SkillBridge?
            <span className="block text-xs font-normal text-slate-500 mt-1">Choose the option that best describes your journey with SkillBridge.</span>
          </label>
          
          <div className="flex flex-col gap-3">
            {/* Student Option */}
            <button
              type="button"
              onClick={() => { setAccountType('STUDENT'); setAccountTypeError(''); }}
              className={`w-full text-left p-4 rounded-xl border-2 transition flex items-start gap-4 ${
                accountType === 'STUDENT'
                  ? 'border-indigo-600 bg-indigo-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50'
              }`}
            >
              <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center transition ${
                accountType === 'STUDENT' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
              }`}>
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className={`font-bold text-sm ${accountType === 'STUDENT' ? 'text-indigo-900' : 'text-slate-900'}`}>
                  I'm a Student
                </h3>
                <p className={`text-xs mt-1 ${accountType === 'STUDENT' ? 'text-indigo-700/80' : 'text-slate-500'}`}>
                  Build skills, discover opportunities and grow your career.
                </p>
              </div>
              {accountType === 'STUDENT' && (
                <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center mt-2.5 shrink-0">
                  <div className="w-2 h-2 bg-white rounded-full"></div>
                </div>
              )}
            </button>

            {/* Industry Option */}
            <button
              type="button"
              onClick={() => { setAccountType('INDUSTRY'); setAccountTypeError(''); }}
              className={`w-full text-left p-4 rounded-xl border-2 transition flex items-start gap-4 ${
                accountType === 'INDUSTRY'
                  ? 'border-emerald-600 bg-emerald-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'
              }`}
            >
              <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center transition ${
                accountType === 'INDUSTRY' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
              }`}>
                <Building2 className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className={`font-bold text-sm ${accountType === 'INDUSTRY' ? 'text-emerald-900' : 'text-slate-900'}`}>
                  I'm from Industry
                </h3>
                <p className={`text-xs mt-1 ${accountType === 'INDUSTRY' ? 'text-emerald-700/80' : 'text-slate-500'}`}>
                  Find skilled talent, create opportunities and build your team.
                </p>
              </div>
              {accountType === 'INDUSTRY' && (
                <div className="w-5 h-5 rounded-full bg-emerald-600 flex items-center justify-center mt-2.5 shrink-0">
                  <div className="w-2 h-2 bg-white rounded-full"></div>
                </div>
              )}
            </button>

            {/* Institution Option */}
            <button
              type="button"
              onClick={() => { setAccountType('INSTITUTION'); setAccountTypeError(''); }}
              className={`w-full text-left p-4 rounded-xl border-2 transition flex items-start gap-4 ${
                accountType === 'INSTITUTION'
                  ? 'border-amber-600 bg-amber-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-amber-300 hover:bg-slate-50'
              }`}
            >
              <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center transition ${
                accountType === 'INSTITUTION' ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-500'
              }`}>
                <School className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className={`font-bold text-sm ${accountType === 'INSTITUTION' ? 'text-amber-900' : 'text-slate-900'}`}>
                  I'm from an Institution
                </h3>
                <p className={`text-xs mt-1 ${accountType === 'INSTITUTION' ? 'text-amber-700/80' : 'text-slate-500'}`}>
                  Support students with skill insights, industry connections and placement analytics.
                </p>
              </div>
              {accountType === 'INSTITUTION' && (
                <div className="w-5 h-5 rounded-full bg-amber-600 flex items-center justify-center mt-2.5 shrink-0">
                  <div className="w-2 h-2 bg-white rounded-full"></div>
                </div>
              )}
            </button>
          </div>
          {accountTypeError && (
            <p className="mt-3 text-sm font-semibold text-rose-500 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" /> {accountTypeError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-70 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/25 mt-4"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Creating your account...</span>
            </>
          ) : (
            <>
              <UserPlus className="w-5 h-5" />
              <span>Create Account</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-8 flex items-center justify-center text-sm font-medium">
        <span className="text-slate-500 mr-2">Already have an account?</span>
        <button
          type="button"
          onClick={onNavigateLogin}
          className="text-indigo-600 hover:text-indigo-800 transition underline underline-offset-4 decoration-2 decoration-indigo-200 hover:decoration-indigo-600"
        >
          Sign In
        </button>
      </div>
    </div>
  );
};

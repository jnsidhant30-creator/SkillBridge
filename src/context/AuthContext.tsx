import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  IdTokenResult,
} from 'firebase/auth';
import { doc, getDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { app, auth, db, isFirebaseConfigured } from '../lib/firebase';
import { UserRole } from '../types/user';
import { AUTHORIZED_ADMIN_UID } from '../constants/auth';
import { formatAuthError } from '../utils/authErrors';

interface AuthContextType {
  currentUser: User | null;
  customRole: UserRole | null;
  isPlatformAdmin: boolean;
  loading: boolean;
  isConfigured: boolean;
  authError: string | null;
  signInWithEmail: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signUpWithEmail: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signInAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  refreshClaims: () => Promise<UserRole | null>;
  retryAuth: () => Promise<void>;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs = 8000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Database operation timed out.')), timeoutMs)
    ),
  ]);
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  customRole: null,
  isPlatformAdmin: false,
  loading: true,
  isConfigured: false,
  authError: null,
  signInWithEmail: async () => ({ success: false }),
  signUpWithEmail: async () => ({ success: false }),
  sendPasswordReset: async () => ({ success: false }),
  signInWithGoogle: async () => ({ success: false }),
  signInAsGuest: async () => {},
  logout: async () => {},
  refreshClaims: async () => null,
  retryAuth: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [customRole, setCustomRole] = useState<UserRole | null>(null);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const extractClaims = async (user: User | null): Promise<{ isPlatformAdmin: boolean }> => {
    // Only the single explicitly authorized UID can ever be inspected for platform admin claims
    if (!user || user.uid !== AUTHORIZED_ADMIN_UID) return { isPlatformAdmin: false };
    try {
      const tokenResult: IdTokenResult = await user.getIdTokenResult();
      const isAdmin = Boolean(
        tokenResult.claims.platformAdmin === true ||
        tokenResult.claims.admin === true ||
        tokenResult.claims.role === 'ADMIN'
      );
      return { isPlatformAdmin: isAdmin };
    } catch (e) {
      console.warn('[Firebase Auth] Error inspecting claims:', e);
      return { isPlatformAdmin: false };
    }
  };

  const resolveUserRoleAndProfile = async (
    user: User,
    retries = 2
  ): Promise<{ role: UserRole | null; isAdmin: boolean; error?: string }> => {
    const isAuthorizedUid = user.uid === AUTHORIZED_ADMIN_UID;
    let isPlatformAdminUser = false;
    if (isAuthorizedUid) {
      try {
        const claims = await withTimeout(extractClaims(user), 5000);
        isPlatformAdminUser = claims.isPlatformAdmin;
      } catch (e) {
        console.warn('[Firebase Auth] Error inspecting claims:', e);
      }
    }

    const isAdmin = isAuthorizedUid && isPlatformAdminUser;

    if (!db) {
      return { role: isAdmin ? 'ADMIN' : null, isAdmin };
    }

    let attempt = 0;
    while (attempt <= retries) {
      try {
        const userDocRef = doc(db, 'users', user.uid);
        const userDoc = await withTimeout(getDoc(userDocRef), 6000);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          let determinedRole: any = null;
          if (userData.status === 'SUSPENDED' || userData.approvalStatus === 'SUSPENDED') {
            determinedRole = 'SUSPENDED';
          } else if (userData.status === 'PENDING' || userData.approvalStatus === 'PENDING') {
            determinedRole = `PENDING_${userData.role}`;
          } else if (isAuthorizedUid) {
            // Authorized UID: requires successfully provisioned trusted claim
            if (isPlatformAdminUser) {
              determinedRole = 'ADMIN';
            } else {
              // Authorized UID without trusted claim: access remains denied
              console.warn('[Security Notice] Authorized UID authenticated without provisioned custom claim.');
              determinedRole = null;
            }
          } else if (userData.role === 'ADMIN') {
            // Disallow any other UID claiming ADMIN via Firestore document
            console.warn('[Security Denial] Denied forged ADMIN role on unauthorized UID:', user.uid);
            determinedRole = null;
          } else {
            determinedRole = userData.role;
          }

          const profileCollection =
            determinedRole === 'STUDENT' ? 'students' :
            determinedRole === 'INDUSTRY' ? 'industries' :
            determinedRole === 'INSTITUTION' ? 'institutions' : null;

          if (profileCollection) {
            try {
              const profileDoc = await withTimeout(getDoc(doc(db, profileCollection, user.uid)), 5000);
              if (!profileDoc.exists()) {
                console.warn('[Firebase Auth] Authoritative role exists but profile doc is missing.');
              }
            } catch (profileErr) {
              console.warn('[Firebase Auth] Notice reading profile doc:', profileErr);
            }
          }

          return { role: determinedRole, isAdmin: isAuthorizedUid && isPlatformAdminUser };
        } else {
          // If token claims already prove this user is the platform admin on authorized UID
          if (isAuthorizedUid && isPlatformAdminUser) {
            return { role: 'ADMIN', isAdmin: true };
          }

          // Account document does not exist yet. Check if this is a recent registration in flight (<20s)
          const userCreatedMs = new Date(user.metadata.creationTime || '').getTime();
          const isRecentUser = !isNaN(userCreatedMs) && (Date.now() - userCreatedMs < 20000);
          if (isRecentUser && attempt < retries) {
            attempt++;
            await new Promise((r) => setTimeout(r, 1200));
            continue;
          }
          console.warn('[Firebase Auth] No authoritative user document found.');
          return { role: 'ROLE_MISSING' as any, isAdmin };
        }
      } catch (err: any) {
        if (err?.code === 'permission-denied') {
          console.error('[Firebase Auth] Firestore lookup failed (Permission Denied). Check Security Rules.', err);
          return { role: 'ROLE_ERROR' as any, isAdmin, error: 'Permission denied while reading user profile.' };
        }

        // Network / timeout error: bounded retry
        if (attempt < retries) {
          attempt++;
          await new Promise((r) => setTimeout(r, 1000 * attempt));
          continue;
        }

        console.error('[Firebase Auth] Firestore user-profile lookup failed after retries:', err);
        return {
          role: null,
          isAdmin,
          error: err?.message?.includes('timed out')
            ? 'Database request timed out. Please check your network connection.'
            : 'Network error communicating with authentication database.',
        };
      }
    }
    return { role: 'ROLE_ERROR' as any, isAdmin };
  };

  useEffect(() => {
    let isMounted = true;

    if (!auth || !isFirebaseConfigured) {
      if (!isFirebaseConfigured) {
        console.warn('[Firebase Auth] Firebase client is not fully configured. Running in unconfigured mode.');
      }
      setLoading(false);
      return;
    }

    // Safety fallback: ensure loading never hangs past 10 seconds under any circumstance
    const safetyTimeout = setTimeout(() => {
      if (isMounted) {
        setLoading((prevLoading) => {
          if (prevLoading) {
            console.warn('[Firebase Auth] Authentication state initialization timed out after 10s.');
            setAuthError('Authentication verification timed out. Please check your network connection.');
            return false;
          }
          return prevLoading;
        });
      }
    }, 10000);

    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        clearTimeout(safetyTimeout);
        if (!isMounted) return;

        try {
          setCurrentUser(user);
          if (user) {
            const { role, isAdmin, error } = await resolveUserRoleAndProfile(user);
            if (!isMounted) return;
            setCustomRole(role);
            setIsPlatformAdmin(isAdmin);
            if (error) {
              setAuthError(error);
            } else {
              setAuthError(null);
            }
          } else {
            setCustomRole(null);
            setIsPlatformAdmin(false);
            setAuthError(null);
          }
        } catch (unhandledErr: any) {
          console.error('[Firebase Auth] Unexpected auth resolution error:', unhandledErr);
          if (isMounted) {
            setAuthError('An unexpected error occurred during session verification.');
          }
        } finally {
          if (isMounted) {
            setLoading(false);
          }
        }
      },
      (observerError) => {
        clearTimeout(safetyTimeout);
        console.error('[Firebase Auth] onAuthStateChanged observer error:', observerError);
        if (isMounted) {
          setAuthError(formatAuthError(observerError));
          setLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      clearTimeout(safetyTimeout);
      unsubscribe();
    };
  }, []);

  const refreshClaims = async (): Promise<UserRole | null> => {
    if (!auth || !auth.currentUser) return null;
    try {
      await auth.currentUser.getIdTokenResult(true).catch(() => null);
      const { role, isAdmin, error } = await resolveUserRoleAndProfile(auth.currentUser, 1);
      setCustomRole(role);
      setIsPlatformAdmin(isAdmin);
      if (error) setAuthError(error);
      return role;
    } catch (e) {
      console.warn('[Firebase Auth] Refresh claims notice:', e);
      return null;
    }
  };

  const retryAuth = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      if (!auth || !isFirebaseConfigured) {
        setLoading(false);
        return;
      }
      const user = auth.currentUser;
      setCurrentUser(user);
      if (user) {
        const { role, isAdmin, error } = await resolveUserRoleAndProfile(user, 1);
        setCustomRole(role);
        setIsPlatformAdmin(isAdmin);
        if (error) setAuthError(error);
      } else {
        setCustomRole(null);
        setIsPlatformAdmin(false);
      }
    } catch (e: any) {
      console.error('[Firebase Auth] Retry error:', e);
      setAuthError('Retry connection failed. Please check network connectivity.');
    } finally {
      setLoading(false);
    }
  };

  const signInWithEmail = async (email: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    if (!auth) return { success: false, error: 'Firebase Auth is not initialized.' };
    try {
      await signInWithEmailAndPassword(auth, email, pass);
      return { success: true };
    } catch (error: any) {
      console.warn('[Firebase Auth] Email login error:', error);
      return { success: false, error: formatAuthError(error) };
    }
  };

  const signUpWithEmail = async (email: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    if (!auth) return { success: false, error: 'Firebase Auth is not initialized.' };
    try {
      await createUserWithEmailAndPassword(auth, email, pass);
      return { success: true };
    } catch (error: any) {
      console.error('[Auth Registration Error]', {
        code: error?.code,
        message: error?.message,
        fullError: error
      });
      return { success: false, error: formatAuthError(error) };
    }
  };

  const sendPasswordReset = async (email: string): Promise<{ success: boolean; error?: string }> => {
    if (!auth) return { success: false, error: 'Firebase Auth is not initialized.' };
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (error: any) {
      console.warn('[Firebase Auth] Password reset error:', error);
      return { success: false, error: formatAuthError(error) };
    }
  };

  const signInWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    if (!auth || !db) return { success: false, error: 'Firebase is not initialized.' };
    const provider = new GoogleAuthProvider();
    try {
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;
      
      // Check if user and student documents already exist
      const userDocRef = doc(db as any, 'users', user.uid);
      const studentDocRef = doc(db as any, 'students', user.uid);
      
      const [userDoc, studentDoc] = await Promise.all([
        getDoc(userDocRef),
        getDoc(studentDocRef)
      ]);
      
      const existingRole = userDoc.exists() ? userDoc.data()?.role : null;
      const isStudentUser = !userDoc.exists() || existingRole === 'STUDENT';
      let needsBatchCommit = false;
      const batch = writeBatch(db as any);

      if (!userDoc.exists()) {
        needsBatchCommit = true;
        // 1. users/{uid}
        batch.set(userDocRef, {
          role: 'STUDENT',
          approvalStatus: 'APPROVED',
          createdAt: serverTimestamp(),
          email: user.email || ''
        });
      }
      
      if (isStudentUser && !studentDoc.exists()) {
        needsBatchCommit = true;
        // 2. students/{uid} profile
        batch.set(studentDocRef, {
          uid: user.uid,
          fullName: user.displayName || '',
          email: user.email || '',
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
          profilePhotoUrl: user.photoURL || '',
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
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      
      if (needsBatchCommit) {
        await batch.commit();
      }
      await refreshClaims();
      
      return { success: true };
    } catch (error: any) {
      console.warn('[Firebase Auth] Google Sign-In notice:', error);
      return { success: false, error: formatAuthError(error) };
    }
  };

  const signInAsGuest = async () => {
    if (!auth) return;
    try {
      await signInAnonymously(auth);
    } catch (error) {
      console.warn('[Firebase Auth] Anonymous sign-in notice:', error);
    }
  };

  const logout = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      setCurrentUser(null);
      setCustomRole(null);
      setIsPlatformAdmin(false);
    } catch (error) {
      console.warn('[Firebase Auth] Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        customRole,
        isPlatformAdmin,
        loading,
        isConfigured: isFirebaseConfigured,
        authError,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        signInWithGoogle,
        signInAsGuest,
        logout,
        refreshClaims,
        retryAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useFirebaseAuth = () => useContext(AuthContext);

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
import { doc, getDoc } from 'firebase/firestore';
import { app, auth, db, isFirebaseConfigured } from '../lib/firebase';
import { UserRole } from '../types/user';
import { formatAuthError } from '../utils/authErrors';

interface AuthContextType {
  currentUser: User | null;
  customRole: UserRole | null;
  isPlatformAdmin: boolean;
  loading: boolean;
  isConfigured: boolean;
  signInWithEmail: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signUpWithEmail: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  refreshClaims: () => Promise<UserRole | null>;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  customRole: null,
  isPlatformAdmin: false,
  loading: true,
  isConfigured: false,
  signInWithEmail: async () => ({ success: false }),
  signUpWithEmail: async () => ({ success: false }),
  sendPasswordReset: async () => ({ success: false }),
  signInWithGoogle: async () => {},
  signInAsGuest: async () => {},
  logout: async () => {},
  refreshClaims: async () => null,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [customRole, setCustomRole] = useState<UserRole | null>(null);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const extractClaims = async (user: User | null): Promise<{ isPlatformAdmin: boolean }> => {
    if (!user) return { isPlatformAdmin: false };
    try {
      const tokenResult: IdTokenResult = await user.getIdTokenResult();
      const isAdmin = Boolean(tokenResult.claims.platformAdmin || tokenResult.claims.admin);
      return { isPlatformAdmin: isAdmin };
    } catch (e) {
      console.warn('[Firebase Auth] Error inspecting claims:', e);
      return { isPlatformAdmin: false };
    }
  };

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        let { isPlatformAdmin: isAdmin } = await extractClaims(user);
        let role: any = null;
        
        if (db) {
          try {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            
            if (userDoc.exists()) {
              const userData = userDoc.data();
              if (userData.status === 'SUSPENDED' || userData.approvalStatus === 'SUSPENDED') {
                role = 'SUSPENDED';
              } else if (userData.status === 'PENDING' || userData.approvalStatus === 'PENDING') {
                role = `PENDING_${userData.role}`;
              } else {
                role = userData.role;
              }
              
              const profileCollection = role === 'STUDENT' ? 'students' : 
                                        role === 'INDUSTRY' ? 'industries' : 
                                        role === 'INSTITUTION' ? 'institutions' : null;
              if (profileCollection) {
                try {
                  const profileDoc = await getDoc(doc(db, profileCollection, user.uid));
                  if (!profileDoc.exists()) {
                    console.warn('[Firebase Auth] Authoritative role exists but profile is missing.');
                  }
                } catch (profileErr) {
                  console.error('[Firebase Auth] Error reading profile doc:', profileErr);
                }
              }
            } else {
              console.warn('[Firebase Auth] No authoritative user document found.');
              role = 'ROLE_MISSING';
            }
          } catch (e: any) {
            if (e.code === 'permission-denied') {
              console.error('[Firebase Auth] Firestore lookup failed (Permission Denied). Check Security Rules.', e);
              role = 'ROLE_ERROR';
            } else {
              console.error('[Firebase Auth] Firestore lookup failed:', e);
            }
          }
        }

        if (!role && !isAdmin) {
          console.warn('[Firebase Auth] Authenticated user is missing a trusted role and profile.');
        }

        setCustomRole(role);
        setIsPlatformAdmin(isAdmin);
      } else {
        setCustomRole(null);
        setIsPlatformAdmin(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refreshClaims = async (): Promise<UserRole | null> => {
    if (!auth || !auth.currentUser) return null;
    try {
      const tokenResult = await auth.currentUser.getIdTokenResult(true);
      const isAdmin = Boolean(tokenResult.claims.platformAdmin || tokenResult.claims.admin);
      let role: any = null;
      
      if (db) {
        try {
          const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
          
          if (userDoc.exists()) {
            const userData = userDoc.data();
            if (userData.status === 'SUSPENDED' || userData.approvalStatus === 'SUSPENDED') {
              role = 'SUSPENDED';
            } else if (userData.status === 'PENDING' || userData.approvalStatus === 'PENDING') {
              role = `PENDING_${userData.role}`;
            } else {
              role = userData.role;
            }
            
            const profileCollection = role === 'STUDENT' ? 'students' : 
                                      role === 'INDUSTRY' ? 'industries' : 
                                      role === 'INSTITUTION' ? 'institutions' : null;
            if (profileCollection) {
              try {
                const profileDoc = await getDoc(doc(db, profileCollection, auth.currentUser.uid));
                if (!profileDoc.exists()) {
                  console.warn('[Firebase Auth] Authoritative role exists but profile is missing.');
                }
              } catch (profileErr) {
                console.error('[Firebase Auth] Error reading profile doc:', profileErr);
              }
            }
          } else {
            console.warn('[Firebase Auth] No authoritative user document found.');
          }
        } catch (e) {
          console.warn('[Firebase Auth] Refresh claims lookup failed:', e);
        }
      }

      setCustomRole(role);
      setIsPlatformAdmin(isAdmin);
      return role;
    } catch (e) {
      console.warn('[Firebase Auth] Refresh claims notice:', e);
      return null;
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

  const signInWithGoogle = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.warn('[Firebase Auth] Google Sign-In notice:', error);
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
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        signInWithGoogle,
        signInAsGuest,
        logout,
        refreshClaims,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useFirebaseAuth = () => useContext(AuthContext);

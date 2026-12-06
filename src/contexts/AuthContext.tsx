import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '@/src/services/firebase/config';
import {
  ensureUserDocuments,
  getUserPreferences,
  getUserProfile,
  listTrackLikes,
} from '@/src/services/firebase/userService';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';
import type { UserPreferences, UserProfile } from '@/src/types/music';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  preferences: UserPreferences | null;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function mapFirebaseAuthError(error: unknown): string {
  if (!(error instanceof Error)) return 'Authentication request failed.';
  const msg = error.message;
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in your Firebase Console. Enable it under Firebase Console → Authentication → Sign-in method, or use Google Sign-In.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'No account found with that email address.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  return msg;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const setStorePreferences = usePreferencesStore((s) => s.setPreferences);
  const setLikedTrackIds = usePreferencesStore((s) => s.setLikedTrackIds);
  const resetPreferences = usePreferencesStore((s) => s.resetPreferences);

  const loadUserRecords = useCallback(
    async (user: FirebaseUser) => {
      if (!user.emailVerified) {
        setUserProfile(null);
        setPreferences(null);
        return;
      }

      const profile = (await ensureUserDocuments(user)) ?? (await getUserProfile(user.uid));
      const [prefs, likes] = await Promise.all([
        getUserPreferences(user.uid),
        listTrackLikes(user.uid, 50),
      ]);

      setAuthError(null);
      setUserProfile(profile);
      setPreferences(prefs);
      setStorePreferences(prefs);
      setLikedTrackIds(likes.map((item) => item.trackId));
    },
    [setLikedTrackIds, setStorePreferences],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await loadUserRecords(user);
        } catch (err) {
          console.error('Failed loading user records:', err);
          setAuthError('Signed in, but could not sync your account profile.');
        }
      } else {
        setUserProfile(null);
        setPreferences(null);
        resetPreferences();
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [loadUserRecords, resetPreferences]);

  const refreshUserData = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadUserRecords(auth.currentUser);
  }, [loadUserRecords]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const formatted = mapFirebaseAuthError(err);
      setAuthError(formatted);
      throw new Error(formatted);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const formatted = mapFirebaseAuthError(err);
      setAuthError(formatted);
      throw new Error(formatted);
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 80) });
        }
        await sendEmailVerification(cred.user);
      } catch (err) {
        const formatted = mapFirebaseAuthError(err);
        setAuthError(formatted);
        throw new Error(formatted);
      }
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const formatted = mapFirebaseAuthError(err);
      setAuthError(formatted);
      throw new Error(formatted);
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      const formatted = mapFirebaseAuthError(err);
      setAuthError(formatted);
      throw new Error(formatted);
    }
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      await loadUserRecords(updatedUser);
      return true;
    }
    return false;
  }, [loadUserRecords]);

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        preferences,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshVerificationStatus,
        logout,
        refreshUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}

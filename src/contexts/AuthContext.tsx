import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { clearUserLocalCache, db } from '../db/database';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  normalizeAuthError,
  resendVerificationEmail,
  sendPasswordResetEmail,
  signInWithEmail,
  signInWithGoogleOAuth,
  signOutAccount,
  signUpWithEmail,
  updateAccountEmail,
  updateAccountPassword,
  type SignupResult,
} from '../services/authService';
import {
  ensureCloudOnboarding,
  fetchUserProfile,
  upsertUserProfile,
} from '../services/supabaseDataService';
import { syncService } from '../services/syncService';
import type { UserProfile } from '../types/models';

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  isRecoveryMode: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (fullName: string, email: string, password: string) => Promise<SignupResult>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  updateEmail: (newEmail: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  updateProfile: (patch: { fullName: string; avatarUrl?: string }) => Promise<UserProfile>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadUserProfile = useCallback(async (authUser: User) => {
    try {
      await ensureCloudOnboarding({
        userId: authUser.id,
        email: authUser.email ?? '',
        fullName:
          (authUser.user_metadata?.full_name as string | undefined) ??
          (authUser.user_metadata?.name as string | undefined),
        avatarUrl: authUser.user_metadata?.avatar_url as string | undefined,
      });
      const fetched = await fetchUserProfile(authUser.id);
      setProfile(fetched);
    } catch (err) {
      // Do not crash app on transient offline profile fetch; construct safe fallback
      setProfile((prev) =>
        prev && prev.id === authUser.id
          ? prev
          : {
              id: authUser.id,
              fullName:
                (authUser.user_metadata?.full_name as string | undefined) ??
                authUser.email?.split('@')[0] ??
                'FoodLedger User',
              email: authUser.email ?? '',
              avatarUrl: authUser.user_metadata?.avatar_url as string | undefined,
              createdAt: authUser.created_at ?? new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
      );
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        setAuthError(normalizeAuthError(err));
      }
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    const initializeAuth = async () => {
      try {
        const { data, error } = await supabase!.auth.getSession();
        if (!active) return;

        if (error) {
          setAuthError(normalizeAuthError(error));
          setSession(null);
          setUser(null);
          setProfile(null);
          syncService.setActiveUserId(null);
        } else if (data.session?.user) {
          setSession(data.session);
          setUser(data.session.user);
          syncService.setActiveUserId(data.session.user.id);
          await loadUserProfile(data.session.user);
        } else {
          setSession(null);
          setUser(null);
          setProfile(null);
          syncService.setActiveUserId(null);
        }
      } catch (err) {
        if (active) {
          setAuthError(normalizeAuthError(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false);
      }

      setSession(nextSession);
      const nextUser = nextSession?.user ?? null;
      setUser(nextUser);

      if (nextUser) {
        syncService.setActiveUserId(nextUser.id);
        // Defer async profile hydration outside the synchronous callback
        window.setTimeout(() => {
          if (active) {
            void loadUserProfile(nextUser);
          }
        }, 0);
      } else {
        syncService.setActiveUserId(null);
        setProfile(null);
        void clearUserLocalCache(db);
      }

      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const login = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    const result = await signInWithEmail({ email, password });
    setSession(result.session);
    setUser(result.user);
    syncService.setActiveUserId(result.user.id);
  }, []);

  const signup = useCallback(async (fullName: string, email: string, password: string) => {
    setAuthError(null);
    return signUpWithEmail({ fullName, email, password });
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    await signInWithGoogleOAuth();
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    try {
      if (isSupabaseConfigured && supabase) {
        await signOutAccount();
      }
    } finally {
      syncService.setActiveUserId(null);
      setSession(null);
      setUser(null);
      setProfile(null);
      setIsRecoveryMode(false);
      await clearUserLocalCache(db);
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    setAuthError(null);
    await sendPasswordResetEmail(email);
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    setAuthError(null);
    await updateAccountPassword(newPassword);
    setIsRecoveryMode(false);
  }, []);

  const updateEmail = useCallback(async (newEmail: string) => {
    setAuthError(null);
    await updateAccountEmail(newEmail);
  }, []);

  const resendVerification = useCallback(async (email: string) => {
    setAuthError(null);
    await resendVerificationEmail(email);
  }, []);

  const updateProfile = useCallback(
    async (patch: { fullName: string; avatarUrl?: string }) => {
      if (!user) throw new Error('You must be signed in to update your profile.');
      const updated = await upsertUserProfile({
        id: user.id,
        fullName: patch.fullName,
        email: user.email ?? profile?.email ?? '',
        avatarUrl: patch.avatarUrl,
      });
      setProfile(updated);
      return updated;
    },
    [user, profile?.email]
  );

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await loadUserProfile(user);
  }, [user, loadUserProfile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      loading,
      isConfigured: isSupabaseConfigured,
      isRecoveryMode,
      authError,
      login,
      signup,
      loginWithGoogle,
      logout,
      sendPasswordReset,
      updatePassword,
      updateEmail,
      resendVerification,
      updateProfile,
      refreshProfile,
      clearAuthError,
    }),
    [
      user,
      session,
      profile,
      loading,
      isRecoveryMode,
      authError,
      login,
      signup,
      loginWithGoogle,
      logout,
      sendPasswordReset,
      updatePassword,
      updateEmail,
      resendVerification,
      updateProfile,
      refreshProfile,
      clearAuthError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

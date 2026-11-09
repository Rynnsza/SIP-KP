import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, buildSyntheticEmail } from '../../lib/supabase';
import type { Profile, UserRole } from '../../types/database';

// ─── Types ──────────────────────────────────────────────
interface AuthState {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  masuk: (nomorInduk: string, password: string) => Promise<{ error: string | null }>;
  keluar: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

// ─── Context ────────────────────────────────────────────
const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return ctx;
}

// ─── Provider ───────────────────────────────────────────
interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, setState] = useState<AuthState>({
    session: null,
    user: null,
    profile: null,
    role: null,
    loading: true,
  });

  /** Fetch profile from profiles table */
  const fetchProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) return null;
    return data as Profile;
  }, []);

  /** Initialize session on mount */
  useEffect(() => {
    const initSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const profile = await fetchProfile(session.user.id);
        const metaRole = (session.user.user_metadata?.role as UserRole) ?? null;
        setState({
          session,
          user: session.user,
          profile,
          role: profile?.role ?? metaRole,
          loading: false,
        });
      } else {
        setState((prev) => ({ ...prev, loading: false }));
      }
    };

    initSession();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event: string, session: Session | null) => {
        if (event === 'SIGNED_IN' && session?.user) {
          const profile = await fetchProfile(session.user.id);
          const metaRole = (session.user.user_metadata?.role as UserRole) ?? null;
          setState({
            session,
            user: session.user,
            profile,
            role: profile?.role ?? metaRole,
            loading: false,
          });
        } else if (event === 'SIGNED_OUT') {
          setState({
            session: null,
            user: null,
            profile: null,
            role: null,
            loading: false,
          });
        } else if (event === 'TOKEN_REFRESHED' && session) {
          setState((prev) => ({ ...prev, session }));
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  /** Login with nomor induk */
  const masuk = useCallback(async (nomorInduk: string, password: string) => {
    const email = buildSyntheticEmail(nomorInduk.trim());

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return { error: 'Nomor Induk atau kata sandi tidak sesuai' };
    }
    return { error: null };
  }, []);

  /** Logout */
  const keluar = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  /** Refresh profile data */
  const refreshProfile = useCallback(async () => {
    if (state.user) {
      const profile = await fetchProfile(state.user.id);
      setState((prev) => ({
        ...prev,
        profile,
        role: profile?.role ?? null,
      }));
    }
  }, [state.user, fetchProfile]);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        masuk,
        keluar,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

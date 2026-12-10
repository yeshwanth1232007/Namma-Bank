import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const prof = await authService.getCurrentSessionProfile();
      setProfile(prof);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let subscription;

    // Read the persisted session once when the provider mounts.
    void refreshSession();

    if (isSupabaseConfigured && supabase) {
      const authListener = supabase.auth.onAuthStateChange(() => {
        // Do not call Supabase auth APIs from inside this callback. Supabase
        // invokes auth listeners while holding its auth lock; deferring the
        // session/profile refresh avoids re-entering that lock.
        window.setTimeout(() => {
          if (active) void refreshSession();
        }, 0);
      });
      subscription = authListener.data.subscription;
    }

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [refreshSession]);

  const login = async ({ email, password, expectedRole }) => {
    const prof = await authService.signInWithRole({ email, password, expectedRole });
    setProfile(prof);
    return prof;
  };

  const signupCustomer = async (payload) => {
    const result = await authService.customerSignUp(payload);
    if (result.profile) {
      setProfile(result.profile);
    }
    return result;
  };

  const logout = async () => {
    await authService.signOut();
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        isAuthenticated: Boolean(profile),
        isSupabaseConfigured,
        login,
        signupCustomer,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

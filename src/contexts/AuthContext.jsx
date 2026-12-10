import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

function isEmailConfirmationRoute() {
  return typeof window !== 'undefined' && window.location.pathname === '/auth/confirmed';
}

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    // The confirmation route must never turn an email-verification session into
    // an application login. The confirmation page signs out that temporary session.
    if (isEmailConfirmationRoute()) {
      setProfile(null);
      setLoading(false);
      return;
    }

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
    refreshSession();

    if (isSupabaseConfigured && supabase) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') {
          setProfile(null);
          setLoading(false);
          return;
        }

        // Do not authenticate the app from an email-confirmation link.
        if (isEmailConfirmationRoute()) {
          setProfile(null);
          setLoading(false);
          return;
        }

        // Do not call Supabase APIs from inside its auth-state callback.
        // Deferring the profile refresh avoids auth-lock deadlocks.
        window.setTimeout(() => {
          refreshSession();
        }, 0);
      });
      return () => subscription.unsubscribe();
    }
    return undefined;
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

  const resendConfirmationEmail = async (email) => {
    return authService.resendCustomerConfirmation(email);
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
        resendConfirmationEmail,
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

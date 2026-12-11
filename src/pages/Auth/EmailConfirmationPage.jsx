import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, LoaderCircle } from 'lucide-react';
import { NovaLogo } from '../../components/NovaLogo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';

export function EmailConfirmationPage() {
  const [status, setStatus] = useState('checking');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setStatus('error');
      setMessage('Email confirmation is unavailable because Supabase is not configured.');
      return undefined;
    }

    let handled = false;
    let cancelled = false;
    let timeoutId;

    const finishConfirmation = () => {
      if (handled) return;
      handled = true;
      window.clearTimeout(timeoutId);

      // Sign out outside the auth callback so Supabase's internal lock is released.
      window.setTimeout(async () => {
        try {
          const { error } = await supabase.auth.signOut({ scope: 'local' });
          if (error) throw error;
          if (!cancelled) setStatus('confirmed');
        } catch (error) {
          if (!cancelled) {
            setStatus('error');
            setMessage(error?.message || 'The email was verified, but the temporary session could not be cleared. Please sign in manually.');
          }
        }
      }, 0);
    };

    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const authError =
      query.get('error_description') ||
      hash.get('error_description') ||
      query.get('error') ||
      hash.get('error');

    if (authError) {
      setStatus('error');
      setMessage(authError);
      return undefined;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && ['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED'].includes(event)) {
        finishConfirmation();
      }
    });

    // Also handle the case where Supabase exchanged the email token before this page mounted.
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        if (!cancelled) {
          setStatus('error');
          setMessage(error.message);
        }
      } else if (data?.session) {
        finishConfirmation();
      }
    }).catch((error) => {
      if (!cancelled) {
        setStatus('error');
        setMessage(error?.message || 'Unable to verify the confirmation link.');
      }
    });

    // Give Supabase time to complete the PKCE/email-token exchange before showing an error.
    timeoutId = window.setTimeout(() => {
      if (!handled && !cancelled) {
        setStatus('error');
        setMessage('The confirmation link could not be verified. It may have expired or already been used. Request a new confirmation email and try again.');
      }
    }, 8000);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#060D1A]">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <Link to="/" className="text-xs font-medium text-slate-600 hover:text-emerald-500 dark:text-slate-300">
          Back to Home
        </Link>
        <ThemeToggle compact />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="nova-card w-full max-w-md p-8 text-center shadow-xl">
          <div className="mb-6 flex justify-center">
            <NovaLogo showTagline size="lg" />
          </div>

          {status === 'checking' && (
            <>
              <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-emerald-500" />
              <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Verifying your email</h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Please wait while your email link is verified.</p>
            </>
          )}

          {status === 'confirmed' && (
            <>
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Email confirmed successfully</h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Your email address is verified. You are not signed in automatically. Please sign in using your email address and password.
              </p>
              <Link to="/customer/login" className="nova-btn-primary mt-6 inline-flex w-full justify-center">
                Continue to Sign In
              </Link>
            </>
          )}

          {status === 'error' && (
            <>
              <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
              <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Email confirmation failed</h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{message}</p>
              <Link to="/customer/login" className="nova-btn-primary mt-6 inline-flex w-full justify-center">
                Go to Sign In
              </Link>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Return to signup to request another confirmation email.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

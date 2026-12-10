import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, LoaderCircle, MailCheck } from 'lucide-react';
import { NovaLogo } from '../../components/NovaLogo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';

export function EmailConfirmationPage() {
  const [status, setStatus] = useState('checking');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;

    const finishEmailConfirmation = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setStatus('error');
        setMessage('Email confirmation is unavailable because Supabase is not configured.');
        return;
      }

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
        return;
      }

      try {
        // Supabase processes the verification token from the email link.
        // Once that succeeds, clear only this browser's temporary auth session.
        // The customer must then enter their email and password on the login page.
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (!data.session) {
          throw new Error('The confirmation link may have expired or already been used. Request a new confirmation email and try again.');
        }

        const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
        if (signOutError) throw signOutError;

        if (!cancelled) setStatus('confirmed');
      } catch (error) {
        if (!cancelled) {
          setStatus('error');
          setMessage(error?.message || 'We could not verify this email. Please request a new confirmation email.');
        }
      }
    };

    finishEmailConfirmation();
    return () => {
      cancelled = true;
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
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Please wait while Supabase completes the email verification.</p>
            </>
          )}

          {status === 'confirmed' && (
            <>
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Email confirmed successfully</h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Your email address is verified. For your security, you are not signed in automatically. Please sign in with your email and password.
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
                You may need to return to the signup page and request another confirmation email.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

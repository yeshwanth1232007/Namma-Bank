import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const demoMode = String(import.meta.env.VITE_ENABLE_DEMO_MODE || '').toLowerCase() === 'true';

const hasValidUrl =
  Boolean(supabaseUrl) &&
  supabaseUrl.startsWith('https://') &&
  !supabaseUrl.includes('your-project-ref');

const hasValidKey =
  Boolean(supabaseAnonKey) &&
  supabaseAnonKey.length > 20 &&
  !supabaseAnonKey.includes('your-supabase-anon');

// Demo mode deliberately bypasses Supabase Auth so academic demo accounts
// can be created and used without email confirmation or SMTP configuration.
// This is a local, simulated banking environment, not production banking.
export const isSupabaseConfigured = !demoMode && hasValidUrl && hasValidKey;

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

// NAMMA BANK academic demo mode.
// Keep Supabase Auth disabled in this build so signup never calls auth.signUp()
// and cannot trigger Supabase confirmation-email delivery. Accounts are simulated
// in this browser's localStorage by authService/demoStore.
export const isSupabaseConfigured = false;
export const supabase = null;

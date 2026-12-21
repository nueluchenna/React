import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isAuthConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isAuthConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

export async function getAuthAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || null;
  } catch {
    return null;
  }
}

function getAuthRedirectUrl(): string {
  // Preserve shared note link (?note=...) across OAuth redirect via sessionStorage fallback
  try {
    const params = new URLSearchParams(window.location.search);
    const noteId = params.get('note');
    if (noteId) {
      sessionStorage.setItem('klar_pending_note', noteId);
    }
  } catch {
    // ignore storage errors
  }
  return window.location.origin;
}

export async function signInWithGoogle(): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Sign-in is not configured yet.' };
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getAuthRedirectUrl()
    }
  });
  return { error: error?.message };
}

export async function signInWithMagicLink(email: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Sign-in is not configured yet.' };
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: getAuthRedirectUrl()
    }
  });
  return { error: error?.message };
}

export async function signOutUser(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export type AuthUser = User;

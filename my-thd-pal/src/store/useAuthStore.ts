import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Profile } from '@/types/database';

interface ProfileUpdatePayload {
  display_name: string;
  degree_program: string;
  default_camera_on: boolean;
  show_streak_badge?: boolean;
}

const STREAK_PREF_STORAGE_KEY = 'thd-show-streak-badge';

function readLocalStreakPref(): boolean {
  try {
    const raw = localStorage.getItem(STREAK_PREF_STORAGE_KEY);
    if (raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

function writeLocalStreakPref(value: boolean): void {
  try {
    localStorage.setItem(STREAK_PREF_STORAGE_KEY, String(value));
  } catch {
    // Ignore storage errors
  }
}

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  initialized: boolean;
  loadingProfile: boolean;
  initAuth: () => () => void;
  fetchProfile: (userId: string) => Promise<void>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  profile: null,
  initialized: false,
  loadingProfile: false,

  initAuth: () => {
    if (!isSupabaseConfigured) {
      set({ initialized: true, session: null, user: null, profile: null });
      return () => {};
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const session = data.session;
      set({ session, user: session?.user ?? null, initialized: true });
      if (session?.user) {
        void get().fetchProfile(session.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      set({ session, user: session?.user ?? null, initialized: true });
      if (session?.user) {
        void get().fetchProfile(session.user.id);
      } else {
        set({ profile: null });
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  },

  fetchProfile: async (userId: string) => {
    set({ loadingProfile: true });
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Failed to load profile:', error.message);
      set({ loadingProfile: false });
      return;
    }

    set({
      profile: data
        ? {
            ...data,
            show_streak_badge:
              typeof data.show_streak_badge === 'boolean'
                ? data.show_streak_badge
                : readLocalStreakPref(),
          }
        : null,
      loadingProfile: false,
    });
  },

  updateProfile: async (payload: ProfileUpdatePayload) => {
    const user = get().user;
    if (!user || !user.email) {
      return { error: 'Not signed in.' };
    }

    const desiredStreakPref =
      payload.show_streak_badge ?? get().profile?.show_streak_badge ?? readLocalStreakPref();
    writeLocalStreakPref(desiredStreakPref);

    const baseRow = {
      id: user.id,
      email: user.email.toLowerCase().trim(),
      display_name: payload.display_name.trim(),
      degree_program: payload.degree_program.trim(),
      default_camera_on: payload.default_camera_on,
    };

    let { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          ...baseRow,
          show_streak_badge: desiredStreakPref,
        },
        { onConflict: 'id' },
      )
      .select('*')
      .single();

    // Graceful fallback if 004_add_streak_badge_pref.sql hasn't been run yet
    if (error && error.message.toLowerCase().includes('show_streak_badge')) {
      const retry = await supabase
        .from('profiles')
        .upsert(baseRow, { onConflict: 'id' })
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      return { error: error.message };
    }

    set({
      profile: data
        ? {
            ...data,
            show_streak_badge:
              typeof data.show_streak_badge === 'boolean'
                ? data.show_streak_badge
                : desiredStreakPref,
          }
        : null,
    });
    return { error: null };
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, user: null, profile: null });
  },
}));

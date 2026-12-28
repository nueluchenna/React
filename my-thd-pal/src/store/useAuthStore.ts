import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Profile } from '@/types/database';

interface ProfileUpdatePayload {
  display_name: string;
  degree_program: string;
  default_camera_on: boolean;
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

    set({ profile: data, loadingProfile: false });
  },

  updateProfile: async (payload: ProfileUpdatePayload) => {
    const user = get().user;
    if (!user || !user.email) {
      return { error: 'Not signed in.' };
    }

    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          email: user.email.toLowerCase().trim(),
          display_name: payload.display_name.trim(),
          degree_program: payload.degree_program.trim(),
          default_camera_on: payload.default_camera_on,
        },
        { onConflict: 'id' },
      )
      .select('*')
      .single();

    if (error) {
      return { error: error.message };
    }

    set({ profile: data });
    return { error: null };
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, user: null, profile: null });
  },
}));

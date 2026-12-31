import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile, RoomSession } from '@/types/database';

export interface ActiveParticipantSession {
  session: RoomSession;
  profile: Pick<Profile, 'id' | 'display_name' | 'degree_program'> | null;
}

/**
 * Keeps the list of active room sessions (micro-goals, completion status, course tags)
 * synchronized via Supabase Realtime for all participants in a room.
 */
export function useRoomSessions(roomId: string | null) {
  const [sessionsByUserId, setSessionsByUserId] = useState<
    Record<string, ActiveParticipantSession>
  >({});

  const refreshSessions = useCallback(async () => {
    if (!roomId) return;

    const { data: sessions, error } = await supabase
      .from('room_sessions')
      .select('*')
      .eq('room_id', roomId)
      .is('left_at', null)
      .order('joined_at', { ascending: false });

    if (error || !sessions) return;

    const userIds = Array.from(new Set(sessions.map((s) => s.user_id)));
    let profilesById: Record<
      string,
      Pick<Profile, 'id' | 'display_name' | 'degree_program'>
    > = {};

    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, display_name, degree_program')
        .in('id', userIds);

      if (profiles) {
        profilesById = Object.fromEntries(profiles.map((p) => [p.id, p]));
      }
    }

    const nextMap: Record<string, ActiveParticipantSession> = {};
    for (const session of sessions) {
      // Keep the most recent active session per user
      if (!nextMap[session.user_id]) {
        nextMap[session.user_id] = {
          session,
          profile: profilesById[session.user_id] ?? null,
        };
      }
    }

    setSessionsByUserId(nextMap);
  }, [roomId]);

  useEffect(() => {
    setSessionsByUserId({});
    if (!roomId) return;

    void refreshSessions();

    const channel = supabase
      .channel(`room-sessions-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_sessions',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          void refreshSessions();
        },
      )
      .subscribe();

    // Periodic safety refresh every 30s so everyone stays synced even after brief Wi-Fi drops
    const syncInterval = window.setInterval(() => {
      void refreshSessions();
    }, 30_000);

    return () => {
      window.clearInterval(syncInterval);
      void supabase.removeChannel(channel);
    };
  }, [roomId, refreshSessions]);

  return { sessionsByUserId, refreshSessions };
}

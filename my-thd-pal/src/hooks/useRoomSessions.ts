import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile, RoomSession } from '@/types/database';
import { computeStudyStats, type UserStudyStats } from '@/lib/studyStats';

export interface ActiveParticipantSession {
  session: RoomSession;
  profile: Pick<Profile, 'id' | 'display_name' | 'degree_program' | 'show_streak_badge'> | null;
  stats?: UserStudyStats;
}

let sessionsChannelSeq = 0;

/**
 * Keeps the list of active room sessions (study goals, completion status, course tags,
 * and optional study streak stats) synchronized via Supabase Realtime.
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
      Pick<Profile, 'id' | 'display_name' | 'degree_program' | 'show_streak_badge'>
    > = {};
    const statsByUserId: Record<string, UserStudyStats> = {};

    if (userIds.length > 0) {
      let profileRes = await supabase
        .from('profiles')
        .select('id, display_name, degree_program, show_streak_badge')
        .in('id', userIds);

      // Graceful fallback if 004_add_streak_badge_pref.sql hasn't been run yet
      if (profileRes.error && profileRes.error.message.toLowerCase().includes('show_streak_badge')) {
        const fallbackRes = await supabase
          .from('profiles')
          .select('id, display_name, degree_program')
          .in('id', userIds);
        if (fallbackRes.data) {
          profilesById = Object.fromEntries(
            fallbackRes.data.map((p) => [p.id, { ...p, show_streak_badge: true }]),
          );
        }
      } else if (profileRes.data) {
        profilesById = Object.fromEntries(profileRes.data.map((p) => [p.id, p]));
      }

      // Compute rest-day-friendly streak & today's Pomodoros for active participants
      // (Focus Rooms only + bounded by last_seen_at heartbeat)
      const sinceIso = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
      const { data: historyRows } = await supabase
        .from('room_sessions')
        .select('user_id, joined_at, left_at, last_seen_at, rooms(mode)')
        .in('user_id', userIds)
        .gte('joined_at', sinceIso)
        .order('joined_at', { ascending: false })
        .limit(1000);

      if (historyRows) {
        const grouped = new Map<
          string,
          {
            joined_at: string;
            left_at: string | null;
            last_seen_at?: string | null;
            room_mode?: string | null;
          }[]
        >();
        for (const rawRow of historyRows as unknown as {
          user_id: string;
          joined_at: string;
          left_at: string | null;
          last_seen_at?: string | null;
          rooms?: { mode?: string } | { mode?: string }[] | null;
        }[]) {
          const list = grouped.get(rawRow.user_id) ?? [];
          const rm = Array.isArray(rawRow.rooms)
            ? (rawRow.rooms[0]?.mode ?? null)
            : (rawRow.rooms?.mode ?? null);
          list.push({
            joined_at: rawRow.joined_at,
            left_at: rawRow.left_at,
            last_seen_at: rawRow.last_seen_at ?? null,
            room_mode: rm,
          });
          grouped.set(rawRow.user_id, list);
        }
        const nowMs = Date.now();
        for (const uid of userIds) {
          statsByUserId[uid] = computeStudyStats(grouped.get(uid) ?? [], nowMs);
        }
      }
    }

    const nextMap: Record<string, ActiveParticipantSession> = {};
    for (const session of sessions) {
      // Keep the most recent active session per user
      if (!nextMap[session.user_id]) {
        nextMap[session.user_id] = {
          session,
          profile: profilesById[session.user_id] ?? null,
          stats: statsByUserId[session.user_id],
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
      .channel(`room-sessions-${roomId}-${++sessionsChannelSeq}`)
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

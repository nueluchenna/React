import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  computeStudyStats,
  type SessionTimeRange,
  type UserStudyStats,
} from '@/lib/studyStats';
import { useRoomStore } from '@/store/useRoomStore';

const EMPTY_STATS: UserStudyStats = {
  todayPomodoros: 0,
  todayFocusMinutes: 0,
  streakDays: 0,
  totalQualifiedDays: 0,
  studiedToday: false,
  restDayAvailable: true,
};

interface SessionRowWithRoom {
  id: string;
  joined_at: string;
  left_at: string | null;
  last_seen_at?: string | null;
  rooms?: { mode?: string } | { mode?: string }[] | null;
}

function extractRoomMode(
  roomsField: SessionRowWithRoom['rooms'],
): string | null {
  if (!roomsField) return null;
  if (Array.isArray(roomsField)) {
    return roomsField[0]?.mode ?? null;
  }
  return roomsField.mode ?? null;
}

/**
 * Fetches the signed-in student's own Pomodoro count today & rest-day-friendly streak
 * directly from Focus Room sessions (`Silent Library` & `Pomodoro`, excluding `Breakout`).
 * Also auto-closes any orphaned `left_at IS NULL` rows at their `last_seen_at` timestamp
 * whenever the student is on the Lobby with no active room running.
 */
export function useMyStudyStats(userId: string | null) {
  const [stats, setStats] = useState<UserStudyStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) {
      setStats(EMPTY_STATS);
      return;
    }

    setLoading(true);

    // If no room is currently active/backgrounded in this browser, close any orphaned
    // unclosed sessions from a previous tab close using their last_seen_at timestamp.
    if (!useRoomStore.getState().preJoinConfig) {
      const { data: openRows } = await supabase
        .from('room_sessions')
        .select('id, joined_at, last_seen_at')
        .eq('user_id', userId)
        .is('left_at', null);

      if (openRows && openRows.length > 0) {
        const nowMs = Date.now();
        await Promise.all(
          openRows.map(async (row) => {
            const lastSeenIso = row.last_seen_at ?? row.joined_at;
            const lastSeenMs = new Date(lastSeenIso).getTime();
            // Leave untouched only if another tab sent a heartbeat in the last 90 seconds
            if (Number.isFinite(lastSeenMs) && nowMs - lastSeenMs < 90_000) {
              return;
            }
            await supabase
              .from('room_sessions')
              .update({ left_at: lastSeenIso })
              .eq('id', row.id)
              .is('left_at', null);
          }),
        );
      }
    }

    const sinceIso = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('room_sessions')
      .select('id, joined_at, left_at, last_seen_at, rooms(mode)')
      .eq('user_id', userId)
      .gte('joined_at', sinceIso)
      .order('joined_at', { ascending: false })
      .limit(400);

    if (!error && data) {
      const normalized: SessionTimeRange[] = (data as unknown as SessionRowWithRoom[]).map(
        (row) => ({
          joined_at: row.joined_at,
          left_at: row.left_at,
          last_seen_at: row.last_seen_at ?? null,
          room_mode: extractRoomMode(row.rooms),
        }),
      );
      setStats(computeStudyStats(normalized));
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { stats, loading, refresh };
}

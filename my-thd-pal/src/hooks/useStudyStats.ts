import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { computeStudyStats, type UserStudyStats } from '@/lib/studyStats';

const EMPTY_STATS: UserStudyStats = {
  todayPomodoros: 0,
  todayFocusMinutes: 0,
  streakDays: 0,
  totalQualifiedDays: 0,
  studiedToday: false,
  restDayAvailable: true,
};

/**
 * Fetches the signed-in student's own Pomodoro count today & rest-day-friendly streak
 * directly from `room_sessions` (last 60 days).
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
    const sinceIso = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('room_sessions')
      .select('joined_at, left_at')
      .eq('user_id', userId)
      .gte('joined_at', sinceIso)
      .order('joined_at', { ascending: false })
      .limit(400);

    if (!error && data) {
      setStats(computeStudyStats(data));
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { stats, loading, refresh };
}

export interface SessionTimeRange {
  joined_at: string;
  left_at: string | null;
  last_seen_at?: string | null;
  room_mode?: string | null;
}

export interface UserStudyStats {
  todayPomodoros: number;
  todayFocusMinutes: number;
  streakDays: number;
  totalQualifiedDays: number;
  studiedToday: boolean;
  restDayAvailable: boolean;
}

const MIN_MINUTES_FOR_STUDY_DAY = 20;
const POMODORO_UNIT_MINUTES = 25;
const MAX_SINGLE_SESSION_MINUTES = 240;
const MAX_ACTIVE_UNCLOSED_AGE_MS = 6 * 60 * 60 * 1000;
const HEARTBEAT_STALE_GRACE_MS = 3 * 60 * 1000; // 3 min grace over 60s heartbeat

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, delta: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

export function formatFocusDuration(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  if (rounded < 60) return `${rounded}m`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Computes daily Pomodoro blocks and a rest-day-friendly study streak
 * (1 free rest day allowed per 7-day rolling window; never 2 missed days in a row).
 *
 * A calendar day qualifies for the streak once the student logs >= 20 minutes
 * of real study room time (preventing 10-second tab-farming).
 * Rest days preserve the streak without falsely inflating the count.
 */
export function computeStudyStats(
  sessions: readonly SessionTimeRange[],
  nowMs: number = Date.now(),
): UserStudyStats {
  const minutesByDay = new Map<string, number>();

  for (const s of sessions) {
    // Only Focus Rooms (Silent Library & Pomodoro) count toward Focus Minutes,
    // Pomodoro blocks, and Study Streaks — exclude open-mic Breakout Rooms.
    if (s.room_mode === 'discussion') continue;

    const startMs = new Date(s.joined_at).getTime();
    if (!Number.isFinite(startMs) || startMs > nowMs) continue;

    let endMs: number;
    if (s.left_at) {
      endMs = new Date(s.left_at).getTime();
      if (!Number.isFinite(endMs) || endMs <= startMs) continue;
    } else {
      const lastSeenMs = s.last_seen_at ? new Date(s.last_seen_at).getTime() : NaN;
      if (Number.isFinite(lastSeenMs) && lastSeenMs >= startMs) {
        // Active room tabs send a heartbeat every 60s. If > 3 min since last heartbeat,
        // the tab closed or disconnected without Leave — stop counting at last_seen_at.
        endMs = nowMs - lastSeenMs <= HEARTBEAT_STALE_GRACE_MS ? nowMs : lastSeenMs;
      } else {
        const ageMs = nowMs - startMs;
        if (ageMs > MAX_ACTIVE_UNCLOSED_AGE_MS) continue;
        endMs = nowMs;
      }
      if (endMs <= startMs) continue;
    }

    const durationMin = Math.min(
      MAX_SINGLE_SESSION_MINUTES,
      Math.max(0, (endMs - startMs) / 60_000),
    );
    if (durationMin < 0.5) continue;

    const dayKey = toLocalDateKey(new Date(startMs));
    minutesByDay.set(dayKey, (minutesByDay.get(dayKey) ?? 0) + durationMin);
  }

  const todayDate = new Date(nowMs);
  const todayKey = toLocalDateKey(todayDate);
  const todayFocusMinutes = Math.round(minutesByDay.get(todayKey) ?? 0);
  const todayPomodoros = Math.floor(todayFocusMinutes / POMODORO_UNIT_MINUTES);

  const qualifiedDays = new Set<string>();
  for (const [dayKey, mins] of minutesByDay.entries()) {
    if (mins >= MIN_MINUTES_FOR_STUDY_DAY) {
      qualifiedDays.add(dayKey);
    }
  }

  const studiedToday = qualifiedDays.has(todayKey);

  // Determine starting anchor for walking backward:
  // If student studied today, start from today (offset 0).
  // Otherwise, start from yesterday (offset 1) so today is still open to keep the streak alive.
  let offset = studiedToday ? 0 : 1;
  let streakDays = 0;
  let daysSinceLastRest = 7; // >= 6 means a rest day is allowed
  let consecutiveMisses = 0;

  // Walk backward up to 90 days
  while (offset <= 90) {
    const checkDate = addDays(todayDate, -offset);
    const key = toLocalDateKey(checkDate);

    if (qualifiedDays.has(key)) {
      streakDays += 1;
      consecutiveMisses = 0;
      daysSinceLastRest += 1;
    } else {
      // Allow 1 free rest day per 7-day stretch (never 2 missed days in a row)
      if (consecutiveMisses === 0 && daysSinceLastRest >= 6) {
        // Only spend a rest day if there is actually a qualified study day right before it
        const prevKey = toLocalDateKey(addDays(todayDate, -(offset + 1)));
        if (qualifiedDays.has(prevKey)) {
          consecutiveMisses = 1;
          daysSinceLastRest = 0;
        } else {
          break;
        }
      } else {
        break;
      }
    }

    offset += 1;
  }

  // Check if a rest day was already used in the last 6 completed days
  let missedInLast6 = 0;
  for (let d = 1; d <= 6; d++) {
    if (!qualifiedDays.has(toLocalDateKey(addDays(todayDate, -d)))) {
      missedInLast6 += 1;
    }
  }
  const restDayAvailable = missedInLast6 === 0;

  return {
    todayPomodoros,
    todayFocusMinutes,
    streakDays,
    totalQualifiedDays: qualifiedDays.size,
    studiedToday,
    restDayAvailable,
  };
}

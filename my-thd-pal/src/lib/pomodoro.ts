export type PomodoroPhase = 'focus' | 'break';

export interface PomodoroState {
  phase: PomodoroPhase;
  remainingSeconds: number;
  totalPhaseSeconds: number;
  formattedTime: string;
  progress: number;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Computes the synchronized Pomodoro phase and remaining time from a shared
 * server anchor timestamp (`rooms.cycle_anchor_at`) so all clients stay in sync.
 */
export function calculatePomodoroState(
  cycleAnchorIso: string,
  focusMinutes: number,
  breakMinutes: number,
  nowMs: number = Date.now(),
): PomodoroState {
  const focusSeconds = Math.max(1, focusMinutes) * 60;
  const breakSeconds = Math.max(0, breakMinutes) * 60;
  const cycleSeconds = focusSeconds + breakSeconds;

  const anchorMs = new Date(cycleAnchorIso).getTime();
  const safeAnchorMs = Number.isFinite(anchorMs) ? anchorMs : nowMs;

  const elapsedTotalSeconds = Math.floor((nowMs - safeAnchorMs) / 1000);
  // Positive modulo even if client clock is slightly behind anchor
  const elapsedInCycle = ((elapsedTotalSeconds % cycleSeconds) + cycleSeconds) % cycleSeconds;

  if (breakSeconds === 0 || elapsedInCycle < focusSeconds) {
    const remainingSeconds = focusSeconds - elapsedInCycle;
    return {
      phase: 'focus',
      remainingSeconds,
      totalPhaseSeconds: focusSeconds,
      formattedTime: formatCountdown(remainingSeconds),
      progress: elapsedInCycle / focusSeconds,
    };
  }

  const elapsedInBreak = elapsedInCycle - focusSeconds;
  const remainingSeconds = breakSeconds - elapsedInBreak;
  return {
    phase: 'break',
    remainingSeconds,
    totalPhaseSeconds: breakSeconds,
    formattedTime: formatCountdown(remainingSeconds),
    progress: elapsedInBreak / breakSeconds,
  };
}

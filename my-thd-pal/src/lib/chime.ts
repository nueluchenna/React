/**
 * Plays a gentle, non-jarring two-note chime using Web Audio API.
 * Used for Pomodoro focus <-> break transitions when unmuted.
 */
export function playGentleChime(variant: 'break' | 'focus'): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Ascending soft fifth for break, gentle descending third for back-to-focus
    const notes = variant === 'break' ? [523.25, 659.25] : [659.25, 523.25];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);

      const start = now + idx * 0.22;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.8);
    });

    window.setTimeout(() => {
      void ctx.close();
    }, 1500);
  } catch {
    // Ignore autoplay-policy errors silently if user hasn't interacted yet
  }
}

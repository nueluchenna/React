function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    return new AudioCtx();
  } catch {
    return null;
  }
}

/**
 * Plays a gentle, non-jarring two-note bell chime using Web Audio API.
 * Used for Pomodoro focus <-> break transitions when unmuted.
 */
export function playGentleChime(variant: 'break' | 'focus'): void {
  const ctx = createAudioContext();
  if (!ctx) return;

  try {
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

/**
 * Plays a warm, short wooden-pluck sound when a study buddy joins or leaves the room.
 * Completely distinct in timbre and rhythm from the sustained Pomodoro bell chime:
 * - 'join': crisp two-tap marimba pop (A4 -> D5, 90ms apart)
 * - 'leave': whisper-soft low single tap (F4 -> D4)
 */
export function playParticipantSound(variant: 'join' | 'leave'): void {
  const ctx = createAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(variant === 'join' ? 1450 : 950, now);
    filter.connect(ctx.destination);

    if (variant === 'join') {
      const notes = [440, 587.33]; // A4 -> D5 crisp rising fourth
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.095;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.075, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);

        osc.connect(gain);
        gain.connect(filter);

        osc.start(start);
        osc.stop(start + 0.22);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(349.23, now);
      osc.frequency.exponentialRampToValueAtTime(293.66, now + 0.14);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.04, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      osc.connect(gain);
      gain.connect(filter);

      osc.start(now);
      osc.stop(now + 0.2);
    }

    window.setTimeout(() => {
      void ctx.close();
    }, 700);
  } catch {
    // Ignore autoplay-policy errors silently
  }
}

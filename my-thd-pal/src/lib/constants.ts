export const THD_EMAIL_DOMAIN = '@stud.th-deg.de';

export function isThdEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized.endsWith(THD_EMAIL_DOMAIN)) return false;
  const localPart = normalized.slice(0, -THD_EMAIL_DOMAIN.length);
  return localPart.length > 0 && !/\s/.test(normalized) && !localPart.includes('@');
}

export const DEGREE_PROGRAMS = [
  { code: 'AI', label: 'Angewandte Informatik (AI)' },
  { code: 'EAI', label: 'Elektrotechnik & Automation (EAI)' },
  { code: 'BWL', label: 'Betriebswirtschaft (BWL)' },
  { code: 'MB', label: 'Maschinenbau (MB)' },
  { code: 'WI', label: 'Wirtschaftsinformatik (WI)' },
  { code: 'CYB', label: 'Cyber Security (CYB)' },
  { code: 'KI', label: 'Künstliche Intelligenz (KI)' },
  { code: 'ET', label: 'Elektrotechnik (ET)' },
  { code: 'MT', label: 'Mechatronik (MT)' },
  { code: 'OTHER', label: 'Other THD Program' },
] as const;

export const FIXED_ROOM_SLUGS = {
  SILENT_LIBRARY: 'silent-library',
  POMODORO_25: 'pomodoro-25-5',
  POMODORO: 'pomodoro-50-10',
} as const;

/**
 * Bandwidth optimization caps (campus Wi-Fi & egress-friendly).
 * Webcam: 360p @ 15fps, max 300 kbps.
 * Screen share: 1080p @ 10fps for crisp static slides/code.
 */
export const LIVEKIT_VIDEO_CONSTRAINTS = {
  webcam: {
    width: 640,
    height: 360,
    frameRate: 15,
    maxBitrate: 300_000,
  },
  screenShare: {
    width: 1920,
    height: 1080,
    frameRate: 10,
    maxBitrate: 1_500_000,
  },
} as const;

export const PRIVACY_NOTICE =
  'Live streams only — video and audio are never recorded or stored.';

export const ADMIN_EMAILS = ['uchenna.thankgod-ojali@stud.th-deg.de'] as const;

export function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(
    email.trim().toLowerCase() as (typeof ADMIN_EMAILS)[number],
  );
}

/**
 * Free-tier usage limits for the KPI dashboard.
 */
export const FREE_TIER_LIMITS = {
  livekitMonthlyParticipantMinutes: 5_000,
  livekitMonthlyEgressGb: 50,
  livekitConcurrentParticipants: 100,
  supabaseMonthlyActiveUsers: 50_000,
  supabaseRealtimeConnections: 200,
  brevoDailyEmails: 300,
} as const;

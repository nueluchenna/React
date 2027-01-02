import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type AnalyticsEventName =
  | 'landing_view'
  | 'invite_preview_view'
  | 'login_view'
  | 'otp_requested'
  | 'otp_verified'
  | 'onboarding_completed'
  | 'room_joined'
  | 'breakout_switched'
  | 'invite_clicked'
  | 'goal_completed'
  | 'pip_opened'
  | 'screen_share_started'
  | 'camera_enabled'
  | 'blur_enabled'
  | 'chat_message_sent'
  | 'pomodoro_reset_voted';

export type AnalyticsSource =
  | 'direct'
  | 'invite'
  | 'linkedin'
  | 'instagram'
  | 'whatsapp'
  | 'google'
  | 'other';

export type AnalyticsDeviceType = 'desktop' | 'mobile' | 'tablet';

let sessionSourceCache: AnalyticsSource | null = null;
const seenDedupeKeys = new Set<string>();

function parseSourceToken(raw: string | null): AnalyticsSource | null {
  if (!raw) return null;
  const val = raw.trim().toLowerCase();
  if (!val) return null;
  if (val === 'invite' || val === 'share' || val === 'buddy') return 'invite';
  if (val.includes('linkedin') || val === 'li') return 'linkedin';
  if (val.includes('insta') || val === 'ig' || val === 'reel' || val === 'story') {
    return 'instagram';
  }
  if (
    val.includes('whatsapp') ||
    val === 'wa' ||
    val.includes('telegram') ||
    val === 'tg'
  ) {
    return 'whatsapp';
  }
  if (val.includes('google')) return 'google';
  if (val === 'direct') return 'direct';
  return 'other';
}

/**
 * Captures the visitor's initial acquisition source in memory for the current tab
 * without storing any cookies or localStorage tracking identifiers (§ 25 TDDDG safe).
 */
export function getSessionTrafficSource(): AnalyticsSource {
  if (sessionSourceCache) return sessionSourceCache;
  if (typeof window === 'undefined') return 'direct';

  try {
    const params = new URLSearchParams(window.location.search);
    const fromParam =
      parseSourceToken(params.get('ref')) ??
      parseSourceToken(params.get('utm_source')) ??
      parseSourceToken(params.get('source'));

    if (fromParam) {
      sessionSourceCache = fromParam;
      return fromParam;
    }

    const ref = document.referrer?.trim().toLowerCase() ?? '';
    if (!ref) {
      sessionSourceCache = 'direct';
      return 'direct';
    }

    const refUrl = new URL(ref);
    const host = refUrl.hostname.toLowerCase();
    if (host === window.location.hostname.toLowerCase()) {
      sessionSourceCache = 'direct';
      return 'direct';
    }
    if (host.includes('linkedin.com') || host.includes('lnkd.in')) {
      sessionSourceCache = 'linkedin';
    } else if (host.includes('instagram.com')) {
      sessionSourceCache = 'instagram';
    } else if (
      host.includes('whatsapp.com') ||
      host.includes('wa.me') ||
      host.includes('t.me') ||
      host.includes('telegram.org')
    ) {
      sessionSourceCache = 'whatsapp';
    } else if (host.includes('google.')) {
      sessionSourceCache = 'google';
    } else {
      sessionSourceCache = 'other';
    }
    return sessionSourceCache;
  } catch {
    sessionSourceCache = 'direct';
    return 'direct';
  }
}

export function getDeviceType(): AnalyticsDeviceType {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    return 'tablet';
  }
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

interface TrackEventOptions {
  userId?: string | null;
  roomSlug?: string | null;
  meta?: Record<string, string | number | boolean | null>;
  dedupeKey?: string;
}

const PUBLIC_ANON_EVENTS = new Set<AnalyticsEventName>([
  'landing_view',
  'invite_preview_view',
  'login_view',
  'otp_requested',
]);

/**
 * Non-blocking, cookieless, 100% anonymous first-party event counter (DSGVO / § 25 TDDDG safe).
 * Never sends or stores `user_id`, IP addresses, or device cookies.
 */
export function trackEvent(
  eventName: AnalyticsEventName,
  options: TrackEventOptions = {},
): void {
  if (!isSupabaseConfigured || typeof window === 'undefined') return;

  if (options.dedupeKey) {
    if (seenDedupeKeys.has(options.dedupeKey)) return;
    seenDedupeKeys.add(options.dedupeKey);
  }

  // Only send authenticated in-app events when a signed-in user session is active,
  // while stripping userId completely so the stored row is 100% anonymous (user_id = null).
  const isSignedIn = Boolean(options.userId);
  if (!isSignedIn && !PUBLIC_ANON_EVENTS.has(eventName)) {
    return;
  }

  const payload = {
    event_name: eventName,
    user_id: null,
    room_slug: options.roomSlug ?? null,
    source: getSessionTrafficSource(),
    device_type: getDeviceType(),
    meta: options.meta ?? {},
  };

  void supabase
    .from('analytics_events')
    .insert(payload)
    .then(
      () => {},
      () => {},
    );
}

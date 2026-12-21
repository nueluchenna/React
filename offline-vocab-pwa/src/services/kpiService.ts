import { getAuthAccessToken } from './authService';

export type KpiEventName =
  | 'card_saved'
  | 'card_reviewed'
  | 'room_hosted'
  | 'room_joined'
  | 'silence_pause'
  | 'local_session';

/**
 * Fire-and-forget product KPI event tracker.
 * Never throws or blocks UI; silently skipped when offline.
 */
export function trackKpiEvent(event: KpiEventName): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  void (async () => {
    try {
      const token = await getAuthAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      await fetch('/api/kpi-event', {
        method: 'POST',
        headers,
        body: JSON.stringify({ event })
      });
    } catch {
      // Ignore analytics errors
    }
  })();
}

export interface AdminKpiSnapshot {
  adminEmail: string;
  redisConfigured: boolean;
  today: {
    date: string;
    cloudSeconds: number;
    cloudMinutes: number;
    estimatedCostUsd: number;
    dailyCapSeconds: number;
    dailyCapUsd: number;
    capUsedPct: number;
    dauUsers: number;
    dauGuests: number;
    dauTotal: number;
    sessionsStarted: number;
    localSessions: number;
    cardsSaved: number;
    cardsReviewed: number;
    roomsHosted: number;
    roomsJoined: number;
    silencePauses: number;
    limitHits: number;
  };
  last7Days: Array<{
    date: string;
    cloudSeconds: number;
    cloudMinutes: number;
    costUsd: number;
    dauTotal: number;
    sessions: number;
    cardsSaved: number;
  }>;
  topUsersToday: Array<{
    email: string;
    seconds: number;
    minutes: number;
    estCostUsd: number;
  }>;
}

export async function checkIsAdmin(): Promise<boolean> {
  try {
    const token = await getAuthAccessToken();
    if (!token) return false;
    const res = await fetch('/api/admin-kpi?check=1', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return false;
    const body = await res.json().catch(() => ({}));
    return Boolean(body?.isAdmin);
  } catch {
    return false;
  }
}

export async function fetchAdminKpi(): Promise<{
  data?: AdminKpiSnapshot;
  error?: string;
  status: number;
}> {
  const token = await getAuthAccessToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch('/api/admin-kpi', { method: 'GET', headers });
  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    return {
      status: res.status,
      error: body?.error || `Request failed (HTTP ${res.status})`
    };
  }

  return { status: 200, data: body as AdminKpiSnapshot };
}

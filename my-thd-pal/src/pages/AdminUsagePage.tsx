import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Filter,
  Flag,
  Gauge,
  Globe,
  Layers,
  Mail,
  MessageSquare,
  MonitorUp,
  PictureInPicture2,
  RefreshCw,
  Share2,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Video,
  Wifi,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { FREE_TIER_LIMITS, isAdminEmail } from '@/lib/constants';
import { formatFocusDuration } from '@/lib/studyStats';
import { useLobbyPresence } from '@/hooks/useRoomPresence';
import { useAuthStore } from '@/store/useAuthStore';
import type { AnalyticsEventRow, Profile, Report, Room, RoomSession } from '@/types/database';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

type TimeWindow = 'today' | '7d' | '30d' | 'all';
type ChartMetric = 'minutes' | 'students' | 'opens';
type StudentSort = 'active' | 'invites' | 'newest';

const TIME_WINDOW_OPTIONS: { id: TimeWindow; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: 'all', label: 'All Time' },
];

const MAX_SINGLE_SESSION_MINUTES = 360; // Cap unclosed/stale sessions at 6h

const SOURCE_LABELS: Record<string, string> = {
  invite: 'Student Invite Links',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp / Telegram',
  direct: 'Direct / Typed URL',
  google: 'Google Search',
  other: 'Other Referrers',
};

const FEATURE_CATALOG: {
  event: string;
  label: string;
  hint: string;
  icon: typeof Activity;
}[] = [
  {
    event: 'invite_clicked',
    label: 'Invite / Share Link Copied',
    hint: 'Students inviting classmates from a room',
    icon: Share2,
  },
  {
    event: 'goal_completed',
    label: 'Study Goal Checked Off',
    hint: 'Session tasks marked complete',
    icon: CheckCircle2,
  },
  {
    event: 'pip_opened',
    label: 'Picture-in-Picture Pop-Out',
    hint: 'Floating mini-window over notes/PDFs',
    icon: PictureInPicture2,
  },
  {
    event: 'camera_enabled',
    label: 'Camera Turned On',
    hint: 'Live video enabled on join or dock',
    icon: Video,
  },
  {
    event: 'blur_enabled',
    label: 'Studio Background Blur',
    hint: 'WebRTC live background blur used',
    icon: Sparkles,
  },
  {
    event: 'screen_share_started',
    label: 'Screen Share (1080p)',
    hint: 'Slides, code, or tablet shared',
    icon: MonitorUp,
  },
  {
    event: 'breakout_switched',
    label: 'Breakout Room Hop',
    hint: '1-click switch between Focus & Breakout',
    icon: Layers,
  },
  {
    event: 'chat_message_sent',
    label: 'Break / Breakout Chat Messages',
    hint: 'Count only — message text is never saved',
    icon: MessageSquare,
  },
  {
    event: 'pomodoro_reset_voted',
    label: 'Pomodoro Reset Votes',
    hint: 'Majority-vote timer resets triggered',
    icon: Clock,
  },
];

function getWindowStartMs(windowId: TimeWindow): number {
  const now = new Date();
  if (windowId === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  if (windowId === '7d') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    return start.getTime();
  }
  if (windowId === '30d') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 29);
    return start.getTime();
  }
  return 0;
}

function formatRelativeTime(iso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatLocalDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface KpiBarCardProps {
  label: string;
  usedLabel: string;
  limitLabel: string;
  percent: number;
  subtext: string;
  icon: typeof Activity;
}

function getHealthBadge(percent: number) {
  if (percent >= 85) {
    return {
      label: 'Near Limit',
      badgeClass: 'bg-[#FEE2E2] text-[#BE123C]',
      barClass: 'bg-[#BE123C]',
    };
  }
  if (percent >= 60) {
    return {
      label: 'Watch',
      badgeClass: 'bg-[#FEF3C7] text-[#B45309]',
      barClass: 'bg-[#D97706]',
    };
  }
  return {
    label: 'Healthy',
    badgeClass: 'bg-[#F0FDFA] text-[#0F766E]',
    barClass: 'bg-[#2563EB]',
  };
}

function KpiBarCard({
  label,
  usedLabel,
  limitLabel,
  percent,
  subtext,
  icon: Icon,
}: KpiBarCardProps) {
  const clampedPercent = Math.min(100, Math.max(0, percent));
  const health = getHealthBadge(percent);

  return (
    <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
          <Icon className="w-4 h-4 text-[#2563EB]" />
          {label}
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${health.badgeClass}`}
        >
          {health.label}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <p className="text-2xl sm:text-3xl font-display font-extrabold text-[#0B1221] tabular-nums">
          {usedLabel}
        </p>
        <p className="text-xs font-semibold text-[#526077] tabular-nums">
          of {limitLabel} ({percent.toFixed(1)}%)
        </p>
      </div>

      <div className="h-2.5 w-full rounded-full bg-white overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${health.barClass}`}
          style={{ width: `${Math.max(clampedPercent, percent > 0 ? 2 : 0)}%` }}
        />
      </div>

      <p className="text-xs text-[#526077] leading-relaxed">{subtext}</p>
    </div>
  );
}

export function AdminUsagePage() {
  const { user } = useAuthStore();
  const isAdmin = isAdminEmail(user?.email);
  const { statsByRoomId, totalOnline } = useLobbyPresence();

  const [timeWindow, setTimeWindow] = useState<TimeWindow>('7d');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('minutes');
  const [studentSort, setStudentSort] = useState<StudentSort>('active');
  const [copiedCampaign, setCopiedCampaign] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<
    Pick<Profile, 'id' | 'display_name' | 'degree_program' | 'created_at'>[]
  >([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [allSessions, setAllSessions] = useState<RoomSession[]>([]);
  const [events, setEvents] = useState<AnalyticsEventRow[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(() => new Date());

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [profilesRes, roomsRes, sessionsRes, eventsRes, reportsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, degree_program, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('rooms').select('*'),
      supabase
        .from('room_sessions')
        .select('*')
        .order('joined_at', { ascending: false })
        .limit(5000),
      supabase
        .from('analytics_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5000),
      supabase
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    if (profilesRes.error) {
      setError(profilesRes.error.message);
      setLoading(false);
      return;
    }
    if (sessionsRes.error) {
      setError(sessionsRes.error.message);
      setLoading(false);
      return;
    }

    setProfiles(profilesRes.data ?? []);
    setRooms(roomsRes.data ?? []);
    setAllSessions(sessionsRes.data ?? []);
    // Gracefully tolerate missing analytics_events / reports if migration hasn't propagated
    setEvents(eventsRes.error ? [] : (eventsRes.data ?? []));
    setReports(reportsRes.error ? [] : (reportsRes.data ?? []));
    setLastRefreshed(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void loadMetrics();
  }, [isAdmin, loadMetrics]);

  const handleCopyCampaignUrl = async (refTag: string) => {
    const url = `${window.location.origin}/?ref=${refTag}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCampaign(refTag);
      window.setTimeout(() => setCopiedCampaign(null), 2200);
    } catch {
      // Ignore clipboard errors
    }
  };

  const dashboard = useMemo(() => {
    const nowMs = Date.now();
    const windowStartMs = getWindowStartMs(timeWindow);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    const startOfMonthMs = new Date(
      Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1, 0, 0, 0),
    ).getTime();

    const profilesById = new Map(profiles.map((p) => [p.id, p]));
    const roomsById = new Map(rooms.map((r) => [r.id, r]));
    const roomsBySlug = new Map(rooms.map((r) => [r.slug, r]));

    const verifiedProfiles = profiles.filter((p) => Boolean(p.display_name?.trim()));
    const pendingProfiles = profiles.filter((p) => !p.display_name?.trim());

    // Filter sessions & events for the active time window
    const windowSessions = allSessions.filter(
      (s) => new Date(s.joined_at).getTime() >= windowStartMs,
    );
    const windowEvents = events.filter(
      (ev) => new Date(ev.created_at).getTime() >= windowStartMs,
    );

    const getBoundedMinutes = (s: RoomSession) => {
      const joinedMs = new Date(s.joined_at).getTime();
      const leftMs = s.left_at ? new Date(s.left_at).getTime() : nowMs;
      const raw = Math.max(0, (leftMs - joinedMs) / 60_000);
      return s.left_at ? raw : Math.min(raw, MAX_SINGLE_SESSION_MINUTES);
    };

    // --- Windowed Study & Goal Metrics ---
    let windowMinutes = 0;
    let goalsSetCount = 0;
    let goalsCompletedCount = 0;
    const windowUsers = new Set<string>();
    const sessionsPerUserInWindow = new Map<string, number>();

    for (const s of windowSessions) {
      const mins = getBoundedMinutes(s);
      windowMinutes += mins;
      windowUsers.add(s.user_id);
      sessionsPerUserInWindow.set(
        s.user_id,
        (sessionsPerUserInWindow.get(s.user_id) ?? 0) + 1,
      );
      if (s.current_goal?.trim()) {
        goalsSetCount += 1;
        if (s.goal_completed) goalsCompletedCount += 1;
      } else if (s.goal_completed) {
        goalsSetCount += 1;
        goalsCompletedCount += 1;
      }
    }

    // All-time repeat student rate (students who returned for 2+ sessions)
    const allTimeSessionsPerUser = new Map<string, number>();
    for (const s of allSessions) {
      allTimeSessionsPerUser.set(
        s.user_id,
        (allTimeSessionsPerUser.get(s.user_id) ?? 0) + 1,
      );
    }
    const totalStudentsEverInRoom = allTimeSessionsPerUser.size;
    const repeatStudentsCount = Array.from(allTimeSessionsPerUser.values()).filter(
      (n) => n >= 2,
    ).length;
    const repeatRatePct =
      totalStudentsEverInRoom > 0
        ? Math.round((repeatStudentsCount / totalStudentsEverInRoom) * 100)
        : 0;

    const avgSessionMinutes =
      windowSessions.length > 0 ? Math.round(windowMinutes / windowSessions.length) : 0;
    const goalCompletionPct =
      goalsSetCount > 0 ? Math.round((goalsCompletedCount / goalsSetCount) * 100) : 0;

    // --- Windowed Signups ---
    const windowNewVerified = verifiedProfiles.filter(
      (p) => new Date(p.created_at).getTime() >= windowStartMs,
    ).length;
    const windowNewPending = pendingProfiles.filter(
      (p) => new Date(p.created_at).getTime() >= windowStartMs,
    ).length;

    // --- Event Counts & Funnel ---
    const eventCounts = new Map<string, number>();
    const eventUniqueUsers = new Map<string, Set<string>>();
    const sourceCounts = new Map<string, number>();
    const deviceCounts = new Map<string, number>();
    const invitesByUser = new Map<string, number>();
    const featuresByUser = new Map<string, Set<string>>();

    for (const ev of windowEvents) {
      eventCounts.set(ev.event_name, (eventCounts.get(ev.event_name) ?? 0) + 1);

      if (ev.user_id) {
        let uSet = eventUniqueUsers.get(ev.event_name);
        if (!uSet) {
          uSet = new Set();
          eventUniqueUsers.set(ev.event_name, uSet);
        }
        uSet.add(ev.user_id);

        let fSet = featuresByUser.get(ev.user_id);
        if (!fSet) {
          fSet = new Set();
          featuresByUser.set(ev.user_id, fSet);
        }
        fSet.add(ev.event_name);
      }

      if (ev.event_name === 'invite_clicked' && ev.user_id) {
        invitesByUser.set(ev.user_id, (invitesByUser.get(ev.user_id) ?? 0) + 1);
      }

      // Count acquisition source & device on entry views
      if (
        ev.event_name === 'landing_view' ||
        ev.event_name === 'invite_preview_view' ||
        ev.event_name === 'login_view'
      ) {
        const src = ev.source || 'direct';
        sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);

        const dev = ev.device_type || 'desktop';
        deviceCounts.set(dev, (deviceCounts.get(dev) ?? 0) + 1);
      }
    }

    const landingViews = eventCounts.get('landing_view') ?? 0;
    const invitePreviewViews = eventCounts.get('invite_preview_view') ?? 0;
    const loginViews = eventCounts.get('login_view') ?? 0;
    const totalPageOpens = landingViews + invitePreviewViews + loginViews;
    const otpRequested = Math.max(
      eventCounts.get('otp_requested') ?? 0,
      windowNewVerified + windowNewPending,
    );
    const onboardedInWindow = Math.max(
      eventCounts.get('onboarding_completed') ?? 0,
      windowNewVerified,
    );
    const inviteClicks = eventCounts.get('invite_clicked') ?? 0;
    const uniqueInviters = invitesByUser.size;

    const totalDeviceViews = Array.from(deviceCounts.values()).reduce((a, b) => a + b, 0);
    const mobilePct =
      totalDeviceViews > 0
        ? Math.round(
            (((deviceCounts.get('mobile') ?? 0) + (deviceCounts.get('tablet') ?? 0)) /
              totalDeviceViews) *
              100,
          )
        : 0;

    // --- 14-Day Daily Trend (Always 14 days for visual context) ---
    const dailyBuckets: {
      key: string;
      shortLabel: string;
      minutes: number;
      students: Set<string>;
      sessions: number;
      opens: number;
    }[] = [];
    const bucketByKey = new Map<string, (typeof dailyBuckets)[number]>();

    for (let i = 13; i >= 0; i--) {
      const d = new Date(todayMs);
      d.setDate(d.getDate() - i);
      const key = formatLocalDayKey(d.getTime());
      const shortLabel = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      const item = {
        key,
        shortLabel,
        minutes: 0,
        students: new Set<string>(),
        sessions: 0,
        opens: 0,
      };
      dailyBuckets.push(item);
      bucketByKey.set(key, item);
    }

    const fourteenDayStartMs = todayMs - 13 * 24 * 60 * 60 * 1000;
    for (const s of allSessions) {
      const jMs = new Date(s.joined_at).getTime();
      if (jMs < fourteenDayStartMs) continue;
      const bucket = bucketByKey.get(formatLocalDayKey(jMs));
      if (bucket) {
        bucket.minutes += getBoundedMinutes(s);
        bucket.students.add(s.user_id);
        bucket.sessions += 1;
      }
    }
    for (const ev of events) {
      const cMs = new Date(ev.created_at).getTime();
      if (cMs < fourteenDayStartMs) continue;
      if (
        ev.event_name === 'landing_view' ||
        ev.event_name === 'invite_preview_view' ||
        ev.event_name === 'login_view'
      ) {
        const bucket = bucketByKey.get(formatLocalDayKey(cMs));
        if (bucket) bucket.opens += 1;
      }
    }

    const dailySeries = dailyBuckets.map((b) => ({
      key: b.key,
      shortLabel: b.shortLabel,
      minutes: Math.round(b.minutes),
      studentsCount: b.students.size,
      sessions: b.sessions,
      opens: b.opens,
    }));

    // --- Room Popularity Breakdown (in selected window) ---
    const roomAgg = new Map<
      string,
      {
        room: Room;
        sessions: number;
        minutes: number;
        users: Set<string>;
        inviteOpens: number;
      }
    >();
    for (const r of rooms) {
      roomAgg.set(r.id, {
        room: r,
        sessions: 0,
        minutes: 0,
        users: new Set(),
        inviteOpens: 0,
      });
    }
    for (const s of windowSessions) {
      const entry = roomAgg.get(s.room_id);
      if (entry) {
        entry.sessions += 1;
        entry.minutes += getBoundedMinutes(s);
        entry.users.add(s.user_id);
      }
    }
    for (const ev of windowEvents) {
      if (ev.event_name === 'invite_preview_view' && ev.room_slug) {
        const r = roomsBySlug.get(ev.room_slug);
        if (r) {
          const entry = roomAgg.get(r.id);
          if (entry) entry.inviteOpens += 1;
        }
      }
    }
    const roomBreakdown = Array.from(roomAgg.values())
      .map((item) => ({
        ...item,
        minutes: Math.round(item.minutes),
        uniqueStudents: item.users.size,
        liveNow: statsByRoomId.get(item.room.id)?.participantCount ?? 0,
      }))
      .sort((a, b) => b.minutes - a.minutes || b.sessions - a.sessions);

    // --- Student Leaderboard (Who is studying, completing goals & sharing invites) ---
    const studentMap = new Map<
      string,
      {
        profile: Pick<Profile, 'id' | 'display_name' | 'degree_program' | 'created_at'>;
        minutes: number;
        sessions: number;
        goalsCompleted: number;
        invites: number;
        lastSeenIso: string;
        isLiveNow: boolean;
        features: string[];
      }
    >();

    for (const p of verifiedProfiles) {
      studentMap.set(p.id, {
        profile: p,
        minutes: 0,
        sessions: 0,
        goalsCompleted: 0,
        invites: invitesByUser.get(p.id) ?? 0,
        lastSeenIso: p.created_at,
        isLiveNow: false,
        features: Array.from(featuresByUser.get(p.id) ?? []),
      });
    }

    for (const s of windowSessions) {
      const entry = studentMap.get(s.user_id);
      if (!entry) continue;
      entry.sessions += 1;
      entry.minutes += getBoundedMinutes(s);
      if (s.goal_completed) entry.goalsCompleted += 1;
      if (!s.left_at && nowMs - new Date(s.joined_at).getTime() < 6 * 3600_000) {
        entry.isLiveNow = true;
      }
      const candidateIso = s.left_at ?? s.joined_at;
      if (candidateIso > entry.lastSeenIso) {
        entry.lastSeenIso = candidateIso;
      }
    }

    const studentRows = Array.from(studentMap.values()).map((row) => ({
      ...row,
      minutes: Math.round(row.minutes),
    }));

    studentRows.sort((a, b) => {
      if (studentSort === 'invites') {
        return b.invites - a.invites || b.minutes - a.minutes;
      }
      if (studentSort === 'newest') {
        return (
          new Date(b.profile.created_at).getTime() -
          new Date(a.profile.created_at).getTime()
        );
      }
      return b.minutes - a.minutes || b.sessions - a.sessions;
    });

    // --- Recent Chronological Activity Feed (combining events + sessions) ---
    interface FeedItem {
      key: string;
      timestamp: string;
      title: string;
      detail: string;
      badge: string;
      tone: 'blue' | 'teal' | 'amber' | 'neutral';
    }

    const feedItems: FeedItem[] = [];

    for (const ev of events.slice(0, 40)) {
      const actor = ev.user_id ? profilesById.get(ev.user_id) : null;
      const actorName = actor?.display_name
        ? `${actor.display_name}${actor.degree_program ? ` (${actor.degree_program})` : ''}`
        : 'Visitor';
      const roomName = ev.room_slug
        ? (roomsBySlug.get(ev.room_slug)?.name ?? ev.room_slug)
        : null;
      const srcLabel = ev.source ? (SOURCE_LABELS[ev.source] ?? ev.source) : 'Direct';
      const devLabel = ev.device_type ?? 'device';

      if (ev.event_name === 'invite_preview_view') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} opened ${roomName ?? 'a room'} invite link`,
          detail: `Source: ${srcLabel} · ${devLabel}`,
          badge: 'Invite Open',
          tone: 'blue',
        });
      } else if (ev.event_name === 'landing_view') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} viewed the Landing Page`,
          detail: `Source: ${srcLabel} · ${devLabel}`,
          badge: 'Page Open',
          tone: 'neutral',
        });
      } else if (ev.event_name === 'otp_requested') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `Login code requested (${roomName ? `from ${roomName} preview` : 'Sign-in page'})`,
          detail: `Source: ${srcLabel} · ${devLabel}`,
          badge: 'OTP Sent',
          tone: 'amber',
        });
      } else if (ev.event_name === 'onboarding_completed') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} finished student profile setup`,
          detail: `New verified THD student`,
          badge: 'New Student',
          tone: 'teal',
        });
      } else if (ev.event_name === 'invite_clicked') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} shared an Invite link${roomName ? ` for ${roomName}` : ''}`,
          detail: `Copied share message with ?ref=invite`,
          badge: 'Shared Invite',
          tone: 'teal',
        });
      } else if (ev.event_name === 'goal_completed') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} checked off their study goal`,
          detail: roomName ? `In ${roomName}` : 'Completed session goal',
          badge: 'Goal Done',
          tone: 'teal',
        });
      } else if (ev.event_name === 'pip_opened') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} popped out Picture-in-Picture`,
          detail: roomName ? `Floating ${roomName}` : 'Floating mini-window',
          badge: 'PiP',
          tone: 'blue',
        });
      } else if (ev.event_name === 'screen_share_started') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} started 1080p screen sharing`,
          detail: roomName ? `In ${roomName}` : 'Live screen share',
          badge: 'Screen Share',
          tone: 'blue',
        });
      } else if (ev.event_name === 'breakout_switched') {
        feedItems.push({
          key: `ev-${ev.id}`,
          timestamp: ev.created_at,
          title: `${actorName} hopped to ${roomName ?? 'Breakout'}`,
          detail: '1-click room switch',
          badge: 'Room Hop',
          tone: 'neutral',
        });
      }
    }

    for (const s of allSessions.slice(0, 25)) {
      const actor = profilesById.get(s.user_id);
      const actorName = actor?.display_name
        ? `${actor.display_name}${actor.degree_program ? ` (${actor.degree_program})` : ''}`
        : 'THD Student';
      const rName = roomsById.get(s.room_id)?.name ?? 'Study Room';
      const mins = Math.round(getBoundedMinutes(s));
      const goalInfo = s.current_goal?.trim()
        ? `${s.goal_completed ? '✓ ' : 'Goal: '}${s.current_goal.trim()}`
        : 'Open discussion / no goal set';

      feedItems.push({
        key: `sess-${s.id}`,
        timestamp: s.joined_at,
        title: `${actorName} joined ${rName}`,
        detail: `${goalInfo}${s.course_tag ? ` · ${s.course_tag}` : ''} · ${
          s.left_at ? `${mins}m session` : 'Live / open'
        }`,
        badge: s.left_at ? `${mins}m` : 'Live',
        tone: s.left_at ? 'neutral' : 'teal',
      });
    }

    feedItems.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    // --- Monthly Infrastructure / Free-Tier Quotas ---
    let monthMinutes = 0;
    const monthUsers = new Set<string>();
    let monthSessionsCount = 0;
    for (const s of allSessions) {
      if (new Date(s.joined_at).getTime() >= startOfMonthMs) {
        monthMinutes += getBoundedMinutes(s);
        monthUsers.add(s.user_id);
        monthSessionsCount += 1;
      }
    }
    const monthHours = monthMinutes / 60;
    const estimatedEgressGb = monthHours * 0.405;

    const todaySignups = verifiedProfiles.filter(
      (p) => new Date(p.created_at).getTime() >= todayMs,
    ).length;
    const todayPendingSignups = pendingProfiles.filter(
      (p) => new Date(p.created_at).getTime() >= todayMs,
    ).length;
    const todayOtpRequestedEvents = events.filter(
      (ev) =>
        ev.event_name === 'otp_requested' &&
        new Date(ev.created_at).getTime() >= todayMs,
    ).length;
    const todayBrevoEmails = Math.max(
      todayOtpRequestedEvents,
      todaySignups + todayPendingSignups,
    );

    // Degree breakdown (all verified students)
    const degreeCounts = new Map<string, number>();
    for (const p of verifiedProfiles) {
      const key = p.degree_program?.trim() || 'Other';
      degreeCounts.set(key, (degreeCounts.get(key) ?? 0) + 1);
    }
    const degreeBreakdown = Array.from(degreeCounts.entries()).sort((a, b) => b[1] - a[1]);

    // Sorted traffic sources
    const sourceBreakdown = Array.from(sourceCounts.entries()).sort((a, b) => b[1] - a[1]);

    // Feature usage rows
    const featureRows = FEATURE_CATALOG.map((item) => ({
      ...item,
      totalCount:
        item.event === 'goal_completed'
          ? Math.max(eventCounts.get(item.event) ?? 0, goalsCompletedCount)
          : (eventCounts.get(item.event) ?? 0),
      uniqueUsers: eventUniqueUsers.get(item.event)?.size ?? 0,
    }));

    return {
      nowMs,
      totalVerified: verifiedProfiles.length,
      totalPending: pendingProfiles.length,
      windowNewVerified,
      windowNewPending,
      windowMinutes: Math.round(windowMinutes),
      windowSessionsCount: windowSessions.length,
      windowActiveStudents: windowUsers.size,
      avgSessionMinutes,
      goalsSetCount,
      goalsCompletedCount,
      goalCompletionPct,
      repeatStudentsCount,
      totalStudentsEverInRoom,
      repeatRatePct,
      totalPageOpens,
      landingViews,
      invitePreviewViews,
      loginViews,
      otpRequested,
      onboardedInWindow,
      inviteClicks,
      uniqueInviters,
      mobilePct,
      totalDeviceViews,
      deviceCounts,
      sourceBreakdown,
      dailySeries,
      roomBreakdown,
      featureRows,
      studentRows,
      recentFeed: feedItems.slice(0, 22),
      degreeBreakdown,
      monthMinutes: Math.round(monthMinutes),
      monthHours,
      monthSessionsCount,
      monthActiveUsers: monthUsers.size,
      estimatedEgressGb,
      todayBrevoEmails,
      todaySignups,
      todayPendingSignups,
      profilesById,
      roomsById,
    };
  }, [profiles, rooms, allSessions, events, timeWindow, studentSort, statsByRoomId]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const maxChartValue = Math.max(
    1,
    ...dashboard.dailySeries.map((d) =>
      chartMetric === 'minutes'
        ? d.minutes
        : chartMetric === 'students'
          ? d.studentsCount
          : d.opens,
    ),
  );

  const funnelSteps = [
    {
      label: '1. Links & Pages Opened',
      value: dashboard.totalPageOpens,
      note: `${dashboard.invitePreviewViews} room invite opens · ${dashboard.landingViews} landing views`,
    },
    {
      label: '2. Login Code Requested',
      value: dashboard.otpRequested,
      note: 'Typed @stud.th-deg.de email',
    },
    {
      label: '3. Verified & Onboarded',
      value: dashboard.onboardedInWindow,
      note: 'Completed student card setup',
    },
    {
      label: '4. Joined a Study Room',
      value: dashboard.windowActiveStudents,
      note: `${dashboard.windowSessionsCount} total sessions in period`,
    },
    {
      label: '5. Checked Off Study Goal',
      value: dashboard.goalsCompletedCount,
      note: `${dashboard.goalCompletionPct}% of set goals completed`,
    },
    {
      label: '6. Shared an Invite Link',
      value: dashboard.inviteClicks,
      note: `${dashboard.uniqueInviters} ${
        dashboard.uniqueInviters === 1 ? 'student' : 'students'
      } invited classmates`,
    },
  ];
  const maxFunnelVal = Math.max(1, ...funnelSteps.map((s) => s.value));

  const minutesPct =
    (dashboard.monthMinutes / FREE_TIER_LIMITS.livekitMonthlyParticipantMinutes) * 100;
  const egressPct =
    (dashboard.estimatedEgressGb / FREE_TIER_LIMITS.livekitMonthlyEgressGb) * 100;
  const concurrentPct =
    (totalOnline / FREE_TIER_LIMITS.livekitConcurrentParticipants) * 100;
  const mauPct =
    (dashboard.totalVerified / FREE_TIER_LIMITS.supabaseMonthlyActiveUsers) * 100;
  const brevoPct = (dashboard.todayBrevoEmails / FREE_TIER_LIMITS.brevoDailyEmails) * 100;

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 pt-8 pb-24 space-y-8">
        {/* Top Editorial Header & Time Window Switcher */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Lobby
              </Link>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F0FDFA] text-xs font-semibold text-[#0F766E] tabular-nums">
                <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                {totalOnline} studying live right now
              </span>
            </div>

            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077] pt-1">
              Founder Overview &amp; Product Analytics
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-[#0B1221]">
              THD StudyRoom Pulse
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F4F6F9]">
              {TIME_WINDOW_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeWindow(opt.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    timeWindow === opt.id
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#526077] hover:text-[#0B1221]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void loadMetrics()}
              disabled={loading}
              title={`Last updated ${lastRefreshed.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] disabled:opacity-50 text-[#0B1221] text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </section>

        {error && (
          <div className="rounded-3xl bg-[#FEE2E2] p-5 text-sm font-medium text-[#BE123C]">
            Couldn&apos;t load analytics data: {error}
          </div>
        )}

        {/* 1. Executive Summary Hero Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Link &amp; Page Opens
              </span>
              <Eye className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="text-3xl font-display font-extrabold text-[#0B1221] tabular-nums">
              {dashboard.totalPageOpens}
            </p>
            <p className="text-xs text-[#526077] leading-relaxed tabular-nums">
              <strong className="text-[#0B1221]">{dashboard.invitePreviewViews}</strong> room
              invite opens · <strong className="text-[#0B1221]">{dashboard.landingViews}</strong>{' '}
              landing
              {dashboard.totalDeviceViews > 0 ? ` · ${dashboard.mobilePct}% mobile` : ''}
            </p>
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Verified Students
              </span>
              <Users className="w-4 h-4 text-[#0D9488]" />
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-display font-extrabold text-[#0B1221] tabular-nums">
                {dashboard.totalVerified}
              </p>
              {dashboard.windowNewVerified > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] text-[11px] font-semibold tabular-nums">
                  +{dashboard.windowNewVerified} new
                </span>
              )}
            </div>
            <p className="text-xs text-[#526077] leading-relaxed tabular-nums">
              <strong className="text-[#0B1221]">{dashboard.repeatRatePct}%</strong> repeat rate
              ({dashboard.repeatStudentsCount}/{dashboard.totalStudentsEverInRoom} returned) ·{' '}
              {dashboard.totalPending} pending
            </p>
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Focus Time
              </span>
              <Clock className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="text-3xl font-display font-extrabold text-[#0B1221] tabular-nums">
              {formatFocusDuration(dashboard.windowMinutes)}
            </p>
            <p className="text-xs text-[#526077] leading-relaxed tabular-nums">
              {dashboard.windowSessionsCount} sessions ({dashboard.avgSessionMinutes}m avg) ·{' '}
              <strong className="text-[#0B1221]">{dashboard.goalCompletionPct}%</strong> goals
              done
            </p>
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Invites &amp; Shares
              </span>
              <Share2 className="w-4 h-4 text-[#0D9488]" />
            </div>
            <p className="text-3xl font-display font-extrabold text-[#0B1221] tabular-nums">
              {dashboard.inviteClicks}
            </p>
            <p className="text-xs text-[#526077] leading-relaxed tabular-nums">
              Shared by <strong className="text-[#0B1221]">{dashboard.uniqueInviters}</strong>{' '}
              {dashboard.uniqueInviters === 1 ? 'student' : 'students'} →{' '}
              <strong className="text-[#0B1221]">{dashboard.invitePreviewViews}</strong> link
              opens
            </p>
          </div>
        </section>

        {/* 2. 14-Day Daily Pulse Bar Chart */}
        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <TrendingUp className="w-4 h-4 text-[#2563EB]" />
                Last 14 Days Trend
              </span>
              <p className="text-xs text-[#7C8BA1]">
                Spot spikes right after Instagram Stories, Reels, or LinkedIn posts.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white self-start sm:self-auto">
              {(
                [
                  { id: 'minutes', label: 'Study Minutes' },
                  { id: 'students', label: 'Active Students' },
                  { id: 'opens', label: 'Link Opens' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMetric(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    chartMetric === tab.id
                      ? 'bg-[#EBF0F5] text-[#0B1221]'
                      : 'text-[#526077] hover:text-[#0B1221]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
            <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 sm:gap-2.5 items-end h-40">
              {dashboard.dailySeries.map((day) => {
                const val =
                  chartMetric === 'minutes'
                    ? day.minutes
                    : chartMetric === 'students'
                      ? day.studentsCount
                      : day.opens;
                const heightPct = val > 0 ? Math.max(8, (val / maxChartValue) * 100) : 3;

                return (
                  <div
                    key={day.key}
                    title={`${day.shortLabel}: ${day.minutes}m studied · ${day.studentsCount} students · ${day.sessions} sessions · ${day.opens} link opens`}
                    className="flex flex-col items-center justify-end h-full gap-1.5 group"
                  >
                    <span className="text-[10px] font-semibold text-[#526077] tabular-nums opacity-0 group-hover:opacity-100 transition">
                      {val}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-300 ${
                          val > 0
                            ? 'bg-[#2563EB] group-hover:bg-[#1D4ED8]'
                            : 'bg-[#EBF0F5]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[9px] sm:text-[10px] font-medium text-[#7C8BA1] tabular-nums truncate max-w-full">
                      {day.shortLabel.split(' ')[1] ?? day.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Conversion Funnel + Acquisition Sources & Campaign Links */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Funnel */}
          <div className="lg:col-span-7 bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <Filter className="w-4 h-4 text-[#2563EB]" />
                Visitor → Student → Inviter Funnel
              </span>
              <span className="text-xs font-semibold text-[#7C8BA1]">
                {TIME_WINDOW_OPTIONS.find((o) => o.id === timeWindow)?.label}
              </span>
            </div>

            <div className="space-y-2.5">
              {funnelSteps.map((step) => {
                const widthPct =
                  step.value > 0 ? Math.max(6, (step.value / maxFunnelVal) * 100) : 0;
                return (
                  <div
                    key={step.label}
                    className="bg-white rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0B1221]">
                        {step.label}
                      </span>
                      <span className="text-sm font-display font-extrabold text-[#0B1221] tabular-nums">
                        {step.value}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#F4F6F9] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#7C8BA1]">{step.note}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Traffic Sources & 1-Click Shareable Attribution Links */}
          <div className="lg:col-span-5 bg-[#F4F6F9] rounded-3xl p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                  <Globe className="w-4 h-4 text-[#0D9488]" />
                  Where Opens Come From
                </span>
                {dashboard.totalDeviceViews > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#526077] tabular-nums">
                    <Smartphone className="w-3 h-3" />
                    {dashboard.mobilePct}% mobile
                  </span>
                )}
              </div>

              {dashboard.sourceBreakdown.length === 0 ? (
                <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] text-xs text-[#526077] leading-relaxed">
                  Link source tracking is now live! Opens from LinkedIn, Instagram, WhatsApp, and
                  in-room Invite links will appear here automatically.
                </div>
              ) : (
                <div className="space-y-2">
                  {dashboard.sourceBreakdown.map(([src, count]) => (
                    <div
                      key={src}
                      className="bg-white rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-[#0B1221]">
                        {SOURCE_LABELS[src] ?? src}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold tabular-nums">
                        {count} {count === 1 ? 'open' : 'opens'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 1-Click Attribution Links for Posts */}
            <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#0B1221]">
                  Trackable Post Links (Cookieless)
                </p>
                <p className="text-[11px] text-[#7C8BA1]">
                  Use these in your bio or posts to see exact clicks per platform:
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { tag: 'linkedin', label: 'LinkedIn Link' },
                  { tag: 'ig', label: 'Instagram Bio' },
                  { tag: 'whatsapp', label: 'WhatsApp Group' },
                ].map((item) => {
                  const copied = copiedCampaign === item.tag;
                  return (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => void handleCopyCampaignUrl(item.tag)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        copied
                          ? 'bg-[#F0FDFA] text-[#0F766E]'
                          : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
                      }`}
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#0D9488]" />
                          Copied ?ref={item.tag}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[#526077]" />
                          {item.label}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Room Popularity + Feature Adoption */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Room Popularity */}
          <div className="lg:col-span-6 bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <BarChart3 className="w-4 h-4 text-[#2563EB]" />
                Room Breakdown
              </span>
              <span className="text-xs font-semibold text-[#7C8BA1] tabular-nums">
                {dashboard.windowSessionsCount} joins
              </span>
            </div>

            <div className="space-y-2.5">
              {dashboard.roomBreakdown.map((item) => (
                <div
                  key={item.room.id}
                  className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-display font-bold text-[#0B1221] truncate">
                        {item.room.name}
                      </p>
                      {item.liveNow > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] text-[10px] font-semibold tabular-nums">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                          {item.liveNow} live
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#526077] tabular-nums">
                      {item.sessions} {item.sessions === 1 ? 'session' : 'sessions'} ·{' '}
                      {item.uniqueStudents}{' '}
                      {item.uniqueStudents === 1 ? 'student' : 'students'}
                      {item.inviteOpens > 0 ? ` · ${item.inviteOpens} link opens` : ''}
                    </p>
                  </div>

                  <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold tabular-nums shrink-0">
                    {formatFocusDuration(item.minutes)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Feature Usage */}
          <div className="lg:col-span-6 bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <Target className="w-4 h-4 text-[#0D9488]" />
                What Actions People Take
              </span>
              <span className="text-xs font-semibold text-[#7C8BA1]">In-App Events</span>
            </div>

            <div className="space-y-2">
              {dashboard.featureRows.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.event}
                    className="bg-white rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#F4F6F9] text-[#2563EB] flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0B1221] truncate">
                          {feat.label}
                        </p>
                        <p className="text-[11px] text-[#7C8BA1] truncate">{feat.hint}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-sm font-display font-extrabold text-[#0B1221]">
                        {feat.totalCount}
                      </p>
                      {feat.uniqueUsers > 0 && (
                        <p className="text-[10px] text-[#7C8BA1]">
                          {feat.uniqueUsers} {feat.uniqueUsers === 1 ? 'student' : 'students'}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Student Directory: Who Studies, Completes Goals & Shares Invites */}
        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <Users className="w-4 h-4 text-[#2563EB]" />
                THD Student Activity &amp; Inviters ({dashboard.studentRows.length})
              </span>
              <p className="text-xs text-[#7C8BA1] mt-0.5">
                See who is studying, completing goals, using PiP/Screen Share, and inviting
                friends.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white self-start sm:self-auto">
              {(
                [
                  { id: 'active', label: 'Most Study Time' },
                  { id: 'invites', label: 'Top Inviters' },
                  { id: 'newest', label: 'Newest Joined' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStudentSort(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                    studentSort === tab.id
                      ? 'bg-[#EBF0F5] text-[#0B1221]'
                      : 'text-[#526077] hover:text-[#0B1221]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {dashboard.studentRows.length === 0 ? (
            <p className="text-xs text-[#7C8BA1]">No onboarded students yet.</p>
          ) : (
            <div className="space-y-2">
              {dashboard.studentRows.slice(0, 15).map((row) => (
                <div
                  key={row.profile.id}
                  className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#F4F6F9] flex items-center justify-center font-display font-bold text-xs text-[#0B1221] shrink-0">
                      {(row.profile.display_name ?? 'S').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-[#0B1221] truncate">
                          {row.profile.display_name}
                        </p>
                        {row.profile.degree_program && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-semibold">
                            {row.profile.degree_program}
                          </span>
                        )}
                        {row.isLiveNow && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F0FDFA] text-[#0F766E] text-[10px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                            Live now
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#7C8BA1] tabular-nums">
                        Joined{' '}
                        {new Date(row.profile.created_at).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        · Last active {formatRelativeTime(row.lastSeenIso, dashboard.nowMs)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="px-3 py-1 rounded-full bg-[#F4F6F9] font-semibold text-[#0B1221]">
                      {formatFocusDuration(row.minutes)} · {row.sessions}{' '}
                      {row.sessions === 1 ? 'join' : 'joins'}
                    </span>
                    {row.goalsCompleted > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-[#F0FDFA] text-[#0F766E] font-semibold">
                        ✓ {row.goalsCompleted} {row.goalsCompleted === 1 ? 'goal' : 'goals'}
                      </span>
                    )}
                    {row.invites > 0 && (
                      <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold">
                        {row.invites} {row.invites === 1 ? 'invite' : 'invites'}
                      </span>
                    )}
                    {row.features.includes('pip_opened') && (
                      <span className="px-2 py-0.5 rounded-full bg-[#EBF0F5] text-[#526077] text-[10px] font-semibold">
                        PiP
                      </span>
                    )}
                    {row.features.includes('screen_share_started') && (
                      <span className="px-2 py-0.5 rounded-full bg-[#EBF0F5] text-[#526077] text-[10px] font-semibold">
                        Screen
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 6. Recent Live Activity Feed + Degree Program Breakdown */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <Activity className="w-4 h-4 text-[#0D9488]" />
                Recent Live Activity Stream
              </span>
              <span className="text-xs text-[#7C8BA1]">Latest opens, joins &amp; shares</span>
            </div>

            {dashboard.recentFeed.length === 0 ? (
              <p className="text-xs text-[#7C8BA1]">No recent activity recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {dashboard.recentFeed.map((item) => {
                  const badgeStyle =
                    item.tone === 'teal'
                      ? 'bg-[#F0FDFA] text-[#0F766E]'
                      : item.tone === 'blue'
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : item.tone === 'amber'
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#EBF0F5] text-[#526077]';
                  return (
                    <div
                      key={item.key}
                      className="bg-white rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-semibold text-[#0B1221] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#526077] truncate">{item.detail}</p>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${badgeStyle}`}
                        >
                          {item.badge}
                        </span>
                        <span className="text-[10px] text-[#7C8BA1] tabular-nums">
                          {formatRelativeTime(item.timestamp, dashboard.nowMs)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Degree Program Breakdown */}
            <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                  <Users className="w-4 h-4 text-[#0D9488]" />
                  Students by THD Program
                </span>
                <span className="text-xs font-semibold text-[#7C8BA1] tabular-nums">
                  {dashboard.totalVerified} total
                </span>
              </div>

              {dashboard.degreeBreakdown.length === 0 ? (
                <p className="text-xs text-[#7C8BA1]">No registered students yet.</p>
              ) : (
                <div className="space-y-2">
                  {dashboard.degreeBreakdown.slice(0, 8).map(([program, count]) => (
                    <div
                      key={program}
                      className="bg-white rounded-2xl px-4 py-2.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-[#0B1221]">{program}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold tabular-nums">
                        {count} {count === 1 ? 'student' : 'students'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Moderation / Safety Reports */}
            <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                  <Flag className="w-4 h-4 text-[#BE123C]" />
                  Safety Reports
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                    reports.length === 0
                      ? 'bg-[#F0FDFA] text-[#0F766E]'
                      : 'bg-[#FEF3C7] text-[#B45309]'
                  }`}
                >
                  {reports.length} total
                </span>
              </div>

              {reports.length === 0 ? (
                <p className="text-xs text-[#526077]">
                  Zero moderation issues reported.
                </p>
              ) : (
                <div className="space-y-2">
                  {reports.slice(0, 4).map((rep) => {
                    const reported = dashboard.profilesById.get(rep.reported_user_id);
                    const reporter = dashboard.profilesById.get(rep.reporter_id);
                    const rName = dashboard.roomsById.get(rep.room_id)?.name ?? 'Room';
                    return (
                      <div
                        key={rep.id}
                        className="bg-white rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#0B1221]">
                            Reported: {reported?.display_name ?? 'Student'}
                          </span>
                          <span className="text-[10px] text-[#7C8BA1] tabular-nums">
                            {formatRelativeTime(rep.created_at, dashboard.nowMs)}
                          </span>
                        </div>
                        <p className="text-[#526077]">{rep.reason}</p>
                        <p className="text-[11px] text-[#7C8BA1]">
                          In {rName} · by {reporter?.display_name ?? 'Student'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 7. Infrastructure & Free-Tier Health */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Infrastructure &amp; Free-Tier Quotas (Current Month)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <KpiBarCard
              label="Monthly Study Minutes (VPS)"
              usedLabel={`${dashboard.monthMinutes.toLocaleString()} min`}
              limitLabel="Unlimited (Hetzner)"
              percent={minutesPct}
              subtext={`${dashboard.monthHours.toFixed(1)} student-hours across ${dashboard.monthSessionsCount} sessions this month. No minute cap on self-hosted LiveKit.`}
              icon={Clock}
            />

            <KpiBarCard
              label="Est. Hetzner Video Egress"
              usedLabel={`${dashboard.estimatedEgressGb.toFixed(2)} GB`}
              limitLabel="20,000 GB (20 TB)"
              percent={egressPct}
              subtext="Conservative estimate on wss://tgbuilds.de (Nuremberg CX22, 20 TB included monthly)."
              icon={Gauge}
            />

            <KpiBarCard
              label="Concurrent Live Users"
              usedLabel={`${totalOnline}`}
              limitLabel={`${FREE_TIER_LIMITS.livekitConcurrentParticipants} live`}
              percent={concurrentPct}
              subtext={`Real-time count across all rooms. Hetzner CX22 comfortably handles ~60–100 live students; Supabase Realtime allows ${FREE_TIER_LIMITS.supabaseRealtimeConnections}.`}
              icon={Wifi}
            />

            <KpiBarCard
              label="Brevo Login Emails Today"
              usedLabel={`${dashboard.todayBrevoEmails}`}
              limitLabel={`${FREE_TIER_LIMITS.brevoDailyEmails} emails/day`}
              percent={brevoPct}
              subtext={`Actual OTP login codes requested today (${dashboard.todaySignups} verified + ${dashboard.todayPendingSignups} pending new accounts). Room joins send 0 emails.`}
              icon={Mail}
            />
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-[#526077]">
              {egressPct >= 75 || concurrentPct >= 75 || mauPct >= 75 ? (
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
              )}
              <span>
                Supabase Auth: <strong className="text-[#0B1221]">{dashboard.totalVerified}</strong>{' '}
                of {FREE_TIER_LIMITS.supabaseMonthlyActiveUsers.toLocaleString()} MAU (
                {mauPct.toFixed(2)}%) · {dashboard.monthActiveUsers} active this month
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Hetzner VPS', href: 'https://console.hetzner.cloud/' },
                {
                  label: 'Supabase',
                  href: 'https://supabase.com/dashboard/project/yokerxnyiqzetdflpvbp',
                },
                { label: 'Brevo', href: 'https://app.brevo.com/' },
                {
                  label: 'Vercel Analytics',
                  href: 'https://vercel.com/nuel-uchenna-s-projects/my-thd-pal/analytics',
                },
              ].map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition"
                >
                  {item.label}
                  <ExternalLink className="w-3 h-3 text-[#526077]" />
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

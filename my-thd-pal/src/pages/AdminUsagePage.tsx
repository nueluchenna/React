import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gauge,
  Mail,
  RefreshCw,
  Users,
  Wifi,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { FREE_TIER_LIMITS, isAdminEmail } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import type { Profile, RoomSession } from '@/types/database';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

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
        <p className="text-3xl font-display font-extrabold text-[#0B1221] tabular-nums">
          {usedLabel}
        </p>
        <p className="text-xs font-semibold text-[#526077] tabular-nums">
          of {limitLabel} ({percent.toFixed(1)}%)
        </p>
      </div>

      {/* Progress Bar */}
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

const MAX_SINGLE_SESSION_MINUTES = 360; // Cap unclosed/stale sessions at 6h for realistic estimates

export function AdminUsagePage() {
  const { user } = useAuthStore();
  const isAdmin = isAdminEmail(user?.email);

  const [profiles, setProfiles] = useState<
    Pick<Profile, 'id' | 'display_name' | 'degree_program' | 'created_at'>[]
  >([]);
  const [monthSessions, setMonthSessions] = useState<RoomSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(() => new Date());

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);

    const now = new Date();
    const startOfMonthIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0),
    ).toISOString();

    const [profilesRes, sessionsRes] = await Promise.all([
      supabase.from('profiles').select('id, display_name, degree_program, created_at'),
      supabase
        .from('room_sessions')
        .select('*')
        .gte('joined_at', startOfMonthIso)
        .order('joined_at', { ascending: false }),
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
    setMonthSessions(sessionsRes.data ?? []);
    setLastRefreshed(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    void loadMetrics();
  }, [isAdmin, loadMetrics]);

  const metrics = useMemo(() => {
    const nowMs = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    let totalParticipantMinutes = 0;
    let todayParticipantMinutes = 0;
    const activeNowUsers = new Set<string>();
    const monthlyActiveUsers = new Set<string>();
    const todayActiveUsers = new Set<string>();
    let todaySessionsCount = 0;

    for (const s of monthSessions) {
      monthlyActiveUsers.add(s.user_id);

      const joinedMs = new Date(s.joined_at).getTime();
      const leftMs = s.left_at ? new Date(s.left_at).getTime() : nowMs;
      const rawMinutes = Math.max(0, (leftMs - joinedMs) / 60_000);
      const boundedMinutes = s.left_at
        ? rawMinutes
        : Math.min(rawMinutes, MAX_SINGLE_SESSION_MINUTES);

      totalParticipantMinutes += boundedMinutes;

      if (!s.left_at) {
        activeNowUsers.add(s.user_id);
      }

      if (joinedMs >= todayMs) {
        todaySessionsCount += 1;
        todayActiveUsers.add(s.user_id);
        todayParticipantMinutes += boundedMinutes;
      }
    }

    const verifiedProfiles = profiles.filter((p) => Boolean(p.display_name?.trim()));
    const pendingProfiles = profiles.filter((p) => !p.display_name?.trim());
    const pendingVerificationCount = pendingProfiles.length;

    const todaySignups = verifiedProfiles.filter(
      (p) => new Date(p.created_at).getTime() >= todayMs,
    ).length;
    const todayPendingSignups = pendingProfiles.filter(
      (p) => new Date(p.created_at).getTime() >= todayMs,
    ).length;
    const todayOtpEmailsEstimate = todaySignups + todayPendingSignups;

    // Conservative 360p/15fps (300 kbps) egress estimate:
    // ~0.135 GB per participant-hour * ~3 avg peers receiving = ~0.405 GB per participant-hour
    const participantHours = totalParticipantMinutes / 60;
    const estimatedEgressGb = participantHours * 0.405;

    // Degree breakdown (verified/onboarded students only)
    const degreeCounts = new Map<string, number>();
    for (const p of verifiedProfiles) {
      const key = p.degree_program?.trim() || 'Other';
      degreeCounts.set(key, (degreeCounts.get(key) ?? 0) + 1);
    }
    const degreeBreakdown = Array.from(degreeCounts.entries()).sort((a, b) => b[1] - a[1]);

    return {
      totalUsers: verifiedProfiles.length,
      pendingVerificationCount,
      monthlyActiveUsers: monthlyActiveUsers.size,
      activeNowCount: activeNowUsers.size,
      totalParticipantMinutes: Math.round(totalParticipantMinutes),
      todayParticipantMinutes: Math.round(todayParticipantMinutes),
      participantHours,
      estimatedEgressGb,
      todaySignups,
      todayPendingSignups,
      todayOtpEmailsEstimate,
      todayActiveUsersCount: todayActiveUsers.size,
      todaySessionsCount,
      monthSessionsCount: monthSessions.length,
      degreeBreakdown,
    };
  }, [profiles, monthSessions]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const minutesPct =
    (metrics.totalParticipantMinutes / FREE_TIER_LIMITS.livekitMonthlyParticipantMinutes) * 100;
  const egressPct =
    (metrics.estimatedEgressGb / FREE_TIER_LIMITS.livekitMonthlyEgressGb) * 100;
  const concurrentPct =
    (metrics.activeNowCount / FREE_TIER_LIMITS.livekitConcurrentParticipants) * 100;
  const mauPct =
    (metrics.totalUsers / FREE_TIER_LIMITS.supabaseMonthlyActiveUsers) * 100;
  const dailyEmailProxyPct =
    (metrics.todayOtpEmailsEstimate / FREE_TIER_LIMITS.brevoDailyEmails) * 100;

  const overallWarning = minutesPct >= 75 || egressPct >= 75 || concurrentPct >= 75;

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 pt-8 pb-20 space-y-8">
        {/* Header & Actions */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Lobby
            </Link>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077] pt-1">
              Owner Usage &amp; Free-Tier KPIs
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-[#0B1221]">
              Capacity &amp; Limits
            </h1>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs text-[#7C8BA1] tabular-nums">
              Updated{' '}
              {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <button
              type="button"
              onClick={() => void loadMetrics()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </section>

        {/* Status Banner */}
        <section
          className={`rounded-3xl px-5 py-4 flex items-center gap-3 ${
            overallWarning ? 'bg-[#FEF3C7] text-[#B45309]' : 'bg-[#F0FDFA] text-[#0F766E]'
          }`}
        >
          {overallWarning ? (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0" />
          )}
          <p className="text-sm font-semibold">
            {overallWarning
              ? 'Approaching a free-tier limit — consider upgrading LiveKit or moving to a €5 Hetzner VPS.'
              : 'All free-tier limits are healthy. Safe to keep sharing with THD students!'}
          </p>
        </section>

        {error && (
          <div className="rounded-3xl bg-[#FEE2E2] p-5 text-sm font-medium text-[#BE123C]">
            Failed to load usage metrics: {error}
          </div>
        )}

        {/* Primary KPI Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <KpiBarCard
            label="Monthly Study Minutes (VPS)"
            usedLabel={`${metrics.totalParticipantMinutes.toLocaleString()} min`}
            limitLabel="Unlimited (Hetzner)"
            percent={minutesPct}
            subtext={`${metrics.participantHours.toFixed(1)} student-hours logged across ${metrics.monthSessionsCount} sessions this month. No minute cap on self-hosted LiveKit!`}
            icon={Clock}
          />

          <KpiBarCard
            label="Est. Hetzner Video Egress"
            usedLabel={`${metrics.estimatedEgressGb.toFixed(2)} GB`}
            limitLabel="20,000 GB (20 TB)"
            percent={egressPct}
            subtext="Estimated at 360p/15fps (300 kbps) with ~3 peers on wss://tgbuilds.de (Nuremberg CX22)."
            icon={Gauge}
          />

          <KpiBarCard
            label="Concurrent Live Users"
            usedLabel={`${metrics.activeNowCount}`}
            limitLabel={`${FREE_TIER_LIMITS.livekitConcurrentParticipants} live`}
            percent={concurrentPct}
            subtext={`CX22 (2 vCPU / 4 GB) handles ~60–100 concurrent 360p video users; Supabase Realtime allows ${FREE_TIER_LIMITS.supabaseRealtimeConnections} connections.`}
            icon={Wifi}
          />

          <KpiBarCard
            label="Verified THD Students"
            usedLabel={`${metrics.totalUsers.toLocaleString()}`}
            limitLabel={`${FREE_TIER_LIMITS.supabaseMonthlyActiveUsers.toLocaleString()} MAU`}
            percent={mauPct}
            subtext={`${metrics.monthlyActiveUsers} active in rooms this month (${metrics.todaySignups} verified today · ${metrics.pendingVerificationCount} pending/unverified).`}
            icon={Users}
          />
        </section>

        {/* Today's Study Activity Strip */}
        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
              <Activity className="w-4 h-4 text-[#2563EB]" />
              Today&apos;s Study Activity
            </span>
            <span className="text-xs font-medium text-[#7C8BA1]">
              Local calendar day · Room joins don&apos;t send login emails
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                Students Today
              </p>
              <p className="text-2xl font-display font-extrabold text-[#0B1221] tabular-nums">
                {metrics.todayActiveUsersCount}
              </p>
              <p className="text-[11px] text-[#7C8BA1]">Distinct students in rooms</p>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                Study Time Today
              </p>
              <p className="text-2xl font-display font-extrabold text-[#0B1221] tabular-nums">
                {metrics.todayParticipantMinutes}m
              </p>
              <p className="text-[11px] text-[#7C8BA1]">Logged across all rooms</p>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                Room Joins Today
              </p>
              <p className="text-2xl font-display font-extrabold text-[#0B1221] tabular-nums">
                {metrics.todaySessionsCount}
              </p>
              <p className="text-[11px] text-[#7C8BA1]">Includes Breakout hops</p>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                New Signups Today
              </p>
              <p className="text-2xl font-display font-extrabold text-[#0B1221] tabular-nums">
                {metrics.todaySignups}
              </p>
              <p className="text-[11px] text-[#7C8BA1]">
                {metrics.todayPendingSignups > 0
                  ? `+${metrics.todayPendingSignups} pending code`
                  : 'Verified THD students'}
              </p>
            </div>
          </div>
        </section>

        {/* Brevo Daily Email Cap + Degree Program Breakdown */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <KpiBarCard
            label="Brevo Signup Emails Today"
            usedLabel={`${metrics.todayOtpEmailsEstimate}`}
            limitLabel={`${FREE_TIER_LIMITS.brevoDailyEmails} emails/day`}
            percent={dailyEmailProxyPct}
            subtext={`${metrics.todaySignups} verified + ${metrics.todayPendingSignups} pending new-account codes today. Returning students stay signed in automatically (check Brevo for exact re-login sends).`}
            icon={Mail}
          />

          <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                <Activity className="w-4 h-4 text-[#0D9488]" />
                Adoption by THD Program
              </span>
              <span className="text-xs font-semibold text-[#7C8BA1] tabular-nums">
                {metrics.totalUsers} total
              </span>
            </div>

            {metrics.degreeBreakdown.length === 0 ? (
              <p className="text-xs text-[#7C8BA1]">No registered students yet.</p>
            ) : (
              <div className="space-y-2">
                {metrics.degreeBreakdown.slice(0, 6).map(([program, count]) => (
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
        </section>

        {/* Direct Provider Quota Links */}
        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Exact Provider Billing &amp; Analytics Dashboards
          </h2>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Hetzner Cloud VPS', href: 'https://console.hetzner.cloud/' },
              {
                label: 'Supabase Usage & Reports',
                href: 'https://supabase.com/dashboard/project/yokerxnyiqzetdflpvbp',
              },
              { label: 'Brevo Email Stats', href: 'https://app.brevo.com/' },
              {
                label: 'Vercel Web Analytics',
                href: 'https://vercel.com/nuel-uchenna-s-projects/my-thd-pal/analytics',
              },
            ].map((item) => (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition"
              >
                {item.label}
                <ExternalLink className="w-3 h-3 text-[#526077]" />
              </a>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

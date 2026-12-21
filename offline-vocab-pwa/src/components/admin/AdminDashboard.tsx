import React, { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
  Users,
  Mic,
  BookOpen,
  Radio,
  Lock,
  Download
} from 'lucide-react';
import { fetchAdminKpi, type AdminKpiSnapshot } from '../../services/kpiService';
import { useAuth } from '../../hooks/useAuth';
import { AuthModal } from '../auth/AuthModal';

function formatPreciseDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds || 0));
  if (secs === 0) return '0s';
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${remSecs}s`;
  if (mins > 0) return remSecs > 0 ? `${mins}m ${remSecs}s` : `${mins}m`;
  return `${remSecs}s`;
}

interface AdminDashboardProps {
  onBackToApp: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToApp }) => {
  const { user, isLoadingAuth } = useAuth();
  const [snapshot, setSnapshot] = useState<AdminKpiSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);

  const loadKpis = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAdminKpi();
      setStatusCode(res.status);
      if (res.data) {
        setSnapshot(res.data);
      } else {
        setSnapshot(null);
        setErrorMsg(res.error || 'Could not load KPI dashboard.');
      }
    } catch {
      setErrorMsg('Network error loading KPI data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoadingAuth) {
      void loadKpis();
    }
  }, [isLoadingAuth, user, loadKpis]);

  const maxSecondsInWeek = Math.max(
    60,
    ...(snapshot?.last7Days.map((d) => d.cloudSeconds ?? d.cloudMinutes * 60) || [60])
  );

  const handleExportKpiCsv = () => {
    if (!snapshot) return;
    const rows = [
      ['Date (UTC)', 'Cloud Seconds', 'Formatted Duration', 'Est Cost (USD)', 'Active Users', 'Sessions', 'Cards Saved'],
      ...snapshot.last7Days.map((d) => {
        const secs = d.cloudSeconds ?? d.cloudMinutes * 60;
        return [
          d.date,
          String(secs),
          formatPreciseDuration(secs),
          d.costUsd.toFixed(3),
          String(d.dauTotal),
          String(d.sessions),
          String(d.cardsSaved)
        ];
      })
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `klar-kpi-${snapshot.today.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      {/* Minimal Manni Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToApp}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to klar</span>
          </button>

          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F0FDFA] text-[#0F766E] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin KPIs</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 pt-8 pb-20 space-y-8">
        {/* Hero */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#526077]">
              klar product &amp; cost overview
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221] tracking-tight">
              Live KPI dashboard
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {snapshot && (
              <button
                type="button"
                onClick={handleExportKpiCsv}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-sm font-semibold transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Save CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadKpis()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {/* Auth / Access Denied State */}
        {!isLoading && errorMsg && (
          <div className="bg-[#F4F6F9] rounded-3xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-white mx-auto flex items-center justify-center shadow-sm">
              <Lock className="w-5 h-5 text-[#2563EB]" />
            </div>
            <div className="space-y-1">
              <p className="font-display font-bold text-lg text-[#0B1221]">
                {statusCode === 401 ? 'Sign in as admin' : 'Admin access required'}
              </p>
              <p className="text-sm text-[#526077] max-w-md mx-auto">{errorMsg}</p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        )}

        {/* Live KPI Cards */}
        {snapshot && (
          <>
            {!snapshot.redisConfigured && (
              <div className="bg-[#FEF3C7] text-[#B45309] px-4 py-3 rounded-2xl text-xs font-medium">
                Upstash Redis is not connected in Vercel Storage yet—connect it to start recording
                live daily metrics.
              </div>
            )}

            {/* Today's Cloud Spend & Pool Card */}
            <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                  Today&apos;s cloud spend ({snapshot.today.date} UTC)
                </span>
                <span className="text-xs font-semibold tabular-nums text-[#526077]">
                  {snapshot.today.capUsedPct}% of daily cap
                </span>
              </div>

              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="text-4xl sm:text-5xl font-display font-extrabold tabular-nums text-[#0B1221]">
                  ${snapshot.today.estimatedCostUsd.toFixed(2)}
                </span>
                <span className="text-sm font-medium text-[#526077] tabular-nums">
                  of ${snapshot.today.dailyCapUsd.toFixed(2)} daily cap (
                  {formatPreciseDuration(snapshot.today.cloudSeconds)} streamed)
                </span>
              </div>

              <div className="w-full h-2 bg-[#DCE3EC] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    snapshot.today.capUsedPct >= 90
                      ? 'bg-[#BE123C]'
                      : snapshot.today.capUsedPct >= 70
                      ? 'bg-amber-500'
                      : 'bg-[#2563EB]'
                  }`}
                  style={{ width: `${Math.min(100, snapshot.today.capUsedPct)}%` }}
                />
              </div>
            </section>

            {/* 4 Core KPI Metric Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#F4F6F9] rounded-3xl p-5 flex flex-col justify-between min-h-[132px]">
                <div className="flex items-center justify-between text-[#526077]">
                  <span className="text-xs font-semibold uppercase tracking-wider">Active users</span>
                  <Users className="w-4 h-4 text-[#2563EB]" />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-display font-extrabold tabular-nums text-[#0B1221]">
                    {snapshot.today.dauTotal}
                  </div>
                  <div className="text-xs text-[#7C8BA1] mt-1 tabular-nums">
                    {snapshot.today.dauUsers} signed-in · {snapshot.today.dauGuests} guests
                  </div>
                </div>
              </div>

              <div className="bg-[#F4F6F9] rounded-3xl p-5 flex flex-col justify-between min-h-[132px]">
                <div className="flex items-center justify-between text-[#526077]">
                  <span className="text-xs font-semibold uppercase tracking-wider">Sessions</span>
                  <Mic className="w-4 h-4 text-[#0D9488]" />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-display font-extrabold tabular-nums text-[#0B1221]">
                    {snapshot.today.sessionsStarted + snapshot.today.localSessions}
                  </div>
                  <div className="text-xs text-[#7C8BA1] mt-1 tabular-nums">
                    {snapshot.today.sessionsStarted} cloud · {snapshot.today.localSessions} local
                  </div>
                </div>
              </div>

              <div className="bg-[#F4F6F9] rounded-3xl p-5 flex flex-col justify-between min-h-[132px]">
                <div className="flex items-center justify-between text-[#526077]">
                  <span className="text-xs font-semibold uppercase tracking-wider">Flashcards</span>
                  <BookOpen className="w-4 h-4 text-[#2563EB]" />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-display font-extrabold tabular-nums text-[#0B1221]">
                    {snapshot.today.cardsSaved}
                  </div>
                  <div className="text-xs text-[#7C8BA1] mt-1 tabular-nums">
                    saved · {snapshot.today.cardsReviewed} reviewed
                  </div>
                </div>
              </div>

              <div className="bg-[#F4F6F9] rounded-3xl p-5 flex flex-col justify-between min-h-[132px]">
                <div className="flex items-center justify-between text-[#526077]">
                  <span className="text-xs font-semibold uppercase tracking-wider">Class rooms</span>
                  <Radio className="w-4 h-4 text-[#0D9488]" />
                </div>
                <div className="mt-3">
                  <div className="text-3xl font-display font-extrabold tabular-nums text-[#0B1221]">
                    {snapshot.today.roomsHosted}
                  </div>
                  <div className="text-xs text-[#7C8BA1] mt-1 tabular-nums">
                    hosted · {snapshot.today.roomsJoined} student joins
                  </div>
                </div>
              </div>
            </section>

            {/* 7-Day Activity Bar Chart */}
            <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-[#0B1221]">
                    Last 7 days (Cloud minutes)
                  </h2>
                  <p className="text-xs text-[#526077]">
                    Silence auto-pauses today: <strong className="tabular-nums">{snapshot.today.silencePauses}</strong> ·
                    Quota hits today: <strong className="tabular-nums">{snapshot.today.limitHits}</strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2.5 items-end h-36 pt-2">
                {snapshot.last7Days.map((day) => {
                  const daySecs = day.cloudSeconds ?? day.cloudMinutes * 60;
                  const pct = Math.max(6, Math.round((daySecs / maxSecondsInWeek) * 100));
                  const shortLabel = day.date.slice(5);
                  return (
                    <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[11px] font-semibold tabular-nums text-[#526077]">
                        {formatPreciseDuration(daySecs)}
                      </span>
                      <div className="w-full max-w-[36px] bg-[#E2E8F0] rounded-xl h-24 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-[#2563EB] rounded-xl transition-all"
                          style={{ height: `${daySecs > 0 ? pct : 4}%` }}
                          title={`${day.date}: ${formatPreciseDuration(daySecs)} ($${day.costUsd.toFixed(3)}), ${day.dauTotal} users, ${day.cardsSaved} cards`}
                        />
                      </div>
                      <span className="text-[11px] font-medium tabular-nums text-[#7C8BA1]">
                        {shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Top Signed-In Users Today */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077] px-1">
                Signed-in usage today
              </h2>
              <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2">
                {snapshot.topUsersToday.length === 0 ? (
                  <div className="bg-white rounded-2xl px-4 py-6 text-center text-xs text-[#7C8BA1]">
                    No signed-in cloud sessions recorded yet today.
                  </div>
                ) : (
                  snapshot.topUsersToday.map((u) => (
                    <div
                      key={u.email}
                      className="bg-white rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                    >
                      <span className="text-sm font-semibold text-[#0B1221] truncate">
                        {u.email}
                      </span>
                      <div className="flex items-center gap-3 shrink-0 tabular-nums text-xs">
                        <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold">
                          {formatPreciseDuration(u.seconds ?? u.minutes * 60)}
                        </span>
                        <span className="text-[#526077] font-medium">
                          ${u.estCostUsd.toFixed(3)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </main>

      <AuthModal
        isOpen={showAuthModal}
        user={user}
        onClose={() => setShowAuthModal(false)}
      />
    </div>
  );
};

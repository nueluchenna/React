"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Database,
  ExternalLink,
  ScanSearch,
  Trash2,
} from "lucide-react";
import {
  clearAnalyticsEvents,
  computeAnalyticsSummary,
  loadAnalyticsEvents,
  type AnalyticsSummary,
} from "@/lib/analytics";
import { formatMoney } from "@/lib/pipeline/verdict";
import { DEFAULT_PROFILE, loadUserProfile } from "@/lib/storage";
import type { MarketplaceId, UserProfile, VerdictKind } from "@/lib/types";

interface ServerStatus {
  mode: "mock" | "hybrid" | "live";
  providers: {
    gemini: boolean;
    ebay: boolean;
    serper: boolean;
  };
  cache: {
    size: number;
    hits: number;
    misses: number;
  };
}

const VERDICT_META: Record<
  VerdictKind,
  { label: string; barColor: string; pill: string }
> = {
  walk_away: {
    label: "Walk away (saved money)",
    barColor: "bg-[#BE123C]",
    pill: "bg-[#FEE2E2] text-[#BE123C]",
  },
  buy_here: {
    label: "Solid deal in-store",
    barColor: "bg-[#0D9488]",
    pill: "bg-[#F0FDFA] text-[#0F766E]",
  },
  fair_deal: {
    label: "Fair in-store price",
    barColor: "bg-[#D97706]",
    pill: "bg-[#FEF3C7] text-[#B45309]",
  },
  reference_only: {
    label: "Market snapshot only",
    barColor: "bg-[#2563EB]",
    pill: "bg-[#EFF6FF] text-[#1D4ED8]",
  },
};

const SOURCE_LABELS: Record<MarketplaceId, string> = {
  google_shopping: "Google Shopping",
  idealo: "Idealo",
  ebay: "eBay",
  vinted: "Vinted",
  kleinanzeigen: "Kleinanzeigen",
};

export default function AnalyticsPage() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [summary, setSummary] = useState<AnalyticsSummary>(() =>
    computeAnalyticsSummary([])
  );
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);

  useEffect(() => {
    setProfile(loadUserProfile());
    setSummary(computeAnalyticsSummary(loadAnalyticsEvents()));

    fetch("/api/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerStatus | null) => {
        if (data) setServerStatus(data);
      })
      .catch(() => {
        // Ignore offline status fetch error
      });
  }, []);

  const handleReset = () => {
    clearAnalyticsEvents();
    setSummary(computeAnalyticsSummary([]));
  };

  const totalVerdicts = Object.values(summary.verdictBreakdown).reduce(
    (acc, n) => acc + n,
    0
  );

  const sourceEntries = Object.entries(summary.sourceClicks).sort(
    (a, b) => (b[1] ?? 0) - (a[1] ?? 0)
  ) as [MarketplaceId, number][];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <header className="space-y-3">
        <p className="text-sm font-medium text-[#526077]">
          Savings telemetry & observability
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1221] tracking-tight">
          Analytics & Savings
        </h1>
        <div className="flex items-center gap-2.5 flex-wrap pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition"
          >
            <ScanSearch className="w-4 h-4" />
            <span>Run a price check</span>
          </Link>
          {summary.recentEvents.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] font-semibold text-sm transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset local metrics</span>
            </button>
          )}
        </div>
      </header>

      {/* KPI Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Savings Found
          </p>
          <p className="font-display text-3xl font-extrabold text-[#0D9488] tabular-nums">
            {formatMoney(summary.totalSavingsFound, profile.currency)}
          </p>
          <p className="text-xs text-[#7C8BA1]">vs. in-store tags</p>
        </div>

        <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Price Checks
          </p>
          <p className="font-display text-3xl font-extrabold text-[#0B1221] tabular-nums">
            {summary.totalChecks}
          </p>
          <p className="text-xs text-[#7C8BA1]">completed scans</p>
        </div>

        <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Avg Latency
          </p>
          <p className="font-display text-3xl font-extrabold text-[#0B1221] tabular-nums">
            {summary.averageLatencyMs > 0
              ? `${(summary.averageLatencyMs / 1000).toFixed(2)}s`
              : "—"}
          </p>
          <p className="text-xs text-[#7C8BA1]">full pipeline</p>
        </div>

        <div className="bg-[#F4F6F9] rounded-3xl p-5 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Outbound Clicks
          </p>
          <p className="font-display text-3xl font-extrabold text-[#2563EB] tabular-nums">
            {summary.totalOutboundClicks}
          </p>
          <p className="text-xs text-[#7C8BA1]">offers & deep links</p>
        </div>
      </section>

      {/* Verdict Breakdown & Marketplace Clicks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Verdict Breakdown
            </h2>
            <BarChart3 className="w-4 h-4 text-[#7C8BA1]" />
          </div>

          {totalVerdicts === 0 ? (
            <p className="text-sm text-[#7C8BA1]">
              Run a price check to populate verdict distribution.
            </p>
          ) : (
            <div className="space-y-3">
              {(Object.keys(VERDICT_META) as VerdictKind[]).map((kind) => {
                const count = summary.verdictBreakdown[kind];
                const pct =
                  totalVerdicts > 0
                    ? Math.round((count / totalVerdicts) * 100)
                    : 0;
                const meta = VERDICT_META[kind];
                return (
                  <div key={kind} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0B1221]">
                        {meta.label}
                      </span>
                      <span className="font-semibold text-[#526077] tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white overflow-hidden">
                      <div
                        className={`h-full rounded-full ${meta.barColor} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Marketplace Click-Throughs
            </h2>
            <ExternalLink className="w-4 h-4 text-[#7C8BA1]" />
          </div>

          {sourceEntries.length === 0 ? (
            <p className="text-sm text-[#7C8BA1]">
              Click any verified offer or pre-filtered deep link to track
              marketplace engagement.
            </p>
          ) : (
            <div className="space-y-2">
              {sourceEntries.map(([source, count]) => (
                <div
                  key={source}
                  className="bg-white rounded-2xl px-4 py-3 flex items-center justify-between shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                >
                  <span className="text-sm font-semibold text-[#0B1221]">
                    {SOURCE_LABELS[source] ?? source}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold tabular-nums">
                    {count} {count === 1 ? "click" : "clicks"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Backend Providers, Cache & Vercel Observability */}
      <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#526077]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Live Runtime & Observability
            </h2>
          </div>
          {serverStatus && (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white text-[#0B1221] capitalize">
              Mode: {serverStatus.mode}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            {
              name: "Gemini 2.5 Flash",
              role: "Vision & entity resolution",
              active: serverStatus?.providers.gemini ?? false,
            },
            {
              name: "eBay Browse API",
              role: "Live secondhand inventory",
              active: serverStatus?.providers.ebay ?? false,
            },
            {
              name: "Serper Shopping & Site",
              role: "Google Shopping, Vinted, Kleinanzeigen",
              active: serverStatus?.providers.serper ?? false,
            },
          ].map((provider) => (
            <div
              key={provider.name}
              className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#0B1221]">
                  {provider.name}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    provider.active
                      ? "bg-[#F0FDFA] text-[#0F766E]"
                      : "bg-[#EBF0F5] text-[#526077]"
                  }`}
                >
                  {provider.active ? "Live" : "Mock"}
                </span>
              </div>
              <p className="text-xs text-[#7C8BA1]">{provider.role}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-4 flex-wrap text-xs">
          <div className="flex items-center gap-2 text-[#0B1221] font-semibold">
            <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
            <span>
              Vercel Web Analytics, Speed Insights & Custom Metrics wired
            </span>
          </div>
          {serverStatus && (
            <span className="text-[#526077] tabular-nums">
              Server Cache: {serverStatus.cache.size} entries ·{" "}
              {serverStatus.cache.hits} hits / {serverStatus.cache.misses}{" "}
              misses
            </span>
          )}
        </div>
      </section>

      {/* Recent Event Stream */}
      <section className="bg-[#F4F6F9] rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#526077]" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Recent Telemetry Events
          </h2>
        </div>

        {summary.recentEvents.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#7C8BA1]">
            No events recorded yet. Every scan, verdict, barcode scan, and
            marketplace click is tracked here and sent to Vercel Analytics.
          </div>
        ) : (
          <div className="space-y-2">
            {summary.recentEvents.map((ev) => (
              <div
                key={ev.id}
                className="bg-white rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-3 flex-wrap text-xs"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EBF0F5] text-[#0B1221] font-semibold">
                    {ev.name}
                  </span>
                  <span className="text-[#526077] tabular-nums">
                    {Object.entries(ev.props)
                      .map(([k, v]) => `${k}=${v}`)
                      .join(" · ")}
                  </span>
                </div>
                <span className="text-[#7C8BA1] tabular-nums">
                  {new Date(ev.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

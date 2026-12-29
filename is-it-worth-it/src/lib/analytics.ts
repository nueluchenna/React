"use client";

import { track } from "@vercel/analytics";
import type { MarketplaceId, VerdictKind } from "@/lib/types";

const ANALYTICS_KEY = "iiwi_analytics_events_v1";
const MAX_STORED_EVENTS = 250;

export type AnalyticsEventName =
  | "price_check_started"
  | "verdict_received"
  | "listing_clicked"
  | "deeplink_clicked"
  | "barcode_scanned"
  | "profile_updated";

export interface StoredAnalyticsEvent {
  id: string;
  name: AnalyticsEventName;
  timestamp: string;
  props: Record<string, string | number | boolean>;
}

export interface AnalyticsSummary {
  totalChecks: number;
  totalOutboundClicks: number;
  totalSavingsFound: number;
  averageLatencyMs: number;
  verdictBreakdown: Record<VerdictKind, number>;
  sourceClicks: Partial<Record<MarketplaceId, number>>;
  inputMethodBreakdown: Record<"text" | "vision" | "barcode", number>;
  recentEvents: StoredAnalyticsEvent[];
}

export function trackEvent(
  name: AnalyticsEventName,
  props: Record<string, string | number | boolean> = {}
): void {
  // 1. Send to Vercel Web Analytics (safe no-op if not deployed / blocked)
  try {
    track(name, props);
  } catch {
    // Ignore client ad-blocker or SSR issues
  }

  // 2. Persist locally for the in-app Savings & Analytics dashboard
  if (typeof window === "undefined") return;
  try {
    const existing = loadAnalyticsEvents();
    const next: StoredAnalyticsEvent[] = [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        timestamp: new Date().toISOString(),
        props,
      },
      ...existing,
    ].slice(0, MAX_STORED_EVENTS);
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAnalyticsEvents(): StoredAnalyticsEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAnalyticsEvent[]) : [];
  } catch {
    return [];
  }
}

export function clearAnalyticsEvents(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(ANALYTICS_KEY);
  }
}

export function computeAnalyticsSummary(
  events: StoredAnalyticsEvent[]
): AnalyticsSummary {
  const verdictBreakdown: Record<VerdictKind, number> = {
    walk_away: 0,
    buy_here: 0,
    fair_deal: 0,
    reference_only: 0,
  };
  const sourceClicks: Partial<Record<MarketplaceId, number>> = {};
  const inputMethodBreakdown: Record<"text" | "vision" | "barcode", number> = {
    text: 0,
    vision: 0,
    barcode: 0,
  };

  let totalChecks = 0;
  let totalOutboundClicks = 0;
  let totalSavingsFound = 0;
  let latencySum = 0;
  let latencyCount = 0;

  for (const ev of events) {
    if (ev.name === "verdict_received") {
      totalChecks += 1;
      const kind = ev.props.verdict as VerdictKind | undefined;
      if (kind && kind in verdictBreakdown) {
        verdictBreakdown[kind] += 1;
      }
      const savings = Number(ev.props.bestSavings ?? 0);
      if (Number.isFinite(savings) && savings > 0) {
        totalSavingsFound += savings;
      }
      const latency = Number(ev.props.latencyMs ?? 0);
      if (Number.isFinite(latency) && latency > 0) {
        latencySum += latency;
        latencyCount += 1;
      }
      const matchedBy = ev.props.matchedBy as
        | "text"
        | "vision"
        | "barcode"
        | undefined;
      if (matchedBy && matchedBy in inputMethodBreakdown) {
        inputMethodBreakdown[matchedBy] += 1;
      }
    }

    if (ev.name === "listing_clicked" || ev.name === "deeplink_clicked") {
      totalOutboundClicks += 1;
      const source = ev.props.source as MarketplaceId | undefined;
      if (source) {
        sourceClicks[source] = (sourceClicks[source] ?? 0) + 1;
      }
    }
  }

  return {
    totalChecks,
    totalOutboundClicks,
    totalSavingsFound: Math.round(totalSavingsFound * 100) / 100,
    averageLatencyMs:
      latencyCount > 0 ? Math.round(latencySum / latencyCount) : 0,
    verdictBreakdown,
    sourceClicks,
    inputMethodBreakdown,
    recentEvents: events.slice(0, 15),
  };
}

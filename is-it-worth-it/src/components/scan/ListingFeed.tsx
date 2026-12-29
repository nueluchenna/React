"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import type {
  DeepLink,
  MarketplaceId,
  RankedListing,
  SourceUpdatePayload,
} from "@/lib/types";
import { trackEvent } from "@/lib/analytics";
import { formatMoney } from "@/lib/pipeline/verdict";

interface ListingFeedProps {
  sources: Partial<Record<MarketplaceId, SourceUpdatePayload>>;
  expectedSources: { id: MarketplaceId; label: string }[];
  deepLinks: DeepLink[];
  isChecking: boolean;
  currency: "EUR" | "GBP" | "USD";
}

type FeedTab = "all" | "new" | "used" | "filtered";

const CONDITION_LABELS: Record<RankedListing["condition"], string> = {
  new: "New",
  new_with_tags: "New w/ tags",
  like_new: "Like new",
  very_good: "Very good",
  good: "Good",
  fair: "Fair",
};

export function ListingFeed({
  sources,
  expectedSources,
  deepLinks,
  isChecking,
  currency,
}: ListingFeedProps) {
  const [tab, setTab] = useState<FeedTab>("all");

  const allListings: RankedListing[] = Object.values(sources)
    .filter((s): s is SourceUpdatePayload => Boolean(s))
    .flatMap((s) => s.listings);

  const validListings = allListings
    .filter((l) => !l.filteredOut)
    .sort((a, b) => a.totalLandedCost - b.totalLandedCost);

  const newListings = validListings.filter((l) => l.type === "new");
  const usedListings = validListings.filter((l) => l.type === "used");
  const filteredListings = allListings.filter((l) => l.filteredOut);

  const displayed =
    tab === "new"
      ? newListings
      : tab === "used"
        ? usedListings
        : tab === "filtered"
          ? filteredListings
          : validListings;

  return (
    <div className="space-y-6">
      {/* Live Source Stream Status Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {expectedSources.map((src) => {
          const update = sources[src.id];
          return (
            <span
              key={src.id}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums transition ${
                update
                  ? "bg-[#EBF0F5] text-[#0B1221]"
                  : "bg-[#F4F6F9] text-[#7C8BA1]"
              }`}
            >
              {update ? (
                <Check className="w-3.5 h-3.5 text-[#0D9488]" />
              ) : isChecking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
              ) : null}
              <span>{src.label}</span>
              {update && (
                <span className="text-[#526077] font-medium">
                  {update.latencyMs}ms
                </span>
              )}
            </span>
          );
        })}
      </div>

      {/* Listings Feed Container */}
      <section className="bg-[#F4F6F9] rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: `All Verified (${validListings.length})` },
                { id: "new", label: `New (${newListings.length})` },
                { id: "used", label: `Used (${usedListings.length})` },
                {
                  id: "filtered",
                  label: `Filtered Out (${filteredListings.length})`,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer tabular-nums ${
                  tab === item.id
                    ? "bg-[#0B1221] text-white"
                    : "bg-white text-[#526077] hover:text-[#0B1221]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526077]">
            <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
            Ranked by total landed cost
          </span>
        </div>

        {/* Feed Rows */}
        {displayed.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-sm text-[#7C8BA1]">
            {isChecking
              ? "Streaming listings from marketplaces..."
              : tab === "filtered"
                ? "No junk, accessory, or placeholder listings needed to be filtered."
                : "No listings in this category yet."}
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayed.map((listing) => (
              <div
                key={listing.id}
                className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        listing.type === "new"
                          ? "bg-[#EFF6FF] text-[#1D4ED8]"
                          : "bg-[#F0FDFA] text-[#0F766E]"
                      }`}
                    >
                      {listing.sourceLabel}
                    </span>
                    <span className="text-xs font-medium text-[#526077]">
                      {CONDITION_LABELS[listing.condition]}
                    </span>
                    {listing.size && (
                      <span className="text-xs font-medium text-[#7C8BA1] tabular-nums">
                        · Size {listing.size}
                      </span>
                    )}
                    {listing.postedAgo && (
                      <span className="text-xs text-[#7C8BA1]">
                        · {listing.postedAgo}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-[#0B1221] truncate">
                    {listing.title}
                  </p>

                  <p className="text-xs text-[#526077] tabular-nums">
                    {listing.seller} · Item{" "}
                    {formatMoney(listing.price, currency)}
                    {listing.shipping > 0
                      ? ` + ${formatMoney(listing.shipping, currency)} ship`
                      : " · Free shipping"}
                    {listing.buyerFee > 0
                      ? ` + ${formatMoney(listing.buyerFee, currency)} buyer fee`
                      : ""}
                  </p>

                  {listing.filteredOut && listing.filterReasons.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                      {listing.filterReasons.map((reason) => (
                        <span
                          key={reason}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEE2E2] text-[#BE123C]"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <div className="text-left sm:text-right">
                    <p
                      className={`font-display text-xl font-extrabold tabular-nums ${
                        listing.filteredOut
                          ? "text-[#7C8BA1] line-through"
                          : "text-[#0B1221]"
                      }`}
                    >
                      {formatMoney(listing.totalLandedCost, currency)}
                    </p>
                    <p className="text-[11px] text-[#7C8BA1]">Total landed</p>
                  </div>

                  <a
                    href={listing.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackEvent("listing_clicked", {
                        source: listing.source,
                        type: listing.type,
                        placement: "feed_row",
                      })
                    }
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-xs transition"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pre-Filtered Smart Deep Links (Always-available legal fallback) */}
      {deepLinks.length > 0 && (
        <section className="bg-[#F4F6F9] rounded-3xl p-5 space-y-3">
          <div className="space-y-0.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Direct Pre-Filtered Searches
            </h3>
            <p className="text-xs text-[#7C8BA1]">
              Jump straight into live results sorted lowest-first with your
              size applied.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {deepLinks.map((link) => (
              <a
                key={link.source}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackEvent("deeplink_clicked", {
                    source: link.source,
                    type: link.type,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition"
              >
                <span>{link.label}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#526077]" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

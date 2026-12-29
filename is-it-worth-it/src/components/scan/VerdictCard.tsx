"use client";

import {
  ArrowUpRight,
  CheckCircle2,
  Info,
  Scale,
  TrendingDown,
} from "lucide-react";
import type { Verdict } from "@/lib/types";
import { trackEvent } from "@/lib/analytics";
import { formatMoney } from "@/lib/pipeline/verdict";

interface VerdictCardProps {
  verdict: Verdict;
}

export function VerdictCard({ verdict }: VerdictCardProps) {
  const badgeConfig = {
    walk_away: {
      label: "Walk away · Buy online",
      bg: "bg-[#FEE2E2]",
      text: "text-[#BE123C]",
      Icon: TrendingDown,
    },
    buy_here: {
      label: "Solid deal · Buy in-store",
      bg: "bg-[#F0FDFA]",
      text: "text-[#0F766E]",
      Icon: CheckCircle2,
    },
    fair_deal: {
      label: "Fair in-store price",
      bg: "bg-[#FEF3C7]",
      text: "text-[#B45309]",
      Icon: Scale,
    },
    reference_only: {
      label: "Market snapshot",
      bg: "bg-[#EFF6FF]",
      text: "text-[#1D4ED8]",
      Icon: Info,
    },
  }[verdict.kind];

  const BadgeIcon = badgeConfig.Icon;

  return (
    <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-5">
      {/* Verdict Header */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold ${badgeConfig.bg} ${badgeConfig.text}`}
          >
            <BadgeIcon className="w-3.5 h-3.5" />
            {badgeConfig.label}
          </span>
          {verdict.inStorePrice !== null && (
            <span className="text-xs font-semibold text-[#526077] tabular-nums">
              In-store tag:{" "}
              <span className="text-[#0B1221]">
                {formatMoney(verdict.inStorePrice, verdict.currency)}
              </span>
            </span>
          )}
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1221] tabular-nums">
          {verdict.headline}
        </h2>
        <p className="text-sm text-[#526077] leading-relaxed">
          {verdict.subheadline}
        </p>
      </div>

      {/* Cheapest New vs. Cheapest Used Split */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Cheapest New */}
        <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Cheapest New Online
              </span>
              {verdict.savingsVsNew !== null && verdict.savingsVsNew > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F0FDFA] text-[#0F766E] tabular-nums">
                  Save {formatMoney(verdict.savingsVsNew, verdict.currency)}
                </span>
              )}
            </div>

            {verdict.bestNew ? (
              <>
                <p className="font-display text-3xl font-extrabold text-[#0B1221] tabular-nums pt-1">
                  {formatMoney(
                    verdict.bestNew.totalLandedCost,
                    verdict.currency
                  )}
                </p>
                <p className="text-xs text-[#526077] tabular-nums">
                  {formatMoney(verdict.bestNew.price, verdict.currency)} +{" "}
                  {verdict.bestNew.shipping === 0
                    ? "free shipping"
                    : `${formatMoney(verdict.bestNew.shipping, verdict.currency)} shipping`}
                </p>
                <p className="text-sm font-semibold text-[#0B1221] pt-1">
                  {verdict.bestNew.seller}{" "}
                  <span className="font-normal text-[#7C8BA1]">
                    via {verdict.bestNew.sourceLabel}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-sm text-[#7C8BA1] pt-2">
                No verified new listings matched your size.
              </p>
            )}
          </div>

          {verdict.bestNew && (
            <a
              href={verdict.bestNew.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent("listing_clicked", {
                  source: verdict.bestNew!.source,
                  type: "new",
                  placement: "verdict_card",
                })
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-xs transition"
            >
              <span>View offer</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Cheapest Used */}
        <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Cheapest Used Online
              </span>
              {verdict.savingsVsUsed !== null && verdict.savingsVsUsed > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] tabular-nums">
                  Save {formatMoney(verdict.savingsVsUsed, verdict.currency)}
                </span>
              )}
            </div>

            {verdict.bestUsed ? (
              <>
                <p className="font-display text-3xl font-extrabold text-[#0B1221] tabular-nums pt-1">
                  {formatMoney(
                    verdict.bestUsed.totalLandedCost,
                    verdict.currency
                  )}
                </p>
                <p className="text-xs text-[#526077] tabular-nums">
                  {formatMoney(verdict.bestUsed.price, verdict.currency)} +{" "}
                  {formatMoney(verdict.bestUsed.shipping, verdict.currency)}{" "}
                  ship
                  {verdict.bestUsed.buyerFee > 0
                    ? ` + ${formatMoney(verdict.bestUsed.buyerFee, verdict.currency)} fee`
                    : ""}
                </p>
                <p className="text-sm font-semibold text-[#0B1221] pt-1">
                  {verdict.bestUsed.sourceLabel}{" "}
                  <span className="font-normal text-[#7C8BA1] capitalize">
                    · {verdict.bestUsed.condition.replace(/_/g, " ")}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-sm text-[#7C8BA1] pt-2">
                No verified secondhand listings matched your size.
              </p>
            )}
          </div>

          {verdict.bestUsed && (
            <a
              href={verdict.bestUsed.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackEvent("listing_clicked", {
                  source: verdict.bestUsed!.source,
                  type: "used",
                  placement: "verdict_card",
                })
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition"
            >
              <span>Open on {verdict.bestUsed.sourceLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

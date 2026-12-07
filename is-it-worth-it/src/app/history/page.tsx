"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ScanSearch, Trash2 } from "lucide-react";
import {
  clearScanHistory,
  deleteScanHistoryEntry,
  loadScanHistory,
} from "@/lib/storage";
import { formatMoney } from "@/lib/pipeline/verdict";
import type { ScanHistoryEntry } from "@/lib/types";

export default function HistoryPage() {
  const [entries, setEntries] = useState<ScanHistoryEntry[]>([]);

  useEffect(() => {
    setEntries(loadScanHistory());
  }, []);

  const handleDelete = (id: string) => {
    setEntries(deleteScanHistoryEntry(id));
  };

  const handleClear = () => {
    clearScanHistory();
    setEntries([]);
  };

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="text-sm font-medium text-[#526077]">Saved checks</p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1221] tracking-tight">
          Scan History
        </h1>
        <div className="flex items-center gap-2.5 flex-wrap pt-1">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition"
          >
            <ScanSearch className="w-4 h-4" />
            <span>New price check</span>
          </Link>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] font-semibold text-sm transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear history</span>
            </button>
          )}
        </div>
      </header>

      {entries.length === 0 ? (
        <section className="bg-[#F4F6F9] rounded-3xl p-8 text-center space-y-3">
          <p className="font-display text-lg font-bold text-[#0B1221]">
            No checks saved yet
          </p>
          <p className="text-sm text-[#526077] max-w-md mx-auto">
            Run a price check on the Check tab and your verdicts will appear
            here automatically for quick comparison later.
          </p>
        </section>
      ) : (
        <section className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2.5">
          {entries.map((entry) => {
            const pillStyle =
              entry.verdict.kind === "walk_away"
                ? "bg-[#FEE2E2] text-[#BE123C]"
                : entry.verdict.kind === "buy_here"
                  ? "bg-[#F0FDFA] text-[#0F766E]"
                  : entry.verdict.kind === "fair_deal"
                    ? "bg-[#FEF3C7] text-[#B45309]"
                    : "bg-[#EFF6FF] text-[#1D4ED8]";

            return (
              <article
                key={entry.id}
                className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-3 py-0.5 rounded-full text-xs font-semibold tabular-nums ${pillStyle}`}
                      >
                        {entry.verdict.headline}
                      </span>
                      <span className="text-xs text-[#7C8BA1] tabular-nums">
                        {new Date(entry.createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-[#0B1221] truncate">
                      {entry.product.canonicalName}
                    </h2>
                    <p className="text-xs text-[#526077] tabular-nums">
                      {entry.verdict.inStorePrice !== null
                        ? `Store: ${formatMoney(entry.verdict.inStorePrice, entry.verdict.currency)} · `
                        : ""}
                      {entry.verdict.bestNew
                        ? `New: ${formatMoney(entry.verdict.bestNew.totalLandedCost, entry.verdict.currency)}`
                        : "New: —"}
                      {" · "}
                      {entry.verdict.bestUsed
                        ? `Used: ${formatMoney(entry.verdict.bestUsed.totalLandedCost, entry.verdict.currency)}`
                        : "Used: —"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id)}
                    aria-label="Delete check"
                    className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#FEE2E2] text-[#7C8BA1] hover:text-[#BE123C] flex items-center justify-center shrink-0 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {entry.deepLinks.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {entry.deepLinks.slice(0, 4).map((link) => (
                      <a
                        key={link.source}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F4F6F9] hover:bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] transition"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="w-3 h-3 text-[#526077]" />
                      </a>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

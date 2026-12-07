"use client";

import { CheckCircle2, ScanBarcode, Sparkles, Type } from "lucide-react";
import type { IdentifiedProduct } from "@/lib/types";
import { formatMoney } from "@/lib/pipeline/verdict";

interface IdentifiedBannerProps {
  product: IdentifiedProduct;
  latencyMs: number;
  currency: "EUR" | "GBP" | "USD";
}

export function IdentifiedBanner({
  product,
  latencyMs,
  currency,
}: IdentifiedBannerProps) {
  const MatchIcon =
    product.matchedBy === "barcode"
      ? ScanBarcode
      : product.matchedBy === "vision"
        ? Sparkles
        : Type;

  const matchLabel =
    product.matchedBy === "barcode"
      ? "Article / EAN match"
      : product.matchedBy === "vision"
        ? "Visual match"
        : "Query resolved";

  return (
    <section className="bg-[#F4F6F9] rounded-3xl p-5 space-y-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#1D4ED8]">
              <MatchIcon className="w-3.5 h-3.5" />
              {matchLabel}
            </span>
            {product.articleCode && (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-white text-[#0B1221] tabular-nums">
                Code: {product.articleCode}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#526077] tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488]" />
              {Math.round(product.confidence * 100)}% match · {latencyMs}ms
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B1221]">
            {product.canonicalName}
          </h2>
          <p className="text-sm text-[#526077]">
            {product.colorway}
            {product.material ? ` · ${product.material}` : ""} · Typical retail{" "}
            <span className="font-semibold text-[#0B1221] tabular-nums">
              {formatMoney(product.retailRrp, currency)}
            </span>
          </p>
        </div>
      </div>

      {product.candidates.length > 1 && (
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <span className="text-xs font-semibold text-[#7C8BA1]">
            Also considered:
          </span>
          {product.candidates.slice(1).map((cand) => (
            <span
              key={cand}
              className="px-3 py-1 rounded-full bg-white text-xs font-medium text-[#526077]"
            >
              {cand}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

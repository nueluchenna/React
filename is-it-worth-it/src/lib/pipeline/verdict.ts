import type { RankedListing, Verdict } from "@/lib/types";
import { computeMedian, roundCurrency } from "@/lib/pipeline/filter";

export function formatMoney(
  amount: number,
  currency: "EUR" | "GBP" | "USD" = "EUR"
): string {
  const symbol = currency === "GBP" ? "£" : currency === "USD" ? "$" : "€";
  const formatted = Number.isInteger(amount)
    ? amount.toString()
    : amount.toFixed(2);
  return `${symbol}${formatted}`;
}

export function computeVerdict(
  validListings: RankedListing[],
  inStorePrice: number | null | undefined,
  currency: "EUR" | "GBP" | "USD" = "EUR"
): Verdict {
  const newListings = validListings
    .filter((l) => l.type === "new")
    .sort((a, b) => a.totalLandedCost - b.totalLandedCost);
  const usedListings = validListings
    .filter((l) => l.type === "used")
    .sort((a, b) => a.totalLandedCost - b.totalLandedCost);

  const bestNew = newListings[0] ?? null;
  const bestUsed = usedListings[0] ?? null;
  const bestOverall =
    [bestNew, bestUsed]
      .filter((x): x is RankedListing => x !== null)
      .sort((a, b) => a.totalLandedCost - b.totalLandedCost)[0] ?? null;

  const marketMedianNew = computeMedian(
    newListings.map((l) => l.totalLandedCost)
  );
  const marketMedianUsed = computeMedian(
    usedListings.map((l) => l.totalLandedCost)
  );

  const storePrice =
    typeof inStorePrice === "number" && inStorePrice > 0 ? inStorePrice : null;

  if (storePrice === null || !bestOverall) {
    return {
      kind: "reference_only",
      headline: bestOverall
        ? `Best online from ${formatMoney(bestOverall.totalLandedCost, currency)}`
        : "No verified listings found yet",
      subheadline: bestNew && bestUsed
        ? `New from ${formatMoney(bestNew.totalLandedCost, currency)} · Used from ${formatMoney(bestUsed.totalLandedCost, currency)} (incl. shipping & fees)`
        : "Add an in-store price to get a buy-or-walk-away verdict.",
      inStorePrice: storePrice,
      currency,
      bestNew,
      bestUsed,
      bestOverall,
      savingsVsNew: null,
      savingsVsUsed: null,
      savingsPercent: null,
      marketMedianNew,
      marketMedianUsed,
    };
  }

  const savingsVsNew = bestNew
    ? roundCurrency(storePrice - bestNew.totalLandedCost)
    : null;
  const savingsVsUsed = bestUsed
    ? roundCurrency(storePrice - bestUsed.totalLandedCost)
    : null;

  // Compare against best new first for apples-to-apples, or overall if savings are large
  const bestSavings = roundCurrency(storePrice - bestOverall.totalLandedCost);
  const savingsPercent =
    storePrice > 0 ? Math.round((bestSavings / storePrice) * 100) : 0;

  // Decision thresholds:
  // - If store price is cheaper than or within €5 of cheapest new online (and used doesn't crush it by >35%), buy here!
  // - If cheaper new online by >= €10 or cheaper used by >= €20 (and >= 12%), walk away.
  if (savingsVsNew !== null && savingsVsNew >= 10) {
    return {
      kind: "walk_away",
      headline: `Overpriced by ${formatMoney(savingsVsNew, currency)} — buy online`,
      subheadline: bestUsed
        ? `Cheapest new is ${formatMoney(bestNew!.totalLandedCost, currency)} at ${bestNew!.seller}, or save ${formatMoney(savingsVsUsed!, currency)} secondhand on ${bestUsed.sourceLabel}.`
        : `Cheapest new is ${formatMoney(bestNew!.totalLandedCost, currency)} at ${bestNew!.seller} (incl. shipping).`,
      inStorePrice: storePrice,
      currency,
      bestNew,
      bestUsed,
      bestOverall,
      savingsVsNew,
      savingsVsUsed,
      savingsPercent,
      marketMedianNew,
      marketMedianUsed,
    };
  }

  if (savingsVsUsed !== null && savingsVsUsed >= 20 && savingsPercent >= 15) {
    return {
      kind: "walk_away",
      headline: `Save ${formatMoney(savingsVsUsed, currency)} secondhand`,
      subheadline: bestNew
        ? `Store matches new retail (${formatMoney(bestNew.totalLandedCost, currency)}), but ${bestUsed!.sourceLabel} has ${bestUsed!.condition.replace("_", " ")} pairs for ${formatMoney(bestUsed!.totalLandedCost, currency)} landed.`
        : `${bestUsed!.sourceLabel} has verified used listings for ${formatMoney(bestUsed!.totalLandedCost, currency)} landed.`,
      inStorePrice: storePrice,
      currency,
      bestNew,
      bestUsed,
      bestOverall,
      savingsVsNew,
      savingsVsUsed,
      savingsPercent,
      marketMedianNew,
      marketMedianUsed,
    };
  }

  if (savingsVsNew !== null && savingsVsNew <= 0) {
    const beatenBy = Math.abs(savingsVsNew);
    return {
      kind: "buy_here",
      headline:
        beatenBy >= 3
          ? `Solid deal — ${formatMoney(beatenBy, currency)} cheaper than online`
          : "Solid deal — grab it here",
      subheadline: `Beats the cheapest new online price (${formatMoney(bestNew!.totalLandedCost, currency)} at ${bestNew!.seller}) with zero shipping wait.`,
      inStorePrice: storePrice,
      currency,
      bestNew,
      bestUsed,
      bestOverall,
      savingsVsNew,
      savingsVsUsed,
      savingsPercent,
      marketMedianNew,
      marketMedianUsed,
    };
  }

  return {
    kind: "fair_deal",
    headline: "Fair in-store price",
    subheadline: bestNew
      ? `Within ${formatMoney(Math.max(0, savingsVsNew ?? 0), currency)} of cheapest new online (${formatMoney(bestNew.totalLandedCost, currency)}). Convenient to buy now.`
      : `Close to online market value (${formatMoney(bestOverall.totalLandedCost, currency)}).`,
    inStorePrice: storePrice,
    currency,
    bestNew,
    bestUsed,
    bestOverall,
    savingsVsNew,
    savingsVsUsed,
    savingsPercent,
    marketMedianNew,
    marketMedianUsed,
  };
}

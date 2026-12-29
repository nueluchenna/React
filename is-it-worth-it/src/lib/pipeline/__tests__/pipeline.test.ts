import { describe, expect, it } from "vitest";
import { extractPriceFromText } from "@/lib/adapters/live/serper";
import { computeAnalyticsSummary } from "@/lib/analytics";
import { buildMarketplaceCacheKey, resultCache } from "@/lib/cache";
import { buildDeepLinks } from "@/lib/deeplinks/builders";
import {
  computeBuyerFee,
  filterAndRankListings,
} from "@/lib/pipeline/filter";
import { computeVerdict } from "@/lib/pipeline/verdict";
import {
  UserProfileSchema,
  type IdentifiedProduct,
  type RawListing,
} from "@/lib/types";

const SAMPLE_PRODUCT: IdentifiedProduct = {
  canonicalName: "Adidas Samba OG Earth Strata / Gum",
  brand: "Adidas",
  model: "Samba OG",
  colorway: "Earth Strata / Dark Brown / Gum",
  category: "shoes",
  articleCode: "IG1963",
  retailRrp: 120,
  confidence: 0.94,
  candidates: ["Adidas Samba OG Earth Strata"],
  searchQuery: "Adidas Samba OG Earth Strata",
  matchedBy: "text",
};

const DEFAULT_PROFILE = UserProfileSchema.parse({
  shoeSizeEu: "43",
  clothingSize: "M",
  region: "DE",
  currency: "EUR",
  strictSizeFilter: true,
  includeSecondhand: true,
});

describe("filterAndRankListings", () => {
  it("computes Vinted buyer protection fee (5% + €0.70) and total landed cost", () => {
    const vintedListing: RawListing = {
      id: "v1",
      source: "vinted",
      sourceLabel: "Vinted",
      type: "used",
      title: "Adidas Samba OG braun 43",
      seller: "seller1",
      price: 58,
      shipping: 3.99,
      currency: "EUR",
      condition: "very_good",
      size: "43",
      url: "https://www.vinted.de/items/1",
      inStock: true,
      isNegotiable: false,
    };

    expect(computeBuyerFee(vintedListing)).toBe(3.6);

    const { valid } = filterAndRankListings(
      [vintedListing],
      SAMPLE_PRODUCT,
      DEFAULT_PROFILE
    );
    expect(valid).toHaveLength(1);
    expect(valid[0].totalLandedCost).toBe(65.59);
  });

  it("filters out accessories, 1 € VB placeholders, replicas, and wrong sizes", () => {
    const raw: RawListing[] = [
      {
        id: "valid-1",
        source: "idealo",
        sourceLabel: "Idealo",
        type: "new",
        title: "Adidas Samba OG Earth Strata",
        seller: "Asphaltgold",
        price: 89,
        shipping: 4.9,
        currency: "EUR",
        condition: "new",
        size: "43",
        url: "https://example.com/1",
        inStock: true,
        isNegotiable: false,
      },
      {
        id: "junk-laces",
        source: "google_shopping",
        sourceLabel: "Google Shopping",
        type: "new",
        title: "Adidas Samba Replacement Shoelaces Brown",
        seller: "LaceLab",
        price: 7.9,
        shipping: 2.9,
        currency: "EUR",
        condition: "new",
        size: "43",
        url: "https://example.com/2",
        inStock: true,
        isNegotiable: false,
      },
      {
        id: "junk-vb",
        source: "kleinanzeigen",
        sourceLabel: "Kleinanzeigen",
        type: "used",
        title: "Adidas Samba 43 1 € VB",
        seller: "Privat",
        price: 1,
        shipping: 5.49,
        currency: "EUR",
        condition: "good",
        size: "43",
        url: "https://example.com/3",
        inStock: true,
        isNegotiable: true,
      },
      {
        id: "junk-size",
        source: "ebay",
        sourceLabel: "eBay",
        type: "used",
        title: "Adidas Samba OG Earth Strata EU 41",
        seller: "seller2",
        price: 60,
        shipping: 5,
        currency: "EUR",
        condition: "like_new",
        size: "41",
        url: "https://example.com/4",
        inStock: true,
        isNegotiable: false,
      },
      {
        id: "junk-rep",
        source: "kleinanzeigen",
        sourceLabel: "Kleinanzeigen",
        type: "used",
        title: "Adidas Samba OG UA Batch Replica",
        seller: "Privat",
        price: 22,
        shipping: 5,
        currency: "EUR",
        condition: "new",
        size: "43",
        url: "https://example.com/5",
        inStock: true,
        isNegotiable: false,
      },
    ];

    const { valid, filteredOut } = filterAndRankListings(
      raw,
      SAMPLE_PRODUCT,
      DEFAULT_PROFILE
    );

    expect(valid.map((l) => l.id)).toEqual(["valid-1"]);
    expect(filteredOut).toHaveLength(4);
    expect(
      filteredOut.find((l) => l.id === "junk-vb")?.isSuspicious
    ).toBe(true);
  });
});

describe("computeVerdict", () => {
  it("recommends walking away when store price is significantly above cheapest new online", () => {
    const { valid } = filterAndRankListings(
      [
        {
          id: "new-1",
          source: "idealo",
          sourceLabel: "Idealo",
          type: "new",
          title: "Adidas Samba OG",
          seller: "Asphaltgold",
          price: 89,
          shipping: 4.9,
          currency: "EUR",
          condition: "new",
          size: "43",
          url: "https://example.com",
          inStock: true,
          isNegotiable: false,
        },
        {
          id: "used-1",
          source: "kleinanzeigen",
          sourceLabel: "Kleinanzeigen",
          type: "used",
          title: "Adidas Samba OG braun 43",
          seller: "Privat",
          price: 55,
          shipping: 5.49,
          currency: "EUR",
          condition: "very_good",
          size: "43",
          url: "https://example.com",
          inStock: true,
          isNegotiable: true,
        },
      ],
      SAMPLE_PRODUCT,
      DEFAULT_PROFILE
    );

    const verdict = computeVerdict(valid, 120, "EUR");
    expect(verdict.kind).toBe("walk_away");
    expect(verdict.savingsVsNew).toBe(26.1);
    expect(verdict.savingsVsUsed).toBe(59.51);
  });

  it("recommends buying in-store when store price beats cheapest new online", () => {
    const { valid } = filterAndRankListings(
      [
        {
          id: "new-1",
          source: "google_shopping",
          sourceLabel: "Google Shopping",
          type: "new",
          title: "Adidas Samba OG",
          seller: "Zalando",
          price: 115,
          shipping: 0,
          currency: "EUR",
          condition: "new",
          size: "43",
          url: "https://example.com",
          inStock: true,
          isNegotiable: false,
        },
      ],
      SAMPLE_PRODUCT,
      DEFAULT_PROFILE
    );

    const verdict = computeVerdict(valid, 99, "EUR");
    expect(verdict.kind).toBe("buy_here");
    expect(verdict.headline).toContain("€16 cheaper");
  });
});

describe("buildDeepLinks", () => {
  it("generates region-aware pre-filtered URLs with size included", () => {
    const links = buildDeepLinks(SAMPLE_PRODUCT, DEFAULT_PROFILE);
    const vinted = links.find((l) => l.source === "vinted");
    const kleinanzeigen = links.find((l) => l.source === "kleinanzeigen");
    const ebay = links.find((l) => l.source === "ebay");

    expect(vinted?.url).toContain("www.vinted.de/catalog");
    expect(vinted?.url).toContain("order=price_low_to_high");
    expect(vinted?.url).toContain("43");

    expect(kleinanzeigen?.url).toContain("kleinanzeigen.de/s-sortierung:preis");
    expect(ebay?.url).toContain("www.ebay.de/sch/i.html");
    expect(ebay?.url).toContain("LH_ItemCondition=3000");
  });
});

describe("extractPriceFromText", () => {
  it("extracts EUR, USD, and GBP prices from search snippets", () => {
    expect(extractPriceFromText("Adidas Samba OG €89.95")).toBe(89.95);
    expect(extractPriceFromText("Verkaufe für 65,50 € VB")).toBe(65.5);
    expect(extractPriceFromText("Only $120 in stock")).toBe(120);
    expect(extractPriceFromText("No price mentioned")).toBeNull();
  });
});

describe("resultCache", () => {
  it("caches and retrieves normalized results by source, query, region, and size", () => {
    resultCache.clear();
    const key = buildMarketplaceCacheKey("ebay", "Adidas Samba OG", "DE", "43");
    expect(resultCache.get(key)).toBeNull();
    resultCache.set(key, { ok: true }, 10_000);
    expect(resultCache.get(key)).toEqual({ ok: true });
    expect(resultCache.stats().hits).toBe(1);
    expect(resultCache.stats().misses).toBe(1);
  });
});

describe("computeAnalyticsSummary", () => {
  it("aggregates total savings, verdict counts, latency, and marketplace clicks", () => {
    const summary = computeAnalyticsSummary([
      {
        id: "1",
        name: "verdict_received",
        timestamp: "2026-12-29T10:00:00.000Z",
        props: {
          verdict: "walk_away",
          matchedBy: "vision",
          bestSavings: 34.5,
          latencyMs: 1400,
        },
      },
      {
        id: "2",
        name: "verdict_received",
        timestamp: "2026-12-29T10:05:00.000Z",
        props: {
          verdict: "buy_here",
          matchedBy: "barcode",
          bestSavings: 0,
          latencyMs: 1000,
        },
      },
      {
        id: "3",
        name: "listing_clicked",
        timestamp: "2026-12-29T10:06:00.000Z",
        props: { source: "vinted", type: "used" },
      },
      {
        id: "4",
        name: "deeplink_clicked",
        timestamp: "2026-12-29T10:07:00.000Z",
        props: { source: "vinted", type: "used" },
      },
    ]);

    expect(summary.totalChecks).toBe(2);
    expect(summary.totalSavingsFound).toBe(34.5);
    expect(summary.averageLatencyMs).toBe(1200);
    expect(summary.verdictBreakdown.walk_away).toBe(1);
    expect(summary.verdictBreakdown.buy_here).toBe(1);
    expect(summary.totalOutboundClicks).toBe(2);
    expect(summary.sourceClicks.vinted).toBe(2);
  });
});

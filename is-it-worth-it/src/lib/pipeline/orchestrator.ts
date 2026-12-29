import { metric } from "@vercel/functions";
import type { MarketplaceFetchResult } from "@/lib/adapters/interfaces";
import {
  getIdentifierAdapter,
  getMarketplaceAdapters,
} from "@/lib/adapters/registry";
import { buildMarketplaceCacheKey, resultCache } from "@/lib/cache";
import {
  buildDeepLinks,
  getDeepLinkForSource,
} from "@/lib/deeplinks/builders";
import { filterAndRankListings } from "@/lib/pipeline/filter";
import { computeVerdict } from "@/lib/pipeline/verdict";
import {
  UserProfileSchema,
  type CheckRequest,
  type RankedListing,
  type StreamEvent,
} from "@/lib/types";

export async function runCheckPipeline(
  request: CheckRequest,
  emit: (event: StreamEvent) => void
): Promise<void> {
  const startedAt = Date.now();
  const profile = UserProfileSchema.parse(request.profile ?? {});

  // Stage A: Product Identification
  emit({
    type: "stage",
    stage: "identifying",
    message: request.barcode
      ? "Resolving barcode / article code..."
      : request.imageDataUrl
        ? "Analyzing photo to identify brand, model & colorway..."
        : "Normalizing product query...",
  });

  const identifier = getIdentifierAdapter();
  const idStart = Date.now();
  const product = await identifier.identify(request);

  emit({
    type: "identified",
    product,
    latencyMs: Date.now() - idStart,
    mode: identifier.mode,
  });

  // Pre-compute deep links for all marketplaces
  const deepLinks = buildDeepLinks(product, profile);

  // Stage B: Parallel Price Fetching (with 15-min TTL cache)
  const adapters = getMarketplaceAdapters(profile.includeSecondhand);
  emit({
    type: "stage",
    stage: "fetching",
    message: `Checking ${adapters.length} marketplaces in parallel...`,
  });

  const allValidListings: RankedListing[] = [];
  const targetSize =
    product.category === "shoes"
      ? profile.shoeSizeEu
      : product.category === "apparel"
        ? profile.clothingSize
        : undefined;

  await Promise.all(
    adapters.map(async (adapter) => {
      const sourceStart = Date.now();
      const deepLink = getDeepLinkForSource(deepLinks, adapter.source);
      const cacheKey = buildMarketplaceCacheKey(
        `${adapter.mode}:${adapter.source}`,
        product.searchQuery,
        profile.region,
        targetSize
      );

      try {
        let result = resultCache.get<MarketplaceFetchResult>(cacheKey);
        const fromCache = Boolean(result);

        if (!result) {
          result = await adapter.search(product, profile);
          if (result.status === "ok" && result.listings.length > 0) {
            resultCache.set(cacheKey, result);
          }
        }

        // Stage C: True Cheapest Filter & Landed Cost Normalization
        const { ranked, valid, filteredOut } = filterAndRankListings(
          result.listings,
          product,
          profile
        );

        allValidListings.push(...valid);
        const latencyMs = Date.now() - sourceStart;

        metric("price_check.source_fetch", 1, {
          source: adapter.source,
          status: result.status,
          cached: fromCache ? "true" : "false",
        });
        metric("price_check.source_duration_ms", latencyMs, {
          source: adapter.source,
          mode: adapter.mode,
        });

        emit({
          type: "source_update",
          payload: {
            source: adapter.source,
            sourceLabel: adapter.sourceLabel,
            type: adapter.type,
            status: result.status,
            latencyMs,
            listings: ranked,
            filteredCount: filteredOut.length,
            deepLink,
            note: fromCache ? "Cached (<15m)" : result.note,
          },
        });
      } catch (err) {
        const latencyMs = Date.now() - sourceStart;
        metric("price_check.source_fetch", 1, {
          source: adapter.source,
          status: "error",
          cached: "false",
        });
        emit({
          type: "source_update",
          payload: {
            source: adapter.source,
            sourceLabel: adapter.sourceLabel,
            type: adapter.type,
            status: "fallback",
            latencyMs,
            listings: [],
            filteredCount: 0,
            deepLink,
            note:
              err instanceof Error
                ? `${err.message} — use direct link`
                : "Temporarily unavailable — use direct link",
          },
        });
      }
    })
  );

  // Stage D: In-Store Verdict
  const verdict = computeVerdict(
    allValidListings,
    request.inStorePrice,
    profile.currency
  );

  const totalLatencyMs = Date.now() - startedAt;

  metric("price_check.completed", 1, {
    mode: identifier.mode,
    verdict: verdict.kind,
    region: profile.region,
    matched_by: product.matchedBy,
  });
  metric("price_check.duration_ms", totalLatencyMs, {
    mode: identifier.mode,
  });

  emit({
    type: "verdict",
    verdict,
    deepLinks,
  });

  emit({
    type: "done",
    totalLatencyMs,
  });
}

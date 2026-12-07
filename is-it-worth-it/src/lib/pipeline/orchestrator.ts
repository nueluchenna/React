import {
  getIdentifierAdapter,
  getMarketplaceAdapters,
} from "@/lib/adapters/registry";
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

  // Stage B: Parallel Price Fetching
  const adapters = getMarketplaceAdapters(profile.includeSecondhand);
  emit({
    type: "stage",
    stage: "fetching",
    message: `Checking ${adapters.length} marketplaces in parallel...`,
  });

  const allValidListings: RankedListing[] = [];

  await Promise.all(
    adapters.map(async (adapter) => {
      const sourceStart = Date.now();
      const deepLink = getDeepLinkForSource(deepLinks, adapter.source);

      try {
        const result = await adapter.search(product, profile);
        // Stage C: True Cheapest Filter & Landed Cost Normalization
        const { ranked, valid, filteredOut } = filterAndRankListings(
          result.listings,
          product,
          profile
        );

        allValidListings.push(...valid);

        emit({
          type: "source_update",
          payload: {
            source: adapter.source,
            sourceLabel: adapter.sourceLabel,
            type: adapter.type,
            status: result.status,
            latencyMs: Date.now() - sourceStart,
            listings: ranked,
            filteredCount: filteredOut.length,
            deepLink,
            note: result.note,
          },
        });
      } catch (err) {
        emit({
          type: "source_update",
          payload: {
            source: adapter.source,
            sourceLabel: adapter.sourceLabel,
            type: adapter.type,
            status: "fallback",
            latencyMs: Date.now() - sourceStart,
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

  emit({
    type: "verdict",
    verdict,
    deepLinks,
  });

  emit({
    type: "done",
    totalLatencyMs: Date.now() - startedAt,
  });
}

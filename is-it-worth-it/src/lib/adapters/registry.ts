import type {
  MarketplaceAdapter,
  ProductIdentifierAdapter,
} from "@/lib/adapters/interfaces";
import {
  MockIdentifierAdapter,
  MockMarketplaceAdapter,
} from "@/lib/adapters/mock";

export function getActiveDataMode(): "mock" | "live" {
  return process.env.DATA_MODE === "live" ? "live" : "mock";
}

export function getIdentifierAdapter(): ProductIdentifierAdapter {
  // Phase 2: swap to GeminiIdentifierAdapter when DATA_MODE=live && GEMINI_API_KEY is set
  return new MockIdentifierAdapter();
}

export function getMarketplaceAdapters(
  includeSecondhand: boolean
): MarketplaceAdapter[] {
  const newAdapters: MarketplaceAdapter[] = [
    new MockMarketplaceAdapter("google_shopping", "Google Shopping", "new", 420),
    new MockMarketplaceAdapter("idealo", "Idealo", "new", 680),
  ];

  if (!includeSecondhand) {
    return newAdapters;
  }

  const usedAdapters: MarketplaceAdapter[] = [
    new MockMarketplaceAdapter("ebay", "eBay", "used", 850),
    new MockMarketplaceAdapter("vinted", "Vinted", "used", 1250),
    new MockMarketplaceAdapter("kleinanzeigen", "Kleinanzeigen", "used", 1600),
  ];

  return [...newAdapters, ...usedAdapters];
}

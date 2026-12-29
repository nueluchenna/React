import type {
  MarketplaceAdapter,
  ProductIdentifierAdapter,
} from "@/lib/adapters/interfaces";
import { EbayBrowseAdapter } from "@/lib/adapters/live/ebay";
import { GeminiIdentifierAdapter } from "@/lib/adapters/live/gemini";
import {
  SerperShoppingAdapter,
  SerperSiteSearchAdapter,
} from "@/lib/adapters/live/serper";
import {
  MockIdentifierAdapter,
  MockMarketplaceAdapter,
} from "@/lib/adapters/mock";

export interface RuntimeCapabilities {
  mode: "mock" | "hybrid" | "live";
  providers: {
    gemini: boolean;
    ebay: boolean;
    serper: boolean;
  };
}

function isForcedMock(): boolean {
  return process.env.DATA_MODE === "mock";
}

export function getRuntimeCapabilities(): RuntimeCapabilities {
  if (isForcedMock()) {
    return {
      mode: "mock",
      providers: { gemini: false, ebay: false, serper: false },
    };
  }

  const gemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const ebay = Boolean(
    process.env.EBAY_CLIENT_ID?.trim() && process.env.EBAY_CLIENT_SECRET?.trim()
  );
  const serper = Boolean(process.env.SERPER_API_KEY?.trim());

  const activeCount = [gemini, ebay, serper].filter(Boolean).length;
  const mode =
    activeCount === 0 ? "mock" : activeCount === 3 ? "live" : "hybrid";

  return {
    mode,
    providers: { gemini, ebay, serper },
  };
}

export function getActiveDataMode(): "mock" | "live" {
  const caps = getRuntimeCapabilities();
  return caps.mode === "mock" ? "mock" : "live";
}

export function getIdentifierAdapter(): ProductIdentifierAdapter {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!isForcedMock() && key) {
    return new GeminiIdentifierAdapter(key);
  }
  return new MockIdentifierAdapter();
}

export function getMarketplaceAdapters(
  includeSecondhand: boolean
): MarketplaceAdapter[] {
  const forcedMock = isForcedMock();
  const serperKey = process.env.SERPER_API_KEY?.trim();
  const ebayId = process.env.EBAY_CLIENT_ID?.trim();
  const ebaySecret = process.env.EBAY_CLIENT_SECRET?.trim();

  const newAdapters: MarketplaceAdapter[] = [
    !forcedMock && serperKey
      ? new SerperShoppingAdapter(serperKey)
      : new MockMarketplaceAdapter("google_shopping", "Google Shopping", "new", 420),
    !forcedMock && serperKey
      ? new SerperSiteSearchAdapter("idealo", "Idealo", "new", serperKey)
      : new MockMarketplaceAdapter("idealo", "Idealo", "new", 680),
  ];

  if (!includeSecondhand) {
    return newAdapters;
  }

  const usedAdapters: MarketplaceAdapter[] = [
    !forcedMock && ebayId && ebaySecret
      ? new EbayBrowseAdapter(ebayId, ebaySecret)
      : new MockMarketplaceAdapter("ebay", "eBay", "used", 850),
    !forcedMock && serperKey
      ? new SerperSiteSearchAdapter("vinted", "Vinted", "used", serperKey)
      : new MockMarketplaceAdapter("vinted", "Vinted", "used", 1250),
    !forcedMock && serperKey
      ? new SerperSiteSearchAdapter(
          "kleinanzeigen",
          "Kleinanzeigen",
          "used",
          serperKey
        )
      : new MockMarketplaceAdapter("kleinanzeigen", "Kleinanzeigen", "used", 1600),
  ];

  return [...newAdapters, ...usedAdapters];
}

import type {
  MarketplaceAdapter,
  MarketplaceFetchResult,
} from "@/lib/adapters/interfaces";
import type {
  IdentifiedProduct,
  ListingType,
  MarketplaceId,
  RawListing,
  Region,
  UserProfile,
} from "@/lib/types";

function getSerperGl(region: Region): string {
  switch (region) {
    case "DE":
      return "de";
    case "AT":
      return "at";
    case "FR":
      return "fr";
    case "UK":
      return "uk";
    case "US":
      return "us";
  }
}

function getSiteDomain(source: MarketplaceId, region: Region): string {
  if (source === "idealo") return "idealo.de";
  if (source === "kleinanzeigen") return "kleinanzeigen.de";
  if (source === "vinted") {
    switch (region) {
      case "AT":
        return "vinted.at";
      case "FR":
        return "vinted.fr";
      case "UK":
        return "vinted.co.uk";
      case "US":
        return "vinted.com";
      default:
        return "vinted.de";
    }
  }
  return "google.com";
}

export function extractPriceFromText(text: string): number | null {
  // Matches formats like "€89.95", "89,95 €", "$120", "£65.00", "EUR 75"
  const match =
    /(?:€|\$|£|EUR|USD|GBP)\s*(\d{1,5}(?:[.,]\d{1,2})?)|(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|EUR|\$|£)/i.exec(
      text
    );
  const raw = match?.[1] ?? match?.[2];
  if (!raw) return null;
  const normalized = raw.replace(",", ".");
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export class SerperShoppingAdapter implements MarketplaceAdapter {
  readonly source = "google_shopping" as const;
  readonly sourceLabel = "Google Shopping";
  readonly type = "new" as const;
  readonly mode = "live" as const;

  constructor(private readonly apiKey: string) {}

  async search(
    product: IdentifiedProduct,
    profile: UserProfile
  ): Promise<MarketplaceFetchResult> {
    const res = await fetch("https://google.serper.dev/shopping", {
      method: "POST",
      headers: {
        "X-API-KEY": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: product.searchQuery,
        gl: getSerperGl(profile.region),
        num: 10,
      }),
    });

    if (!res.ok) {
      throw new Error(`Serper Shopping error (${res.status})`);
    }

    const data = (await res.json()) as {
      shopping?: Array<{
        title?: string;
        source?: string;
        link?: string;
        price?: string;
        delivery?: string;
      }>;
    };

    const listings: RawListing[] = [];
    for (const [idx, item] of (data.shopping ?? []).entries()) {
      if (!item.title || !item.link) continue;
      const price = extractPriceFromText(item.price ?? "");
      if (price === null) continue;
      const shipping = item.delivery?.toLowerCase().includes("free")
        ? 0
        : (extractPriceFromText(item.delivery ?? "") ?? 0);

      listings.push({
        id: `gshop-live-${idx}`,
        source: "google_shopping",
        sourceLabel: "Google Shopping",
        type: "new",
        title: item.title,
        seller: item.source ?? "Online Store",
        price,
        shipping,
        currency: profile.currency,
        condition: "new",
        url: item.link,
        inStock: true,
        isNegotiable: false,
      });
    }

    return {
      listings,
      status: listings.length > 0 ? "ok" : "fallback",
    };
  }
}

export class SerperSiteSearchAdapter implements MarketplaceAdapter {
  readonly mode = "live" as const;

  constructor(
    public readonly source: MarketplaceId,
    public readonly sourceLabel: string,
    public readonly type: ListingType,
    private readonly apiKey: string
  ) {}

  async search(
    product: IdentifiedProduct,
    profile: UserProfile
  ): Promise<MarketplaceFetchResult> {
    const domain = getSiteDomain(this.source, profile.region);
    const size =
      product.category === "shoes"
        ? profile.shoeSizeEu
        : product.category === "apparel"
          ? profile.clothingSize
          : "";

    const q = `site:${domain} "${product.searchQuery}" ${size}`.trim();

    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": this.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q,
        gl: getSerperGl(profile.region),
        num: 8,
      }),
    });

    if (!res.ok) {
      throw new Error(`Serper site:${domain} error (${res.status})`);
    }

    const data = (await res.json()) as {
      organic?: Array<{
        title?: string;
        link?: string;
        snippet?: string;
        price?: number;
      }>;
    };

    const listings: RawListing[] = [];
    for (const [idx, item] of (data.organic ?? []).entries()) {
      if (!item.title || !item.link) continue;
      const price =
        typeof item.price === "number" && item.price > 0
          ? item.price
          : extractPriceFromText(`${item.title} ${item.snippet ?? ""}`);

      if (price === null) continue;

      listings.push({
        id: `${this.source}-site-${idx}`,
        source: this.source,
        sourceLabel: this.sourceLabel,
        type: this.type,
        title: item.title,
        seller: `${this.sourceLabel} listing`,
        price,
        shipping: this.type === "used" ? 4.99 : 0,
        currency: profile.currency,
        condition: this.type === "new" ? "new" : "very_good",
        size: size || undefined,
        url: item.link,
        inStock: true,
        isNegotiable:
          this.source === "kleinanzeigen" &&
          `${item.title} ${item.snippet ?? ""}`.toLowerCase().includes("vb"),
      });
    }

    return {
      listings,
      status: listings.length > 0 ? "ok" : "fallback",
      note:
        listings.length === 0
          ? `Indexed search returned no priced listings — open ${this.sourceLabel} directly`
          : "Indexed via search (verify live availability on click)",
    };
  }
}

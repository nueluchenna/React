import type {
  MarketplaceAdapter,
  MarketplaceFetchResult,
} from "@/lib/adapters/interfaces";
import type {
  Condition,
  IdentifiedProduct,
  RawListing,
  Region,
  UserProfile,
} from "@/lib/types";

let cachedToken: { token: string; expiresAt: number } | null = null;

function getEbayMarketplaceId(region: Region): string {
  switch (region) {
    case "DE":
      return "EBAY_DE";
    case "AT":
      return "EBAY_AT";
    case "FR":
      return "EBAY_FR";
    case "UK":
      return "EBAY_GB";
    case "US":
      return "EBAY_US";
  }
}

function mapEbayCondition(condition?: string): Condition {
  const lower = (condition ?? "").toLowerCase();
  if (lower.includes("new with")) return "new_with_tags";
  if (lower.includes("like new") || lower.includes("open box")) return "like_new";
  if (lower.includes("very good")) return "very_good";
  if (lower.includes("good")) return "good";
  if (lower.includes("acceptable") || lower.includes("fair")) return "fair";
  return "very_good";
}

export class EbayBrowseAdapter implements MarketplaceAdapter {
  readonly source = "ebay" as const;
  readonly sourceLabel = "eBay";
  readonly type = "used" as const;
  readonly mode = "live" as const;

  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string
  ) {}

  private async getAccessToken(): Promise<string> {
    if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
      return cachedToken.token;
    }

    const credentials = Buffer.from(
      `${this.clientId}:${this.clientSecret}`
    ).toString("base64");

    const res = await fetch(
      "https://api.ebay.com/identity/v1/oauth2/token",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope",
      }
    );

    if (!res.ok) {
      throw new Error(`eBay OAuth failed (${res.status})`);
    }

    const data = (await res.json()) as {
      access_token: string;
      expires_in: number;
    };

    cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    };

    return data.access_token;
  }

  async search(
    product: IdentifiedProduct,
    profile: UserProfile
  ): Promise<MarketplaceFetchResult> {
    const token = await this.getAccessToken();
    const size =
      product.category === "shoes"
        ? profile.shoeSizeEu
        : product.category === "apparel"
          ? profile.clothingSize
          : "";
    const q = size ? `${product.searchQuery} ${size}` : product.searchQuery;

    const params = new URLSearchParams({
      q,
      filter: "conditions:{USED}",
      sort: "price",
      limit: "10",
    });

    const res = await fetch(
      `https://api.ebay.com/buy/browse/v1/item_summary/search?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "X-EBAY-C-MARKETPLACE-ID": getEbayMarketplaceId(profile.region),
        },
      }
    );

    if (!res.ok) {
      throw new Error(`eBay Browse API error (${res.status})`);
    }

    const data = (await res.json()) as {
      itemSummaries?: Array<{
        itemId: string;
        title: string;
        price?: { value?: string; currency?: string };
        shippingOptions?: Array<{
          shippingCost?: { value?: string };
        }>;
        condition?: string;
        itemWebUrl?: string;
        seller?: { username?: string };
      }>;
    };

    const listings: RawListing[] = (data.itemSummaries ?? [])
      .filter((item) => item.price?.value && item.itemWebUrl)
      .map((item, idx) => {
        const price = Number.parseFloat(item.price?.value ?? "0");
        const shipping = Number.parseFloat(
          item.shippingOptions?.[0]?.shippingCost?.value ?? "0"
        );
        return {
          id: `ebay-live-${item.itemId || idx}`,
          source: "ebay",
          sourceLabel: "eBay",
          type: "used",
          title: item.title,
          seller: item.seller?.username ?? "eBay seller",
          price: Number.isFinite(price) ? price : 0,
          shipping: Number.isFinite(shipping) ? shipping : 0,
          currency: profile.currency,
          condition: mapEbayCondition(item.condition),
          size: size || undefined,
          url: item.itemWebUrl!,
          inStock: true,
          isNegotiable: false,
        };
      });

    return {
      listings,
      status: listings.length > 0 ? "ok" : "fallback",
      note:
        listings.length === 0
          ? "No live eBay matches — try direct search link"
          : undefined,
    };
  }
}

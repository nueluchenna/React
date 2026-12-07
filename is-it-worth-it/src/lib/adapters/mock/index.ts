import type {
  MarketplaceAdapter,
  MarketplaceFetchResult,
  ProductIdentifierAdapter,
} from "@/lib/adapters/interfaces";
import {
  buildDynamicMockListings,
  buildDynamicMockProduct,
  matchDemoCatalogItem,
} from "@/lib/adapters/mock/fixtures";
import type {
  CheckRequest,
  IdentifiedProduct,
  ListingType,
  MarketplaceId,
  RawListing,
  UserProfile,
} from "@/lib/types";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MockIdentifierAdapter implements ProductIdentifierAdapter {
  readonly id = "mock-identifier";
  readonly mode = "mock" as const;

  async identify(request: CheckRequest): Promise<IdentifiedProduct> {
    await delay(450);
    const matched = matchDemoCatalogItem(request);
    if (matched) {
      return {
        ...matched.product,
        matchedBy: request.barcode
          ? "barcode"
          : request.imageDataUrl
            ? "vision"
            : "text",
      };
    }
    return buildDynamicMockProduct(request);
  }
}

export class MockMarketplaceAdapter implements MarketplaceAdapter {
  readonly mode = "mock" as const;

  constructor(
    public readonly source: MarketplaceId,
    public readonly sourceLabel: string,
    public readonly type: ListingType,
    private readonly simulatedDelayMs: number
  ) {}

  async search(
    product: IdentifiedProduct,
    profile: UserProfile
  ): Promise<MarketplaceFetchResult> {
    await delay(this.simulatedDelayMs);

    const matched = matchDemoCatalogItem({
      query: product.canonicalName,
      barcode: product.articleCode ?? "",
    });

    if (matched) {
      const targetSize =
        product.category === "shoes"
          ? profile.shoeSizeEu
          : product.category === "apparel"
            ? profile.clothingSize
            : undefined;

      const raw: RawListing[] = matched.listingsBySource[this.source].map(
        (item, index) => {
          // Keep intentional size-mismatch fixtures (e.g. 41 or XL) so users see size filtering work,
          // while aligning the primary matching listings to the user's saved profile size.
          const isIntentionalMismatch =
            item.size === "41" || item.size === "XL";
          return {
            ...item,
            id: `${this.source}-${index + 1}`,
            source: this.source,
            sourceLabel: this.sourceLabel,
            type: this.type,
            currency: profile.currency,
            size:
              isIntentionalMismatch || !item.size
                ? item.size
                : targetSize ?? item.size,
          };
        }
      );

      return { listings: raw, status: "ok" };
    }

    return {
      listings: buildDynamicMockListings(
        this.source,
        this.sourceLabel,
        this.type,
        product,
        profile
      ),
      status: "ok",
    };
  }
}

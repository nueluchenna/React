import type {
  CheckRequest,
  IdentifiedProduct,
  ListingType,
  MarketplaceId,
  RawListing,
  UserProfile,
} from "@/lib/types";

export interface ProductIdentifierAdapter {
  readonly id: string;
  readonly mode: "mock" | "live";
  identify(request: CheckRequest): Promise<IdentifiedProduct>;
}

export interface MarketplaceFetchResult {
  listings: RawListing[];
  status: "ok" | "fallback" | "error";
  note?: string;
}

export interface MarketplaceAdapter {
  readonly source: MarketplaceId;
  readonly sourceLabel: string;
  readonly type: ListingType;
  readonly mode: "mock" | "live";
  search(
    product: IdentifiedProduct,
    profile: UserProfile
  ): Promise<MarketplaceFetchResult>;
}

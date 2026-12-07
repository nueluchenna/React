import { z } from "zod";

export const MarketplaceIdSchema = z.enum([
  "google_shopping",
  "idealo",
  "ebay",
  "vinted",
  "kleinanzeigen",
]);

export type MarketplaceId = z.infer<typeof MarketplaceIdSchema>;

export const ListingTypeSchema = z.enum(["new", "used"]);
export type ListingType = z.infer<typeof ListingTypeSchema>;

export const ConditionSchema = z.enum([
  "new",
  "new_with_tags",
  "like_new",
  "very_good",
  "good",
  "fair",
]);
export type Condition = z.infer<typeof ConditionSchema>;

export const RegionSchema = z.enum(["DE", "AT", "FR", "UK", "US"]);
export type Region = z.infer<typeof RegionSchema>;

export const UserProfileSchema = z.object({
  shoeSizeEu: z.string().default("43"),
  clothingSize: z.string().default("M"),
  region: RegionSchema.default("DE"),
  currency: z.enum(["EUR", "GBP", "USD"]).default("EUR"),
  strictSizeFilter: z.boolean().default(true),
  includeSecondhand: z.boolean().default(true),
});

export type UserProfile = z.infer<typeof UserProfileSchema>;

export const CheckRequestSchema = z.object({
  query: z.string().trim().max(240).optional().default(""),
  barcode: z.string().trim().max(64).optional().default(""),
  imageDataUrl: z.string().optional(),
  imageLabel: z.string().optional(),
  inStorePrice: z.number().positive().max(100000).nullable().optional(),
  profile: UserProfileSchema.optional(),
});

export type CheckRequest = z.infer<typeof CheckRequestSchema>;

export const IdentifiedProductSchema = z.object({
  canonicalName: z.string(),
  brand: z.string(),
  model: z.string(),
  colorway: z.string(),
  category: z.enum(["shoes", "apparel", "accessories", "electronics", "other"]),
  material: z.string().optional(),
  articleCode: z.string().optional(),
  retailRrp: z.number().positive(),
  confidence: z.number().min(0).max(1),
  candidates: z.array(z.string()).default([]),
  searchQuery: z.string(),
  matchedBy: z.enum(["barcode", "vision", "text"]),
});

export type IdentifiedProduct = z.infer<typeof IdentifiedProductSchema>;

export const RawListingSchema = z.object({
  id: z.string(),
  source: MarketplaceIdSchema,
  sourceLabel: z.string(),
  type: ListingTypeSchema,
  title: z.string(),
  seller: z.string(),
  price: z.number().nonnegative(),
  shipping: z.number().nonnegative(),
  buyerFee: z.number().nonnegative().optional(),
  currency: z.enum(["EUR", "GBP", "USD"]).default("EUR"),
  condition: ConditionSchema,
  size: z.string().optional(),
  url: z.string(),
  inStock: z.boolean().default(true),
  isNegotiable: z.boolean().default(false),
  postedAgo: z.string().optional(),
  imageHint: z.string().optional(),
});

export type RawListing = z.infer<typeof RawListingSchema>;

export interface RankedListing extends RawListing {
  buyerFee: number;
  totalLandedCost: number;
  filteredOut: boolean;
  filterReasons: string[];
  isSuspicious: boolean;
  sizeMatch: "exact" | "unknown" | "mismatch";
}

export interface DeepLink {
  source: MarketplaceId;
  label: string;
  type: ListingType;
  url: string;
  note: string;
}

export interface SourceUpdatePayload {
  source: MarketplaceId;
  sourceLabel: string;
  type: ListingType;
  status: "ok" | "fallback" | "error";
  latencyMs: number;
  listings: RankedListing[];
  filteredCount: number;
  deepLink: DeepLink;
  note?: string;
}

export type VerdictKind =
  | "walk_away"
  | "buy_here"
  | "fair_deal"
  | "reference_only";

export interface Verdict {
  kind: VerdictKind;
  headline: string;
  subheadline: string;
  inStorePrice: number | null;
  currency: "EUR" | "GBP" | "USD";
  bestNew: RankedListing | null;
  bestUsed: RankedListing | null;
  bestOverall: RankedListing | null;
  savingsVsNew: number | null;
  savingsVsUsed: number | null;
  savingsPercent: number | null;
  marketMedianNew: number | null;
  marketMedianUsed: number | null;
}

export type StreamEvent =
  | { type: "stage"; stage: "identifying" | "fetching" | "filtering"; message: string }
  | { type: "identified"; product: IdentifiedProduct; latencyMs: number; mode: "mock" | "live" }
  | { type: "source_update"; payload: SourceUpdatePayload }
  | { type: "verdict"; verdict: Verdict; deepLinks: DeepLink[] }
  | { type: "done"; totalLatencyMs: number }
  | { type: "error"; message: string };

export interface ScanHistoryEntry {
  id: string;
  createdAt: string;
  query: string;
  product: IdentifiedProduct;
  verdict: Verdict;
  deepLinks: DeepLink[];
  totalListings: number;
}

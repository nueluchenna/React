import type {
  IdentifiedProduct,
  RankedListing,
  RawListing,
  UserProfile,
} from "@/lib/types";

const ACCESSORY_KEYWORDS = [
  "laces",
  "shoelace",
  "schnürsenkel",
  "insole",
  "einlegesohle",
  "empty box",
  "only box",
  "nur karton",
  "schuhkarton",
  "shoebox",
  "shoe box",
  "shoe tree",
  "schuhspanner",
  "cleaner",
  "cleaning kit",
  "imprägnierspray",
  "dust bag",
  "beutel",
  "replacement strap",
  "case only",
  "verpackung",
  "ovp leer",
];

const DAMAGE_OR_FAKE_KEYWORDS = [
  "replica",
  "rep ",
  "ua batch",
  "defekt",
  "kaputt",
  "broken",
  "heavily worn",
  "stark beschädigt",
  "sohle löst sich",
  "loch",
  "ripped",
];

/**
 * Vinted EU buyer protection fee is typically 5% of item price + €0.70.
 */
export function computeBuyerFee(listing: RawListing): number {
  if (typeof listing.buyerFee === "number") {
    return roundCurrency(listing.buyerFee);
  }
  if (listing.source === "vinted") {
    return roundCurrency(0.7 + listing.price * 0.05);
  }
  return 0;
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return roundCurrency((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return roundCurrency(sorted[mid]);
}

function normalizeSize(size?: string): string {
  if (!size) return "";
  return size
    .toLowerCase()
    .replace(/^eu\s*/i, "")
    .replace(/^us\s*/i, "")
    .replace(/^uk\s*/i, "")
    .replace(/,/, ".")
    .trim();
}

function getTargetSize(
  product: IdentifiedProduct,
  profile: UserProfile
): string {
  if (product.category === "shoes") return normalizeSize(profile.shoeSizeEu);
  if (product.category === "apparel") return normalizeSize(profile.clothingSize);
  return "";
}

function checkSizeMatch(
  listingSize: string | undefined,
  targetSize: string
): "exact" | "unknown" | "mismatch" {
  if (!targetSize) return "unknown";
  const normalizedListing = normalizeSize(listingSize);
  if (!normalizedListing) return "unknown";
  if (normalizedListing === targetSize) return "exact";
  // Allow half-size tolerance only as mismatch? Keep exact for precision
  return "mismatch";
}

function hasKeyword(title: string, keywords: string[]): string | null {
  const lower = title.toLowerCase();
  for (const kw of keywords) {
    if (lower.includes(kw)) {
      return kw;
    }
  }
  return null;
}

export function filterAndRankListings(
  rawListings: RawListing[],
  product: IdentifiedProduct,
  profile: UserProfile
): {
  ranked: RankedListing[];
  valid: RankedListing[];
  filteredOut: RankedListing[];
} {
  const targetSize = getTargetSize(product, profile);
  const referenceRetail = product.retailRrp;
  const anomalyThreshold = roundCurrency(referenceRetail * 0.25);

  const ranked: RankedListing[] = rawListings.map((listing) => {
    const buyerFee = computeBuyerFee(listing);
    const totalLandedCost = roundCurrency(
      listing.price + listing.shipping + buyerFee
    );

    const filterReasons: string[] = [];
    let isSuspicious = false;

    // 1. Out of stock check
    if (!listing.inStock) {
      filterReasons.push("Out of stock in your size");
    }

    // 2. Accessory / empty box check
    const accessoryHit = hasKeyword(listing.title, ACCESSORY_KEYWORDS);
    if (accessoryHit) {
      filterReasons.push(`Accessory or packaging ("${accessoryHit}")`);
    }

    // 3. Placeholder price check (e.g. "1 € VB" on Kleinanzeigen)
    if (listing.price <= 2 || (listing.isNegotiable && listing.price <= 5)) {
      filterReasons.push('Placeholder price (e.g. "1 € VB")');
      isSuspicious = true;
    }

    // 4. Damage / replica keyword check
    const damageHit = hasKeyword(listing.title, DAMAGE_OR_FAKE_KEYWORDS);
    if (damageHit) {
      filterReasons.push(`Damaged or replica ("${damageHit}")`);
      isSuspicious = true;
    }

    // 5. Price anomaly check (< 25% of RRP)
    if (
      listing.price > 2 &&
      listing.price < anomalyThreshold &&
      !accessoryHit
    ) {
      filterReasons.push(
        `Suspiciously low (<25% of €${Math.round(referenceRetail)} RRP)`
      );
      isSuspicious = true;
    }

    // 6. Size check
    const sizeMatch = checkSizeMatch(listing.size, targetSize);
    if (profile.strictSizeFilter && sizeMatch === "mismatch") {
      filterReasons.push(
        `Wrong size (${listing.size}, need ${targetSize.toUpperCase()})`
      );
    }

    return {
      ...listing,
      buyerFee,
      totalLandedCost,
      filteredOut: filterReasons.length > 0,
      filterReasons,
      isSuspicious,
      sizeMatch,
    };
  });

  // Sort valid listings first by totalLandedCost ascending, then filtered listings
  const sorted = [...ranked].sort((a, b) => {
    if (a.filteredOut !== b.filteredOut) {
      return a.filteredOut ? 1 : -1;
    }
    return a.totalLandedCost - b.totalLandedCost;
  });

  return {
    ranked: sorted,
    valid: sorted.filter((l) => !l.filteredOut),
    filteredOut: sorted.filter((l) => l.filteredOut),
  };
}

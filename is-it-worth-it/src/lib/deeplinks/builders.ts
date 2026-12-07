import type { DeepLink, IdentifiedProduct, Region, UserProfile } from "@/lib/types";

function getVintedHost(region: Region): string {
  switch (region) {
    case "DE":
      return "www.vinted.de";
    case "AT":
      return "www.vinted.at";
    case "FR":
      return "www.vinted.fr";
    case "UK":
      return "www.vinted.co.uk";
    case "US":
      return "www.vinted.com";
  }
}

function getEbayHost(region: Region): string {
  switch (region) {
    case "DE":
      return "www.ebay.de";
    case "AT":
      return "www.ebay.at";
    case "FR":
      return "www.ebay.fr";
    case "UK":
      return "www.ebay.co.uk";
    case "US":
      return "www.ebay.com";
  }
}

function getSizeToken(product: IdentifiedProduct, profile: UserProfile): string {
  if (product.category === "shoes" && profile.shoeSizeEu) {
    return profile.shoeSizeEu;
  }
  if (product.category === "apparel" && profile.clothingSize) {
    return profile.clothingSize;
  }
  return "";
}

export function buildDeepLinks(
  product: IdentifiedProduct,
  profile: UserProfile
): DeepLink[] {
  const size = getSizeToken(product, profile);
  const baseQuery = product.searchQuery || product.canonicalName;
  const queryWithSize = size ? `${baseQuery} ${size}` : baseQuery;
  const encodedBase = encodeURIComponent(baseQuery);
  const encodedWithSize = encodeURIComponent(queryWithSize);

  const vintedHost = getVintedHost(profile.region);
  const ebayHost = getEbayHost(profile.region);

  const kleinanzeigenSlug = encodeURIComponent(
    queryWithSize.toLowerCase().replace(/\s+/g, "-")
  );

  return [
    {
      source: "google_shopping",
      label: "Google Shopping",
      type: "new",
      url: `https://www.google.com/search?tbm=shop&q=${encodedWithSize}`,
      note: "Sorted by live retail offers",
    },
    {
      source: "idealo",
      label: "Idealo",
      type: "new",
      url: `https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=${encodedBase}`,
      note: "EU retail price tracker",
    },
    {
      source: "ebay",
      label: "eBay Secondhand",
      type: "used",
      url: `https://${ebayHost}/sch/i.html?_nkw=${encodedWithSize}&LH_ItemCondition=3000&_sop=15`,
      note: "Used only · Price + Shipping lowest first",
    },
    {
      source: "vinted",
      label: "Vinted",
      type: "used",
      url: `https://${vintedHost}/catalog?search_text=${encodedWithSize}&order=price_low_to_high`,
      note: "Pre-filtered lowest price first",
    },
    {
      source: "kleinanzeigen",
      label: "Kleinanzeigen",
      type: "used",
      url: `https://www.kleinanzeigen.de/s-sortierung:preis/${kleinanzeigenSlug}/k0`,
      note: "Sorted by lowest price",
    },
  ];
}

export function getDeepLinkForSource(
  links: DeepLink[],
  source: DeepLink["source"]
): DeepLink {
  const found = links.find((l) => l.source === source);
  if (found) return found;
  return {
    source,
    label: source,
    type: "used",
    url: "https://www.google.com",
    note: "Direct marketplace search",
  };
}

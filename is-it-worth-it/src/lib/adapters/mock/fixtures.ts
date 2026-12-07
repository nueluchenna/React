import type {
  CheckRequest,
  IdentifiedProduct,
  MarketplaceId,
  RawListing,
  UserProfile,
} from "@/lib/types";

export interface DemoCatalogItem {
  id: string;
  keywords: string[];
  barcodes: string[];
  sampleInStorePrice: number;
  product: IdentifiedProduct;
  listingsBySource: Record<MarketplaceId, Omit<RawListing, "id" | "source" | "sourceLabel" | "type" | "currency">[]>;
}

export const DEMO_CATALOG: DemoCatalogItem[] = [
  {
    id: "adidas-samba-brown",
    keywords: [
      "samba",
      "brown",
      "dark brown",
      "adidas",
      "low-top",
      "minimalist",
      "sneaker",
      "earth strata",
      "ig1963",
      "bd7633",
    ],
    barcodes: ["4066759123456", "IG1963", "BD7633"],
    sampleInStorePrice: 120,
    product: {
      canonicalName: "Adidas Samba OG Earth Strata / Gum",
      brand: "Adidas",
      model: "Samba OG",
      colorway: "Earth Strata / Dark Brown / Gum",
      category: "shoes",
      material: "Suede & Leather",
      articleCode: "IG1963",
      retailRrp: 120,
      confidence: 0.94,
      candidates: [
        "Adidas Samba OG Earth Strata (IG1963)",
        "Adidas Gazelle Indoor Dark Brown",
        "Adidas Handball Spezial Earth Strata",
      ],
      searchQuery: "Adidas Samba OG Earth Strata",
      matchedBy: "text",
    },
    listingsBySource: {
      google_shopping: [
        {
          title: "Adidas Originals Samba OG Earth Strata Dark Brown",
          seller: "Zalando",
          price: 94.95,
          shipping: 0,
          condition: "new",
          size: "43",
          url: "https://www.google.com/search?tbm=shop&q=Adidas+Samba+OG+Earth+Strata",
          inStock: true,
          isNegotiable: false,
        },
        {
          title: "Adidas Samba OG Suede Gum Sole",
          seller: "Snipes",
          price: 109.99,
          shipping: 4.99,
          condition: "new",
          size: "43",
          url: "https://www.google.com/search?tbm=shop&q=Adidas+Samba+OG+Earth+Strata",
          inStock: true,
          isNegotiable: false,
        },
        {
          title: "Adidas Samba OG Flat Replacement Shoelaces Brown 120cm",
          seller: "LaceLab EU",
          price: 7.9,
          shipping: 2.9,
          condition: "new",
          size: "43",
          url: "https://www.google.com/search?tbm=shop&q=Adidas+Samba+laces",
          inStock: true,
          isNegotiable: false,
        },
      ],
      idealo: [
        {
          title: "Adidas Samba OG Earth Strata / Wonder White (IG1963)",
          seller: "Asphaltgold",
          price: 89.0,
          shipping: 4.9,
          condition: "new",
          size: "43",
          url: "https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=Adidas+Samba+OG+IG1963",
          inStock: true,
          isNegotiable: false,
        },
        {
          title: "Adidas Samba OG Earth Strata",
          seller: "43einhalb",
          price: 99.95,
          shipping: 0,
          condition: "new",
          size: "41",
          url: "https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=Adidas+Samba+OG+IG1963",
          inStock: true,
          isNegotiable: false,
        },
      ],
      ebay: [
        {
          title: "Adidas Samba OG Earth Strata EU 43 - Worn Twice w/ Box",
          seller: "sneaker_archiv_berlin",
          price: 68.0,
          shipping: 5.49,
          condition: "like_new",
          size: "43",
          url: "https://www.ebay.de/sch/i.html?_nkw=Adidas+Samba+OG+Earth+Strata+43&LH_ItemCondition=3000&_sop=15",
          inStock: true,
          isNegotiable: false,
          postedAgo: "3h ago",
        },
        {
          title: "Adidas Samba OG Dark Brown - EMPTY BOX ONLY / Nur Karton",
          seller: "boxcollector99",
          price: 12.0,
          shipping: 4.5,
          condition: "good",
          size: "43",
          url: "https://www.ebay.de/sch/i.html?_nkw=Adidas+Samba+OG+Earth+Strata+43",
          inStock: true,
          isNegotiable: false,
          postedAgo: "1d ago",
        },
        {
          title: "Adidas Samba OG Brown Suede Size 43",
          seller: "vintage_kicks_de",
          price: 76.0,
          shipping: 4.99,
          condition: "very_good",
          size: "43",
          url: "https://www.ebay.de/sch/i.html?_nkw=Adidas+Samba+OG+Earth+Strata+43&LH_ItemCondition=3000&_sop=15",
          inStock: true,
          isNegotiable: false,
          postedAgo: "9h ago",
        },
      ],
      vinted: [
        {
          title: "Adidas Samba OG dunkelbraun Wildleder 43",
          seller: "lena.k.muc",
          price: 58.0,
          shipping: 3.99,
          condition: "very_good",
          size: "43",
          url: "https://www.vinted.de/catalog?search_text=Adidas+Samba+OG+Earth+Strata+43&order=price_low_to_high",
          inStock: true,
          isNegotiable: false,
          postedAgo: "42m ago",
        },
        {
          title: "Adidas Samba braun 43 (kleines Loch an Ferse, stark beschädigt)",
          seller: "flohmarkt_tom",
          price: 24.0,
          shipping: 3.99,
          condition: "fair",
          size: "43",
          url: "https://www.vinted.de/catalog?search_text=Adidas+Samba+OG+Earth+Strata+43&order=price_low_to_high",
          inStock: true,
          isNegotiable: false,
          postedAgo: "2d ago",
        },
        {
          title: "Adidas Samba OG Earth Strata neu mit Etikett",
          seller: "marcel_hh",
          price: 74.0,
          shipping: 4.49,
          condition: "new_with_tags",
          size: "43",
          url: "https://www.vinted.de/catalog?search_text=Adidas+Samba+OG+Earth+Strata+43&order=price_low_to_high",
          inStock: true,
          isNegotiable: false,
          postedAgo: "5h ago",
        },
      ],
      kleinanzeigen: [
        {
          title: "Adidas Samba OG braun Gr. 43 top Zustand",
          seller: "Privat · Berlin-Kreuzberg",
          price: 55.0,
          shipping: 5.49,
          condition: "very_good",
          size: "43",
          url: "https://www.kleinanzeigen.de/s-sortierung:preis/adidas-samba-og-earth-strata-43/k0",
          inStock: true,
          isNegotiable: true,
          postedAgo: "1h ago",
        },
        {
          title: "Adidas Samba braun 43 1 € VB macht Angebote",
          seller: "Privat · Köln",
          price: 1.0,
          shipping: 5.49,
          condition: "good",
          size: "43",
          url: "https://www.kleinanzeigen.de/s-sortierung:preis/adidas-samba-og-earth-strata-43/k0",
          inStock: true,
          isNegotiable: true,
          postedAgo: "4h ago",
        },
        {
          title: "Adidas Samba OG Earth Strata 43 (UA Batch / Replica)",
          seller: "Privat · Hamburg",
          price: 22.0,
          shipping: 5.49,
          condition: "new",
          size: "43",
          url: "https://www.kleinanzeigen.de/s-sortierung:preis/adidas-samba-og-earth-strata-43/k0",
          inStock: true,
          isNegotiable: false,
          postedAgo: "6h ago",
        },
      ],
    },
  },
  {
    id: "carhartt-detroit-jacket",
    keywords: [
      "carhartt",
      "detroit",
      "jacket",
      "work jacket",
      "canvas",
      "hamilton brown",
      "wip",
      "jacke",
    ],
    barcodes: ["4058459991122", "I028424"],
    sampleInStorePrice: 229,
    product: {
      canonicalName: "Carhartt WIP Detroit Jacket Hamilton Brown",
      brand: "Carhartt WIP",
      model: "Detroit Jacket",
      colorway: "Hamilton Brown / Tobacco",
      category: "apparel",
      material: "12oz Organic Dearborn Canvas",
      articleCode: "I028424",
      retailRrp: 239,
      confidence: 0.92,
      candidates: [
        "Carhartt WIP Detroit Jacket Hamilton Brown",
        "Carhartt WIP OG Detroit Jacket Aged Canvas",
      ],
      searchQuery: "Carhartt WIP Detroit Jacket Hamilton Brown",
      matchedBy: "text",
    },
    listingsBySource: {
      google_shopping: [
        {
          title: "Carhartt WIP Detroit Jacket Hamilton Brown",
          seller: "BSTN",
          price: 189.0,
          shipping: 0,
          condition: "new",
          size: "M",
          url: "https://www.google.com/search?tbm=shop&q=Carhartt+WIP+Detroit+Jacket+Hamilton+Brown",
          inStock: true,
          isNegotiable: false,
        },
        {
          title: "Carhartt WIP Detroit Jacket",
          seller: "Carhartt WIP Official",
          price: 239.0,
          shipping: 0,
          condition: "new",
          size: "M",
          url: "https://www.google.com/search?tbm=shop&q=Carhartt+WIP+Detroit+Jacket+Hamilton+Brown",
          inStock: true,
          isNegotiable: false,
        },
      ],
      idealo: [
        {
          title: "Carhartt WIP Detroit Jacket (Hamilton Brown)",
          seller: "HHV",
          price: 179.95,
          shipping: 4.95,
          condition: "new",
          size: "M",
          url: "https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=Carhartt+WIP+Detroit+Jacket",
          inStock: true,
          isNegotiable: false,
        },
      ],
      ebay: [
        {
          title: "Carhartt WIP Detroit Jacket M Hamilton Brown - Clean",
          seller: "workwear_nord",
          price: 138.0,
          shipping: 6.99,
          condition: "very_good",
          size: "M",
          url: "https://www.ebay.de/sch/i.html?_nkw=Carhartt+WIP+Detroit+Jacket+M&LH_ItemCondition=3000&_sop=15",
          inStock: true,
          isNegotiable: false,
          postedAgo: "5h ago",
        },
      ],
      vinted: [
        {
          title: "Carhartt WIP Detroit Jacke braun Gr. M",
          seller: "jonas_archive",
          price: 118.0,
          shipping: 4.49,
          condition: "very_good",
          size: "M",
          url: "https://www.vinted.de/catalog?search_text=Carhartt+WIP+Detroit+Jacket+M&order=price_low_to_high",
          inStock: true,
          isNegotiable: false,
          postedAgo: "28m ago",
        },
        {
          title: "Carhartt WIP Detroit Jacket XL Hamilton Brown",
          seller: "streetwear_muc",
          price: 105.0,
          shipping: 4.49,
          condition: "good",
          size: "XL",
          url: "https://www.vinted.de/catalog?search_text=Carhartt+WIP+Detroit+Jacket+M&order=price_low_to_high",
          inStock: true,
          isNegotiable: false,
          postedAgo: "7h ago",
        },
      ],
      kleinanzeigen: [
        {
          title: "Carhartt WIP Detroit Jacket Gr. M Hamilton Brown",
          seller: "Privat · München",
          price: 125.0,
          shipping: 6.99,
          condition: "like_new",
          size: "M",
          url: "https://www.kleinanzeigen.de/s-sortierung:preis/carhartt-wip-detroit-jacket-m/k0",
          inStock: true,
          isNegotiable: true,
          postedAgo: "2h ago",
        },
        {
          title: "Carhartt Detroit Jacke VB",
          seller: "Privat · Leipzig",
          price: 1.0,
          shipping: 6.99,
          condition: "good",
          size: "M",
          url: "https://www.kleinanzeigen.de/s-sortierung:preis/carhartt-wip-detroit-jacket-m/k0",
          inStock: true,
          isNegotiable: true,
          postedAgo: "1d ago",
        },
      ],
    },
  },
  {
    id: "sony-wh1000xm5",
    keywords: [
      "sony",
      "xm5",
      "wh-1000xm5",
      "headphones",
      "kopfhörer",
      "noise cancelling",
      "anc",
    ],
    barcodes: ["4548736132580", "WH1000XM5"],
    sampleInStorePrice: 249,
    product: {
      canonicalName: "Sony WH-1000XM5 Wireless ANC Headphones",
      brand: "Sony",
      model: "WH-1000XM5",
      colorway: "Midnight Black",
      category: "electronics",
      material: "Matte Composite & Soft Fit Leather",
      articleCode: "WH1000XM5B",
      retailRrp: 329,
      confidence: 0.96,
      candidates: [
        "Sony WH-1000XM5 Black",
        "Sony WH-1000XM4 Black",
      ],
      searchQuery: "Sony WH-1000XM5",
      matchedBy: "text",
    },
    listingsBySource: {
      google_shopping: [
        {
          title: "Sony WH-1000XM5 Bluetooth Over-Ear Headphones Black",
          seller: "MediaMarkt",
          price: 269.0,
          shipping: 0,
          condition: "new",
          url: "https://www.google.com/search?tbm=shop&q=Sony+WH-1000XM5",
          inStock: true,
          isNegotiable: false,
        },
        {
          title: "Sony WH-1000XM5 Carrying Case Only",
          seller: "AudioParts24",
          price: 24.9,
          shipping: 3.9,
          condition: "new",
          url: "https://www.google.com/search?tbm=shop&q=Sony+WH-1000XM5+case",
          inStock: true,
          isNegotiable: false,
        },
      ],
      idealo: [
        {
          title: "Sony WH-1000XM5 Schwarz",
          seller: "Coolblue",
          price: 259.0,
          shipping: 0,
          condition: "new",
          url: "https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=Sony+WH-1000XM5",
          inStock: true,
          isNegotiable: false,
        },
      ],
      ebay: [
        {
          title: "Sony WH-1000XM5 Black - Like New w/ Case & Cable",
          seller: "tech_resale_de",
          price: 195.0,
          shipping: 5.99,
          condition: "like_new",
          url: "https://www.ebay.de/sch/i.html?_nkw=Sony+WH-1000XM5&LH_ItemCondition=3000&_sop=15",
          inStock: true,
          isNegotiable: false,
          postedAgo: "6h ago",
        },
      ],
      vinted: [
        {
          title: "Sony WH-1000XM5 Kopfhörer schwarz kaum genutzt",
          seller: "tim_berlin",
          price: 185.0,
          shipping: 4.99,
          condition: "very_good",
          url: "https://www.vinted.de/catalog?search_text=Sony+WH-1000XM5&order=price_low_to_high",
          inStock: true,
          isNegotiable: false,
          postedAgo: "1h ago",
        },
      ],
      kleinanzeigen: [
        {
          title: "Sony WH-1000XM5 Schwarz inkl. OVP & Rechnung",
          seller: "Privat · Frankfurt",
          price: 180.0,
          shipping: 5.49,
          condition: "very_good",
          url: "https://www.kleinanzeigen.de/s-sortierung:preis/sony-wh-1000xm5/k0",
          inStock: true,
          isNegotiable: true,
          postedAgo: "3h ago",
        },
        {
          title: "Sony WH-1000XM5 defekt Bügel gebrochen",
          seller: "Privat · Dortmund",
          price: 55.0,
          shipping: 5.49,
          condition: "fair",
          url: "https://www.kleinanzeigen.de/s-sortierung:preis/sony-wh-1000xm5/k0",
          inStock: true,
          isNegotiable: false,
          postedAgo: "2d ago",
        },
      ],
    },
  },
];

export function matchDemoCatalogItem(request: CheckRequest): DemoCatalogItem | null {
  const barcode = request.barcode?.trim().toLowerCase() ?? "";
  if (barcode) {
    const byBarcode = DEMO_CATALOG.find((item) =>
      item.barcodes.some((code) => code.toLowerCase() === barcode)
    );
    if (byBarcode) return byBarcode;
  }

  const haystack = `${request.query ?? ""} ${request.imageLabel ?? ""}`
    .trim()
    .toLowerCase();

  if (!haystack && request.imageDataUrl) {
    // Default demo photo resolves to the Samba OG showcase
    return DEMO_CATALOG[0];
  }

  let bestItem: DemoCatalogItem | null = null;
  let bestScore = 0;

  for (const item of DEMO_CATALOG) {
    let score = 0;
    for (const kw of item.keywords) {
      if (haystack.includes(kw)) {
        score += kw.length > 4 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestItem;
}

export function buildDynamicMockProduct(request: CheckRequest): IdentifiedProduct {
  const cleaned = (request.query || request.imageLabel || "Everyday Sneaker").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const brand = words[0] ? capitalize(words[0]) : "Studio";
  const model = words.slice(1).join(" ") || "Classic Edition";

  const lower = cleaned.toLowerCase();
  const category: IdentifiedProduct["category"] =
    lower.includes("shoe") ||
    lower.includes("sneaker") ||
    lower.includes("boot") ||
    lower.includes("nike") ||
    lower.includes("adidas") ||
    lower.includes("new balance") ||
    lower.includes("salomon")
      ? "shoes"
      : lower.includes("jacket") ||
          lower.includes("hoodie") ||
          lower.includes("coat") ||
          lower.includes("shirt") ||
          lower.includes("jeans")
        ? "apparel"
        : lower.includes("headphone") ||
            lower.includes("camera") ||
            lower.includes("watch") ||
            lower.includes("sony") ||
            lower.includes("apple")
          ? "electronics"
          : "other";

  const retailRrp = request.inStorePrice
    ? Math.max(40, Math.round(request.inStorePrice * 1.05))
    : 130;

  return {
    canonicalName: `${brand} ${model}`.trim(),
    brand,
    model,
    colorway: "Standard",
    category,
    retailRrp,
    confidence: 0.84,
    candidates: [`${brand} ${model}`.trim()],
    searchQuery: cleaned,
    matchedBy: request.barcode
      ? "barcode"
      : request.imageDataUrl
        ? "vision"
        : "text",
  };
}

export function buildDynamicMockListings(
  source: MarketplaceId,
  sourceLabel: string,
  type: "new" | "used",
  product: IdentifiedProduct,
  profile: UserProfile
): RawListing[] {
  const base = product.retailRrp;
  const targetSize =
    product.category === "shoes"
      ? profile.shoeSizeEu
      : product.category === "apparel"
        ? profile.clothingSize
        : undefined;

  if (source === "google_shopping") {
    return [
      {
        id: `${source}-1`,
        source,
        sourceLabel,
        type,
        title: `${product.canonicalName} — Authorized Retailer`,
        seller: "Zalando",
        price: Math.round(base * 0.86),
        shipping: 0,
        currency: profile.currency,
        condition: "new",
        size: targetSize,
        url: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(product.searchQuery)}`,
        inStock: true,
        isNegotiable: false,
      },
      {
        id: `${source}-2`,
        source,
        sourceLabel,
        type,
        title: `${product.canonicalName} Official Store`,
        seller: "Breuninger",
        price: Math.round(base * 0.95),
        shipping: 4.95,
        currency: profile.currency,
        condition: "new",
        size: targetSize,
        url: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(product.searchQuery)}`,
        inStock: true,
        isNegotiable: false,
      },
    ];
  }

  if (source === "idealo") {
    return [
      {
        id: `${source}-1`,
        source,
        sourceLabel,
        type,
        title: `${product.canonicalName} (Best EU Retail)`,
        seller: "HHV",
        price: Math.round(base * 0.82),
        shipping: 4.9,
        currency: profile.currency,
        condition: "new",
        size: targetSize,
        url: `https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=${encodeURIComponent(product.searchQuery)}`,
        inStock: true,
        isNegotiable: false,
      },
    ];
  }

  if (source === "ebay") {
    return [
      {
        id: `${source}-1`,
        source,
        sourceLabel,
        type,
        title: `${product.canonicalName} — Great Condition`,
        seller: "verified_resell_eu",
        price: Math.round(base * 0.62),
        shipping: 5.49,
        currency: profile.currency,
        condition: "very_good",
        size: targetSize,
        url: `https://www.ebay.de/sch/i.html?_nkw=${encodeURIComponent(product.searchQuery)}&LH_ItemCondition=3000&_sop=15`,
        inStock: true,
        isNegotiable: false,
        postedAgo: "4h ago",
      },
    ];
  }

  if (source === "vinted") {
    return [
      {
        id: `${source}-1`,
        source,
        sourceLabel,
        type,
        title: `${product.canonicalName} kaum getragen`,
        seller: "secondhand_berlin",
        price: Math.round(base * 0.54),
        shipping: 3.99,
        currency: profile.currency,
        condition: "very_good",
        size: targetSize,
        url: `https://www.vinted.de/catalog?search_text=${encodeURIComponent(product.searchQuery)}&order=price_low_to_high`,
        inStock: true,
        isNegotiable: false,
        postedAgo: "50m ago",
      },
    ];
  }

  return [
    {
      id: `${source}-1`,
      source,
      sourceLabel,
      type,
      title: `${product.canonicalName} top Zustand`,
      seller: "Privat · Berlin",
      price: Math.round(base * 0.56),
      shipping: 5.49,
      currency: profile.currency,
      condition: "very_good",
      size: targetSize,
      url: `https://www.kleinanzeigen.de/s-sortierung:preis/${encodeURIComponent(product.searchQuery.toLowerCase().replace(/\s+/g, "-"))}/k0`,
      inStock: true,
      isNegotiable: true,
      postedAgo: "2h ago",
    },
    {
      id: `${source}-placeholder`,
      source,
      sourceLabel,
      type,
      title: `${product.canonicalName} 1 € VB`,
      seller: "Privat · Hamburg",
      price: 1,
      shipping: 5.49,
      currency: profile.currency,
      condition: "good",
      size: targetSize,
      url: `https://www.kleinanzeigen.de/s-sortierung:preis/${encodeURIComponent(product.searchQuery.toLowerCase().replace(/\s+/g, "-"))}/k0`,
      inStock: true,
      isNegotiable: true,
      postedAgo: "5h ago",
    },
  ];
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

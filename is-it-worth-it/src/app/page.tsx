"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { BarcodeScannerModal } from "@/components/scan/BarcodeScannerModal";
import { IdentifiedBanner } from "@/components/scan/IdentifiedBanner";
import { ListingFeed } from "@/components/scan/ListingFeed";
import {
  ScanInputCard,
  type DemoPreset,
} from "@/components/scan/ScanInputCard";
import { VerdictCard } from "@/components/scan/VerdictCard";
import { trackEvent } from "@/lib/analytics";
import {
  appendScanHistory,
  DEFAULT_PROFILE,
  loadUserProfile,
} from "@/lib/storage";
import type {
  DeepLink,
  IdentifiedProduct,
  MarketplaceId,
  SourceUpdatePayload,
  StreamEvent,
  UserProfile,
  Verdict,
} from "@/lib/types";

const ALL_SOURCES: { id: MarketplaceId; label: string; used: boolean }[] = [
  { id: "google_shopping", label: "Google Shopping", used: false },
  { id: "idealo", label: "Idealo", used: false },
  { id: "ebay", label: "eBay", used: true },
  { id: "vinted", label: "Vinted", used: true },
  { id: "kleinanzeigen", label: "Kleinanzeigen", used: true },
];

export default function HomePage() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [query, setQuery] = useState("");
  const [barcode, setBarcode] = useState("");
  const [inStorePrice, setInStorePrice] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageLabel, setImageLabel] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);

  const [isChecking, setIsChecking] = useState(false);
  const [stageMessage, setStageMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [identified, setIdentified] = useState<{
    product: IdentifiedProduct;
    latencyMs: number;
  } | null>(null);
  const [sources, setSources] = useState<
    Partial<Record<MarketplaceId, SourceUpdatePayload>>
  >({});
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [deepLinks, setDeepLinks] = useState<DeepLink[]>([]);
  const [totalLatencyMs, setTotalLatencyMs] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setProfile(loadUserProfile());
  }, []);

  const expectedSources = ALL_SOURCES.filter(
    (s) => profile.includeSecondhand || !s.used
  );

  const resetResults = () => {
    setIdentified(null);
    setSources({});
    setVerdict(null);
    setDeepLinks([]);
    setTotalLatencyMs(null);
    setErrorMessage(null);
  };

  const runCheck = async (overrides?: {
    query?: string;
    barcode?: string;
    inStorePrice?: string;
  }) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const effectiveQuery = overrides?.query ?? query;
    const effectiveBarcode = overrides?.barcode ?? barcode;
    const effectivePriceStr = overrides?.inStorePrice ?? inStorePrice;
    const parsedPrice = effectivePriceStr.trim()
      ? Number.parseFloat(effectivePriceStr)
      : null;

    resetResults();
    setIsChecking(true);
    setStageMessage("Starting price check...");

    const checkStartedAt = Date.now();
    trackEvent("price_check_started", {
      hasImage: Boolean(imagePreview),
      hasBarcode: Boolean(effectiveBarcode.trim()),
      hasInStorePrice: Boolean(parsedPrice && parsedPrice > 0),
      region: profile.region,
    });

    let latestProduct: IdentifiedProduct | null = null;
    let latestListingCount = 0;

    try {
      const response = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          query: effectiveQuery,
          barcode: effectiveBarcode,
          imageDataUrl: imagePreview ?? undefined,
          imageLabel: imageLabel || undefined,
          inStorePrice:
            parsedPrice !== null && Number.isFinite(parsedPrice) && parsedPrice > 0
              ? parsedPrice
              : null,
          profile,
        }),
      });

      if (!response.ok || !response.body) {
        const errJson = await response.json().catch(() => null);
        throw new Error(errJson?.error || "Failed to run price check.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const dataLine = chunk
            .split("\n")
            .find((line) => line.startsWith("data: "));
          if (!dataLine) continue;

          const event = JSON.parse(dataLine.slice(6)) as StreamEvent;

          switch (event.type) {
            case "stage":
              setStageMessage(event.message);
              break;
            case "identified":
              latestProduct = event.product;
              setIdentified({
                product: event.product,
                latencyMs: event.latencyMs,
              });
              break;
            case "source_update":
              latestListingCount += event.payload.listings.filter(
                (l) => !l.filteredOut
              ).length;
              setSources((prev) => ({
                ...prev,
                [event.payload.source]: event.payload,
              }));
              break;
            case "verdict":
              setVerdict(event.verdict);
              setDeepLinks(event.deepLinks);
              if (latestProduct) {
                const bestSavings = Math.max(
                  event.verdict.savingsVsNew ?? 0,
                  event.verdict.savingsVsUsed ?? 0,
                  0
                );
                trackEvent("verdict_received", {
                  verdict: event.verdict.kind,
                  matchedBy: latestProduct.matchedBy,
                  bestSavings: Math.round(bestSavings * 100) / 100,
                  latencyMs: Date.now() - checkStartedAt,
                  region: profile.region,
                });
                appendScanHistory({
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  createdAt: new Date().toISOString(),
                  query:
                    effectiveQuery ||
                    effectiveBarcode ||
                    latestProduct.canonicalName,
                  product: latestProduct,
                  verdict: event.verdict,
                  deepLinks: event.deepLinks,
                  totalListings: latestListingCount,
                });
              }
              break;
            case "done":
              setTotalLatencyMs(event.totalLatencyMs);
              setStageMessage(null);
              break;
            case "error":
              setErrorMessage(event.message);
              break;
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setErrorMessage(
          err instanceof Error ? err.message : "Something went wrong."
        );
      }
    } finally {
      setIsChecking(false);
      setStageMessage(null);
    }
  };

  const handleSelectPreset = (preset: DemoPreset) => {
    setQuery(preset.query);
    setBarcode(preset.barcode ?? "");
    setInStorePrice(String(preset.inStorePrice));
    void runCheck({
      query: preset.query,
      barcode: preset.barcode ?? "",
      inStorePrice: String(preset.inStorePrice),
    });
  };

  const hasResults = Boolean(identified || verdict || Object.keys(sources).length > 0);

  return (
    <div className="space-y-8">
      {/* Editorial Hero */}
      <header className="space-y-2">
        <p className="text-sm font-medium text-[#526077]">
          New retail vs. secondhand in seconds
        </p>
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1221] tracking-tight">
            Standing in a store? Check before you buy.
          </h1>
          {hasResults && !isChecking && (
            <button
              type="button"
              onClick={() => {
                resetResults();
                setQuery("");
                setBarcode("");
                setInStorePrice("");
                setImagePreview(null);
                setImageLabel("");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-xs transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New check</span>
            </button>
          )}
        </div>
      </header>

      {/* Input Card */}
      <ScanInputCard
        query={query}
        barcode={barcode}
        inStorePrice={inStorePrice}
        imagePreview={imagePreview}
        imageLabel={imageLabel}
        profile={profile}
        isChecking={isChecking}
        onQueryChange={setQuery}
        onBarcodeChange={setBarcode}
        onInStorePriceChange={setInStorePrice}
        onImageSelect={(url, label) => {
          setImagePreview(url);
          setImageLabel(label);
        }}
        onOpenBarcodeScanner={() => setScannerOpen(true)}
        onSubmit={() => void runCheck()}
        onSelectPreset={handleSelectPreset}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setBarcode(code);
          trackEvent("barcode_scanned", { codeLength: code.length });
          void runCheck({ barcode: code });
        }}
      />

      {/* Live Streaming Stage Pill */}
      {isChecking && stageMessage && (
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>{stageMessage}</span>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="rounded-2xl bg-[#FEE2E2] text-[#BE123C] px-4 py-3 text-sm font-semibold">
          {errorMessage}
        </div>
      )}

      {/* Stage D: Verdict Card (appears at top once computed) */}
      {verdict && <VerdictCard verdict={verdict} />}

      {/* Stage A: Identified Product Banner */}
      {identified && (
        <IdentifiedBanner
          product={identified.product}
          latencyMs={identified.latencyMs}
          currency={profile.currency}
        />
      )}

      {/* Stage B & C: Progressive Marketplace Feed + Filtered Junk + Deep Links */}
      {hasResults && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Live Marketplace Breakdown
            </h2>
            {totalLatencyMs !== null && (
              <span className="text-xs text-[#7C8BA1] tabular-nums">
                Completed in {(totalLatencyMs / 1000).toFixed(2)}s
              </span>
            )}
          </div>
          <ListingFeed
            sources={sources}
            expectedSources={expectedSources}
            deepLinks={deepLinks}
            isChecking={isChecking}
            currency={profile.currency}
          />
        </div>
      )}
    </div>
  );
}

"use client";

import { useRef } from "react";
import {
  Barcode,
  Camera,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type { UserProfile } from "@/lib/types";

export interface DemoPreset {
  label: string;
  query: string;
  inStorePrice: number;
  barcode?: string;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    label: "Adidas Samba OG · €120",
    query: "minimalist dark brown low-top adidas samba sneaker",
    inStorePrice: 120,
    barcode: "IG1963",
  },
  {
    label: "Carhartt Detroit Jacket · €229",
    query: "Carhartt WIP Detroit Jacket Hamilton Brown",
    inStorePrice: 229,
  },
  {
    label: "Sony WH-1000XM5 · €249",
    query: "Sony WH-1000XM5 Black",
    inStorePrice: 249,
  },
];

interface ScanInputCardProps {
  query: string;
  barcode: string;
  inStorePrice: string;
  imagePreview: string | null;
  imageLabel: string;
  profile: UserProfile;
  isChecking: boolean;
  onQueryChange: (val: string) => void;
  onBarcodeChange: (val: string) => void;
  onInStorePriceChange: (val: string) => void;
  onImageSelect: (dataUrl: string | null, label: string) => void;
  onOpenBarcodeScanner: () => void;
  onSubmit: () => void;
  onSelectPreset: (preset: DemoPreset) => void;
}

export function ScanInputCard({
  query,
  barcode,
  inStorePrice,
  imagePreview,
  imageLabel,
  profile,
  isChecking,
  onQueryChange,
  onBarcodeChange,
  onInStorePriceChange,
  onImageSelect,
  onOpenBarcodeScanner,
  onSubmit,
  onSelectPreset,
}: ScanInputCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currencySymbol =
    profile.currency === "GBP" ? "£" : profile.currency === "USD" ? "$" : "€";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onImageSelect(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const canSubmit =
    !isChecking &&
    (query.trim().length > 0 ||
      barcode.trim().length > 0 ||
      Boolean(imagePreview));

  return (
    <section className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) onSubmit();
        }}
        className="space-y-4"
      >
        {/* Photo preview if attached */}
        {imagePreview && (
          <div className="bg-white rounded-2xl p-3 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
            <div className="flex items-center gap-3 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagePreview}
                alt="Uploaded item"
                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#F4F6F9]"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0B1221] truncate">
                  {imageLabel || "In-store photo"}
                </p>
                <p className="text-xs text-[#526077]">
                  Ready for visual product identification
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onImageSelect(null, "");
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              aria-label="Remove photo"
              className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Primary Query Input */}
        <div className="space-y-1.5">
          <label
            htmlFor="product-query"
            className="text-xs font-semibold uppercase tracking-wider text-[#526077]"
          >
            Item name or vague description
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#7C8BA1] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="product-query"
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder='e.g. "minimalist dark brown low-top sneaker" or "Adidas Samba OG"'
              className="w-full bg-white border border-[#E2E8F0] focus:border-[#2563EB] rounded-2xl pl-11 pr-4 py-3 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
            />
          </div>
        </div>

        {/* In-store Price + Article Code / Barcode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="instore-price"
              className="text-xs font-semibold uppercase tracking-wider text-[#526077]"
            >
              In-store price tag (optional)
            </label>
            <div className="relative">
              <span className="text-sm font-semibold text-[#526077] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                {currencySymbol}
              </span>
              <input
                id="instore-price"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={inStorePrice}
                onChange={(e) => onInStorePriceChange(e.target.value)}
                placeholder="120.00"
                className="w-full bg-white border border-[#E2E8F0] focus:border-[#2563EB] rounded-2xl pl-9 pr-4 py-2.5 text-sm font-semibold text-[#0B1221] tabular-nums placeholder:text-[#7C8BA1] placeholder:font-normal focus:outline-none transition"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="barcode-input"
              className="text-xs font-semibold uppercase tracking-wider text-[#526077]"
            >
              Article code or EAN (optional)
            </label>
            <div className="relative">
              <Barcode className="w-4 h-4 text-[#7C8BA1] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="barcode-input"
                type="text"
                value={barcode}
                onChange={(e) => onBarcodeChange(e.target.value)}
                placeholder="e.g. IG1963 or 4066759..."
                className="w-full bg-white border border-[#E2E8F0] focus:border-[#2563EB] rounded-2xl pl-11 pr-4 py-2.5 text-sm text-[#0B1221] tabular-nums placeholder:text-[#7C8BA1] focus:outline-none transition"
              />
            </div>
          </div>
        </div>

        {/* Hidden camera / file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Pill Action Rail */}
        <div className="flex items-center gap-2.5 flex-wrap pt-1">
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition cursor-pointer"
          >
            {isChecking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Checking prices...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Is it worth it?</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Snap photo / tag</span>
          </button>

          <button
            type="button"
            onClick={onOpenBarcodeScanner}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer"
          >
            <Barcode className="w-4 h-4" />
            <span>Scan barcode</span>
          </button>

          <span className="text-xs text-[#526077] ml-auto tabular-nums">
            Profile: EU {profile.shoeSizeEu} · {profile.clothingSize} ·{" "}
            {profile.region}
          </span>
        </div>
      </form>

      {/* Quick-Try Demo Presets */}
      <div className="pt-3 border-t border-[#E2E8F0]/70 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
          Quick demo checks
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          {DEMO_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={isChecking}
              onClick={() => onSelectPreset(preset)}
              className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white hover:bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition cursor-pointer tabular-nums disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

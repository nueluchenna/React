"use client";

import { useEffect, useState } from "react";
import { Check, Save } from "lucide-react";
import {
  DEFAULT_PROFILE,
  loadUserProfile,
  saveUserProfile,
} from "@/lib/storage";
import { trackEvent } from "@/lib/analytics";
import type { Region, UserProfile } from "@/lib/types";

const SHOE_SIZES = [
  "36",
  "37",
  "38",
  "39",
  "40",
  "41",
  "42",
  "42.5",
  "43",
  "44",
  "44.5",
  "45",
  "46",
  "47",
];

const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

const REGIONS: { code: Region; label: string; currency: UserProfile["currency"] }[] = [
  { code: "DE", label: "Germany (DE)", currency: "EUR" },
  { code: "AT", label: "Austria (AT)", currency: "EUR" },
  { code: "FR", label: "France (FR)", currency: "EUR" },
  { code: "UK", label: "United Kingdom (UK)", currency: "GBP" },
  { code: "US", label: "United States (US)", currency: "USD" },
];

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setProfile(loadUserProfile());
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveUserProfile(profile);
    setProfile(updated);
    trackEvent("profile_updated", {
      region: updated.region,
      strictSizeFilter: updated.strictSizeFilter,
      includeSecondhand: updated.includeSecondhand,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-medium text-[#526077]">
          Auto-filter wrong sizes & local marketplaces
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1221] tracking-tight">
          Sizes & Region Profile
        </h1>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Sizes Card */}
        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Your Sizes
          </h2>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0B1221]">
              Shoe Size (EU)
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {SHOE_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setProfile({ ...profile, shoeSizeEu: size })}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold tabular-nums transition cursor-pointer ${
                    profile.shoeSizeEu === size
                      ? "bg-[#2563EB] text-white"
                      : "bg-white text-[#0B1221] hover:bg-[#EBF0F5]"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0B1221]">
              Clothing Size
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {CLOTHING_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setProfile({ ...profile, clothingSize: size })}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    profile.clothingSize === size
                      ? "bg-[#2563EB] text-white"
                      : "bg-white text-[#0B1221] hover:bg-[#EBF0F5]"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Region & Filtering Card */}
        <section className="bg-[#F4F6F9] rounded-3xl p-6 space-y-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Region & Filter Preferences
          </h2>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0B1221]">
              Marketplace Region
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {REGIONS.map((r) => (
                <button
                  key={r.code}
                  type="button"
                  onClick={() =>
                    setProfile({
                      ...profile,
                      region: r.code,
                      currency: r.currency,
                    })
                  }
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                    profile.region === r.code
                      ? "bg-[#0B1221] text-white"
                      : "bg-white text-[#0B1221] hover:bg-[#EBF0F5]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-[#0B1221]">
                  Strict size matching
                </p>
                <p className="text-xs text-[#526077]">
                  Automatically move wrong-size bargains to Filtered Out.
                </p>
              </div>
              <input
                type="checkbox"
                checked={profile.strictSizeFilter}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    strictSizeFilter: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#2563EB] cursor-pointer"
              />
            </label>

            <label className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-[#0B1221]">
                  Include secondhand marketplaces
                </p>
                <p className="text-xs text-[#526077]">
                  Compare eBay, Vinted, and Kleinanzeigen alongside new retail.
                </p>
              </div>
              <input
                type="checkbox"
                checked={profile.includeSecondhand}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    includeSecondhand: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#2563EB] cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* Save Pill */}
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition cursor-pointer"
          >
            {saved ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save profile</span>
              </>
            )}
          </button>
          {saved && (
            <span className="text-xs font-semibold text-[#0D9488]">
              Applied to all future checks
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

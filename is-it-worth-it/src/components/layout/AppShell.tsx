"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Clock,
  ScanSearch,
  SlidersHorizontal,
  Tag,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Check", icon: ScanSearch },
  { href: "/history", label: "History", icon: Clock },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/profile", label: "Profile", icon: SlidersHorizontal },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [runtimeMode, setRuntimeMode] = useState<"mock" | "hybrid" | "live">(
    "mock"
  );

  useEffect(() => {
    fetch("/api/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mode?: "mock" | "hybrid" | "live" } | null) => {
        if (data?.mode) setRuntimeMode(data.mode);
      })
      .catch(() => {
        // Keep default mock indicator
      });
  }, []);

  const statusLabel =
    runtimeMode === "live"
      ? "Live Mode"
      : runtimeMode === "hybrid"
        ? "Hybrid Mode"
        : "Demo Mode";

  const statusDot =
    runtimeMode === "live"
      ? "bg-[#0D9488]"
      : runtimeMode === "hybrid"
        ? "bg-[#2563EB]"
        : "bg-[#0D9488]";

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-4xl w-full h-full mx-auto px-5 sm:px-8 flex items-center justify-between gap-4">
          {/* Left: Brand Mark */}
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <span className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4 text-white" strokeWidth={2.2} />
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
            </span>
            <span className="font-display font-extrabold text-[#0B1221] text-lg tracking-tight">
              worth it
            </span>
          </Link>

          {/* Center: Desktop Nav */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-4 py-2 text-sm transition ${
                    active
                      ? "bg-[#EBF0F5] text-[#0B1221] font-semibold"
                      : "text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Status Pill */}
          <Link
            href="/analytics"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] transition"
          >
            <span className={`w-2 h-2 rounded-full ${statusDot}`} />
            <span>{statusLabel}</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl w-full mx-auto px-5 sm:px-8 pt-6 sm:pt-10 pb-28 space-y-8 flex-1">
        {children}
      </main>

      {/* Flat Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6EAF0] px-2 py-2 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-full transition ${
                active
                  ? "text-[#0B1221] font-semibold"
                  : "text-[#7C8BA1] font-medium"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.7} />
              <span className="text-[11px] leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

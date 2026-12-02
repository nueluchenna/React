import React from 'react';
import { Link } from 'react-router-dom';

const Header = ({
  totalFreeRooms = 0,
  isOffline = false,
  hasSelectedBuilding = false,
  onResetBuilding,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 w-full bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
      <div className="max-w-4xl w-full mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
        {/* Left: Brand Mark */}
        <Link
          to="/"
          className="flex items-center gap-3 shrink-0"
          aria-label="THD RoomFinder Home"
        >
          <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center text-white">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white"
            />
          </div>
          <span className="font-display font-extrabold text-[#0B1221] text-lg tracking-tight">
            roomfinder
          </span>
        </Link>

        {/* Center: Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <button
            type="button"
            onClick={onResetBuilding}
            className={`rounded-full px-4 py-2 text-sm transition cursor-pointer ${
              !hasSelectedBuilding
                ? 'bg-[#EBF0F5] text-[#0B1221] font-semibold'
                : 'text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium'
            }`}
          >
            Buildings
          </button>
          <Link
            to="/"
            className="rounded-full px-4 py-2 text-sm text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium transition"
          >
            About
          </Link>
        </nav>

        {/* Right: Status Pill */}
        {isOffline ? (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#FEE2E2] text-[#BE123C]">
            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#BE123C]" />
            <span>Offline</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#EBF0F5] text-[#0B1221]">
            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#0D9488]" />
            <span className="tabular-nums">
              {totalFreeRooms} {totalFreeRooms === 1 ? 'Free' : 'Free'}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;

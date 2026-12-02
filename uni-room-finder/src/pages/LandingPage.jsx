import React from 'react';
import { Link } from 'react-router-dom';
import { BuiltByTGB } from '../components/BuiltByTGB.jsx';

const LandingPage = () => {
  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col antialiased selection:bg-[#2563EB] selection:text-white">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-30 h-16 w-full bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-4xl w-full mx-auto h-full px-5 sm:px-8 flex items-center justify-between">
          {/* Left: Brand Mark */}
          <Link to="/" className="flex items-center gap-3">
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
            <a
              href="#roadmap"
              className="rounded-full px-4 py-2 text-sm text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium transition"
            >
              Roadmap
            </a>
            <Link
              to="/app"
              className="rounded-full px-4 py-2 text-sm text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium transition"
            >
              Campus Rooms
            </Link>
          </nav>

          {/* Right: Primary Pill CTA */}
          <Link
            to="/app"
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition cursor-pointer"
          >
            Open App
          </Link>
        </div>
      </header>

      {/* Main Editorial Content */}
      <main className="max-w-4xl w-full mx-auto px-5 sm:px-8 pt-10 sm:pt-16 pb-20 space-y-16 flex-grow">
        {/* Editorial Hero + Pill Action Rail */}
        <section className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EBF0F5] text-[#0B1221] text-xs font-semibold">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[#0D9488]"
            />
            <span>Live Campus Infrastructure</span>
          </div>

          <div className="space-y-4">
            <p className="text-sm font-medium text-[#526077]">
              Deggendorf Institute of Technology · Real-time Room Utility
            </p>
            <h1 className="text-4xl sm:text-5xl font-display font-extrabold text-[#0B1221] tracking-tight leading-[1.08]">
              Stop wandering campus buildings.{' '}
              <span className="text-[#2563EB]">Find an open room instantly.</span>
            </h1>
            <p className="text-base sm:text-lg text-[#526077] max-w-2xl leading-relaxed">
              A fast, calm room availability utility built for students at THD.
              Check live classroom schedules before you walk across campus.
            </p>
          </div>

          {/* Pill Action Rail */}
          <div className="flex items-center gap-2.5 flex-wrap pt-2">
            <Link
              to="/app"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition cursor-pointer"
            >
              <span>Launch Application</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
            <a
              href="#roadmap"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer"
            >
              View Roadmap
            </a>
          </div>
        </section>

        {/* Quick Value Highlights */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Coverage
            </p>
            <p className="text-2xl font-display font-extrabold text-[#0B1221] tabular-nums">
              9 Buildings
            </p>
            <p className="text-sm text-[#526077]">
              Blocks A–E and I–L synced directly from live timetables.
            </p>
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Status
            </p>
            <p className="text-2xl font-display font-extrabold text-[#0D9488]">
              Real-Time
            </p>
            <p className="text-sm text-[#526077]">
              See how long a room stays free before the next lecture starts.
            </p>
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Seating
            </p>
            <p className="text-2xl font-display font-extrabold text-[#0B1221]">
              Capacity First
            </p>
            <p className="text-sm text-[#526077]">
              Pick the right room size for solo study or project groups.
            </p>
          </div>
        </section>

        {/* Roadmap Section */}
        <section id="roadmap" className="space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              What&apos;s Next
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-[#0B1221] tracking-tight">
              Development Roadmap
            </h2>
            <p className="text-sm text-[#526077]">
              Planned feature expansions for the campus toolset.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Feature 1 */}
            <div className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0FDFA] text-[#0F766E] text-xs font-semibold w-max">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                In Progress
              </span>
              <h3 className="text-lg font-display font-bold text-[#0B1221]">
                Social Check-ins
              </h3>
              <p className="text-sm text-[#526077] leading-relaxed">
                Optional room check-ins to see which study groups or project
                teams are working in specific spaces.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col gap-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EBF0F5] text-[#526077] text-xs font-semibold w-max">
                Planned
              </span>
              <h3 className="text-lg font-display font-bold text-[#0B1221]">
                Hardware Filters
              </h3>
              <p className="text-sm text-[#526077] leading-relaxed">
                Filter available rooms by specific utilities such as projectors,
                whiteboards, or computer lab setups.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col gap-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EBF0F5] text-[#526077] text-xs font-semibold w-max">
                Planned
              </span>
              <h3 className="text-lg font-display font-bold text-[#0B1221]">
                Schedule Integration
              </h3>
              <p className="text-sm text-[#526077] leading-relaxed">
                Precise timeline countdowns showing exact occupancy durations
                before the next scheduled lecture.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-[#E6EAF0] bg-white">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-6 pb-2 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-[#7C8BA1]">
          <div className="text-center sm:text-left">
            <p className="font-medium text-[#526077]">
              THD RoomFinder · Developed independently by Uchenna
            </p>
            <p className="mt-0.5">
              Not an official application of the Deggendorf Institute of Technology.
            </p>
          </div>
          <div className="flex gap-5 font-medium">
            <Link to="/app" className="hover:text-[#0B1221] transition-colors">
              Open App
            </Link>
            <a href="#roadmap" className="hover:text-[#0B1221] transition-colors">
              Roadmap
            </a>
          </div>
        </div>
        <BuiltByTGB />
      </footer>
    </div>
  );
};

export default LandingPage;

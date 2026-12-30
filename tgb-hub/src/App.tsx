import { useMemo, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import {
  ArrowUpRight,
  MessageSquarePlus,
  Wrench,
} from 'lucide-react';
import {
  PROJECTS,
  TGB_CONFIG,
  type ProjectStatus,
} from './data/projects';
import { RecentUpdatesCard } from './components/RecentUpdatesCard';

type FilterOption = 'All' | ProjectStatus;

const STATUS_STYLES: Record<
  ProjectStatus,
  { pill: string; dot: string }
> = {
  'Live Beta': {
    pill: 'bg-[#F0FDFA] text-[#0F766E]',
    dot: 'bg-[#0D9488]',
  },
  'In Progress': {
    pill: 'bg-[#EFF6FF] text-[#1D4ED8]',
    dot: 'bg-[#2563EB]',
  },
  Prototype: {
    pill: 'bg-[#FEF3C7] text-[#B45309]',
    dot: 'bg-[#D97706]',
  },
};

export default function App() {
  const [filter, setFilter] = useState<FilterOption>('All');

  const counts = useMemo(() => {
    const liveBeta = PROJECTS.filter((p) => p.status === 'Live Beta').length;
    const inProgress = PROJECTS.filter((p) => p.status === 'In Progress').length;
    const prototype = PROJECTS.filter((p) => p.status === 'Prototype').length;
    return {
      All: PROJECTS.length,
      'Live Beta': liveBeta,
      'In Progress': inProgress,
      Prototype: prototype,
    };
  }, []);

  const visibleProjects = useMemo(() => {
    if (filter === 'All') return PROJECTS;
    return PROJECTS.filter((p) => p.status === filter);
  }, [filter]);

  const filterOptions: FilterOption[] = [
    'All',
    'Live Beta',
    'In Progress',
    'Prototype',
  ];

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-4xl w-full h-full mx-auto px-5 sm:px-8 flex items-center justify-between gap-4">
          {/* Brand Mark */}
          <a href="#" className="inline-flex items-center gap-2.5 group">
            <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center">
              <Wrench className="w-4 h-4 text-white" strokeWidth={2.2} />
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white"
              />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display font-extrabold text-[#0B1221] text-lg tracking-tight">
                tgb
              </span>
              <span className="hidden sm:inline font-mono text-xs text-[#7C8BA1]">
                tg builds
              </span>
            </div>
          </a>

          {/* Center Nav */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            <a
              href="#tools"
              className="rounded-full px-4 py-2 text-sm font-semibold bg-[#EBF0F5] text-[#0B1221] transition"
            >
              Workbench
            </a>
            <a
              href="#updates"
              className="rounded-full px-4 py-2 text-sm font-medium text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] transition"
            >
              Recent Updates
            </a>
          </nav>

          {/* Right Status Pill */}
          <a
            href={TGB_CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] transition"
          >
            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#0D9488]" />
            <span className="font-mono">{TGB_CONFIG.instagramHandle}</span>
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl w-full mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-16 flex-1 space-y-10">
        {/* Editorial Hero + Pill Action Rail */}
        <section className="space-y-5">
          <p className="text-sm font-medium text-[#526077] font-mono">
            tg builds · open workbench
          </p>

          <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221] tracking-tight leading-[1.15] max-w-2xl">
            Small, rough tools for everyday student &amp; life headaches.
          </h1>

          <p className="text-base text-[#526077] leading-relaxed max-w-2xl">
            TGB is where I build and test lightweight web apps—mostly things I
            needed myself for lectures, receipts, empty campus rooms, and shared
            flats. Everything here is a work in progress; try what’s useful,
            follow the build log on Instagram, or message me a headache worth
            solving next.
          </p>

          {/* Horizontal Pill Action Rail */}
          <div className="flex items-center gap-2.5 flex-wrap pt-1">
            <a
              href={TGB_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition cursor-pointer"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
              >
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              <span>Follow {TGB_CONFIG.instagramHandle}</span>
            </a>

            <a
              href={TGB_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#526077]" />
              <span>Drop a feature idea</span>
            </a>
          </div>
        </section>

        {/* Compact Workbench Metrics */}
        <section
          aria-label="Workbench summary"
          className="grid grid-cols-3 gap-3"
        >
          <div className="bg-[#F4F6F9] rounded-3xl p-4 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Tools
            </p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-display font-extrabold text-[#0B1221] tabular-nums">
              {counts.All}
            </p>
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-4 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Live Beta
            </p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-display font-extrabold text-[#0D9488] tabular-nums">
              {counts['Live Beta']}
            </p>
          </div>

          <div className="bg-[#F4F6F9] rounded-3xl p-4 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              In Progress
            </p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-display font-extrabold text-[#2563EB] tabular-nums">
              {counts['In Progress'] + counts.Prototype}
            </p>
          </div>
        </section>

        {/* Configurable Project Grid */}
        <section id="tools" className="space-y-4 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                On the Bench
              </p>
              <h2 className="mt-1 text-2xl font-display font-extrabold text-[#0B1221]">
                Tools &amp; experiments
              </h2>
            </div>

            {/* Filter Pills */}
            <div
              role="tablist"
              aria-label="Filter tools by status"
              className="flex items-center gap-1.5 flex-wrap"
            >
              {filterOptions.map((option) => {
                const isActive = filter === option;
                const count = counts[option];
                return (
                  <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setFilter(option)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#0B1221] text-white'
                        : 'bg-[#F4F6F9] text-[#526077] hover:bg-[#EBF0F5] hover:text-[#0B1221]'
                    }`}
                  >
                    <span>{option}</span>
                    <span
                      className={`tabular-nums font-mono text-[11px] ${
                        isActive ? 'text-white/75' : 'text-[#7C8BA1]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Borderless Cool-Alabaster Container with Crisp White Inner Cards */}
          <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4">
            {visibleProjects.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
                <p className="text-sm font-medium text-[#526077]">
                  Nothing in <span className="font-semibold text-[#0B1221]">{filter}</span> right
                  now.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleProjects.map((project) => {
                  const statusStyle = STATUS_STYLES[project.status];
                  const hasLiveUrl = Boolean(project.liveUrl.trim());

                  return (
                    <article
                      key={project.id}
                      className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-[#7C8BA1]">
                            {project.tag}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle.pill}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`}
                            />
                            {project.status}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="text-lg font-display font-bold text-[#0B1221]">
                            {project.name}
                          </h3>
                          <p className="text-sm text-[#526077] leading-relaxed">
                            {project.oneLiner}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9]">
                        {hasLiveUrl ? (
                          <a
                            href={project.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] px-4 py-2 text-xs font-semibold text-[#0B1221] transition"
                          >
                            <span>Open tool</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#526077]" />
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F6F9] px-4 py-2 text-xs font-medium text-[#7C8BA1]">
                            Link coming soon
                          </span>
                        )}

                        <a
                          href={project.instagramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-medium text-[#526077] hover:bg-[#F4F6F9] hover:text-[#0B1221] transition"
                        >
                          <span>Build log</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Recent Commits / Changelog Feed */}
        <RecentUpdatesCard />
      </main>

      {/* Minimal Hub Footer */}
      <footer className="border-t border-[#F1F5F9]">
        <div className="max-w-4xl w-full mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7C8BA1]">
          <span className="font-mono">
            {TGB_CONFIG.brandShort} · {TGB_CONFIG.brandFull}
          </span>
          <a
            href={TGB_CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#0B1221] transition"
          >
            Follow the build log on Instagram ({TGB_CONFIG.instagramHandle}) →
          </a>
        </div>
      </footer>

      <Analytics />
    </div>
  );
}

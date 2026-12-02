export interface BuiltByTGBProps {
  /** URL to your TGB hub landing page */
  hubUrl?: string;
  /** Optional extra classes for layout spacing inside host apps */
  className?: string;
}

/**
 * Drop-in footer for Klar, Manni, THD Room Finder, WG-Kompass, and future TGB apps.
 * Zero external dependencies — copy this file directly into any React + Tailwind app.
 */
export function BuiltByTGB({
  hubUrl = 'https://tg-builds.vercel.app/',
  className = '',
}: BuiltByTGBProps) {
  return (
    <footer className={`w-full py-6 text-center ${className}`.trim()}>
      <a
        href={hubUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex items-center gap-2 rounded-full bg-[#F4F6F9] px-4 py-2 text-xs font-medium text-[#526077] transition hover:bg-[#EBF0F5] hover:text-[#0B1221]"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#2563EB]"
        />
        <span className="font-mono tracking-tight text-[#0B1221] font-semibold">
          built by TGB
        </span>
        <span aria-hidden="true" className="text-[#7C8BA1]">
          ·
        </span>
        <span>see other tools &amp; drop feedback</span>
        <span
          aria-hidden="true"
          className="transition-transform group-hover:translate-x-0.5"
        >
          →
        </span>
      </a>
    </footer>
  );
}

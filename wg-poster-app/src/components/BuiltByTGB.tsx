export interface BuiltByTGBProps {
  hubUrl?: string
  className?: string
}

export function BuiltByTGB({
  hubUrl = 'https://tg-builds.vercel.app/',
  className = '',
}: BuiltByTGBProps) {
  return (
    <footer className={`no-print w-full py-6 text-center ${className}`.trim()}>
      <a
        href={hubUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex items-center gap-2 rounded-full border border-stone-200/80 bg-stone-100/90 px-4 py-2 text-xs font-medium text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#D95D39]"
        />
        <span className="font-mono font-semibold tracking-tight text-stone-900">
          built by TGB
        </span>
        <span aria-hidden="true" className="text-stone-400">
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
  )
}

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
        className="group inline-flex items-center gap-2 rounded-full bg-[#F4F6F9] px-4 py-2 text-xs font-medium text-[#526077] transition hover:bg-[#E9EEF5] hover:text-[#0B1221]"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#2563EB]"
        />
        <span className="font-mono font-semibold tracking-tight text-[#0B1221]">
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
  )
}

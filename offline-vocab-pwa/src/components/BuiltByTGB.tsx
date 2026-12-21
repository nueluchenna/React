import { useState } from 'react';
import { LegalModal, type LegalTab } from './legal/LegalModal';

export interface BuiltByTGBProps {
  hubUrl?: string;
  className?: string;
}

export function BuiltByTGB({
  hubUrl = 'https://tg-builds.vercel.app/',
  className = '',
}: BuiltByTGBProps) {
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  return (
    <footer className={`w-full py-6 text-center space-y-3 ${className}`.trim()}>
      <div>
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
      </div>

      <div className="flex items-center justify-center gap-3 text-[11px] font-medium text-[#7C8BA1]">
        <button
          type="button"
          onClick={() => setLegalTab('privacy')}
          className="hover:text-[#0B1221] transition cursor-pointer"
        >
          Privacy (Datenschutz)
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => setLegalTab('impressum')}
          className="hover:text-[#0B1221] transition cursor-pointer"
        >
          Impressum
        </button>
      </div>

      <LegalModal
        isOpen={legalTab !== null}
        initialTab={legalTab || 'privacy'}
        onClose={() => setLegalTab(null)}
      />
    </footer>
  );
}

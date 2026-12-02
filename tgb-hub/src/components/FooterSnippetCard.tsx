import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { BuiltByTGB } from './BuiltByTGB';
import { TGB_CONFIG } from '../data/projects';

const SNIPPET_CODE = `export function BuiltByTGB({ hubUrl = '${TGB_CONFIG.hubUrl}' }: { hubUrl?: string }) {
  return (
    <footer className="w-full py-6 text-center">
      <a
        href={hubUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex items-center gap-2 rounded-full bg-[#F4F6F9] px-4 py-2 text-xs font-medium text-[#526077] transition hover:bg-[#EBF0F5] hover:text-[#0B1221]"
      >
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
        <span className="font-mono font-semibold tracking-tight text-[#0B1221]">
          built by TGB
        </span>
        <span aria-hidden="true" className="text-[#7C8BA1]">·</span>
        <span>see other tools &amp; drop feedback</span>
        <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
      </a>
    </footer>
  );
}`;

export function FooterSnippetCard() {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SNIPPET_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="footer-snippet" className="space-y-4 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Reusable Footer
          </p>
          <h2 className="mt-1 text-2xl font-display font-extrabold text-[#0B1221]">
            Drop <span className="font-mono text-xl">&lt;BuiltByTGB /&gt;</span> into any app
          </h2>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF0F5] px-4 py-2 text-sm font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#0D9488]" />
              <span>Copied snippet</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-[#526077]" />
              <span>Copy component</span>
            </>
          )}
        </button>
      </div>

      <div className="rounded-3xl bg-[#F4F6F9] p-4 sm:p-6 space-y-4">
        {/* Live preview */}
        <div className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
          <div className="mb-2 flex items-center justify-between text-xs text-[#7C8BA1]">
            <span className="font-mono">preview</span>
            <span>zero dependencies · works in Klar, Manni, etc.</span>
          </div>
          <BuiltByTGB hubUrl={TGB_CONFIG.hubUrl} className="py-2" />
        </div>

        {/* Code block */}
        <div className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
          <div className="mb-2.5 flex items-center justify-between text-xs text-[#7C8BA1]">
            <span className="font-mono">src/components/BuiltByTGB.tsx</span>
            <span className="font-mono">TSX / JSX</span>
          </div>
          <pre className="overflow-x-auto text-xs leading-relaxed font-mono text-[#0B1221]">
            <code>{SNIPPET_CODE}</code>
          </pre>
        </div>

        <p className="text-xs leading-relaxed text-[#526077]">
          Paste <span className="font-mono text-[#0B1221]">BuiltByTGB.tsx</span> into{' '}
          <span className="font-mono text-[#0B1221]">src/components/</span> inside Klar, Manni, or
          any sibling app and render{' '}
          <span className="font-mono text-[#0B1221]">&lt;BuiltByTGB /&gt;</span> at the bottom of{' '}
          <span className="font-mono text-[#0B1221]">App.tsx</span>.
        </p>
      </div>
    </section>
  );
}

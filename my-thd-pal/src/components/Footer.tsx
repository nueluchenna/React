import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PRIVACY_NOTICE } from '@/lib/constants';

export function Footer() {
  return (
    <footer className="border-t border-[#E6EAF0] bg-white">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#526077]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
            <span>{PRIVACY_NOTICE}</span>
          </div>

          <nav className="flex items-center gap-5 shrink-0 font-medium">
            <Link to="/impressum" className="hover:text-[#0B1221] transition">
              Impressum
            </Link>
            <Link to="/datenschutz" className="hover:text-[#0B1221] transition">
              Datenschutz
            </Link>
          </nav>
        </div>

        <div className="pt-3 border-t border-[#F1F5F9] flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[11px] text-[#7C8BA1] text-center sm:text-left">
            Independent student project — not an official service of Technische Hochschule
            Deggendorf.
          </p>

          <a
            href="https://tg-builds.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 rounded-full bg-[#F4F6F9] px-4 py-1.5 text-xs font-medium text-[#526077] transition hover:bg-[#EBF0F5] hover:text-[#0B1221] shrink-0"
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
      </div>
    </footer>
  );
}

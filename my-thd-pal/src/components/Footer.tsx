import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { PRIVACY_NOTICE } from '@/lib/constants';

export function Footer() {
  return (
    <footer className="border-t border-[#E6EAF0] bg-white">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#526077]">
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
    </footer>
  );
}

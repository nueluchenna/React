import React from 'react';
import {
  ArrowRight,
  Camera,
  WifiOff,
  BarChart2,
  ShieldCheck,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { RECENT_UPDATES } from '../data/changelog';

interface LandingPageProps {
  onOpenApp: () => void;
}

const FEATURES = [
  {
    icon: Camera,
    title: 'Scan any receipt',
    text: 'Snap a photo and Manni reads the store, date, total and every line item in seconds.',
  },
  {
    icon: Sparkles,
    title: 'Itemized by AI',
    text: 'Works with German and European receipts like Aldi, Lidl and REWE, including multi-quantity items.',
  },
  {
    icon: BarChart2,
    title: 'See where money goes',
    text: 'Category breakdowns, budgets, savings goals and a financial coach built from your own spending.',
  },
  {
    icon: WifiOff,
    title: 'Works offline',
    text: 'Install it as an app. Receipts you scan without a connection wait in a queue and sync automatically.',
  },
  {
    icon: ShieldCheck,
    title: 'Your data stays with you',
    text: 'Transactions and receipt photos are stored in your browser, not on a Manni server.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Import & export anytime',
    text: 'Import existing Spendee, bank, or spreadsheet CSVs in seconds, and export CSV or JSON backups anytime.',
  },
];

const STEPS = [
  { n: '1', title: 'Snap', text: 'Take a photo or upload a receipt.' },
  { n: '2', title: 'Review', text: 'Manni fills in the details for you to check.' },
  { n: '3', title: 'Track', text: 'Watch your budget and savings update.' },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenApp }) => {
  return (
    <div className="min-h-screen bg-white text-[#0B1221]">
      {/* Top bar */}
      <header className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white" aria-hidden="true">
              <path d="M3.5 19V5h3.2L12 13.4 17.3 5h3.2v14h-3v-8.8L13.1 17h-2.2L6.5 10.2V19h-3Z" />
            </svg>
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
          </div>
          <span className="font-display font-extrabold text-lg tracking-tight">manni</span>
        </div>
        <button
          type="button"
          onClick={onOpenApp}
          className="px-5 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold transition cursor-pointer"
        >
          Open app
        </button>
      </header>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-14 sm:pt-24 pb-16 sm:pb-24 text-center space-y-7">
        <a
          href="#recent-updates"
          className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1D4ED8] transition"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
          <span>New: {RECENT_UPDATES[0].title}</span>
          <ArrowRight className="w-3 h-3" />
        </a>
        <h1 className="text-4xl sm:text-6xl font-display font-extrabold tracking-tight leading-[1.05]">
          Snap a receipt.
          <br />
          <span className="text-[#2563EB]">Know where your money goes.</span>
        </h1>
        <p className="text-base sm:text-lg text-[#526077] max-w-xl mx-auto leading-relaxed">
          Manni turns receipt photos into organized, itemized spending, with budgets and
          savings goals, right in your browser.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenApp}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm sm:text-base transition cursor-pointer"
          >
            <span>Open Manni</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <a
            href="#how-it-works"
            className="px-6 py-3.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] font-semibold text-sm sm:text-base transition"
          >
            How it works
          </a>
        </div>
        <p className="text-xs text-[#7C8BA1]">No sign-up needed. Install it on your phone from your browser menu.</p>
      </section>

      {/* Features */}
      <section className="bg-[#F4F6F9]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
              Everything you need, nothing you don&apos;t
            </h2>
            <p className="text-sm sm:text-base text-[#526077]">Simple, private and fast.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="bg-white rounded-3xl p-6 space-y-3">
                <div className="w-11 h-11 rounded-full bg-[#EBF0F5] text-[#2563EB] flex items-center justify-center">
                  <Icon className="w-5 h-5" strokeWidth={1.8} />
                </div>
                <h3 className="font-display font-bold text-base">{title}</h3>
                <p className="text-sm text-[#526077] leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10">
        <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight text-center">
          How it works
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-3xl bg-[#F4F6F9] p-6 space-y-2 text-center">
              <div className="w-10 h-10 rounded-full bg-[#0B1221] text-white font-bold flex items-center justify-center mx-auto">
                {s.n}
              </div>
              <h3 className="font-display font-bold text-lg">{s.title}</h3>
              <p className="text-sm text-[#526077]">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Updates */}
      <section id="recent-updates" className="bg-[#F4F6F9]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Changelog
            </span>
            <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
              Recent updates
            </h2>
            <p className="text-sm sm:text-base text-[#526077]">
              Manni is actively improved based on real everyday use.
            </p>
          </div>

          <div className="max-w-3xl mx-auto space-y-3">
            {RECENT_UPDATES.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
              >
                <div className="flex items-center gap-2 shrink-0 sm:w-32">
                  <span className="text-xs font-semibold tabular-nums text-[#7C8BA1]">
                    {item.date}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      item.tag === 'New'
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : item.tag === 'Improved'
                        ? 'bg-[#F0FDFA] text-[#0F766E]'
                        : 'bg-[#EBF0F5] text-[#0B1221]'
                    }`}
                  >
                    {item.tag}
                  </span>
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#0B1221]">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#526077] leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-16 pb-16">
        <div className="rounded-3xl bg-[#0B1221] text-white p-8 sm:p-12 text-center space-y-5">
          <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
            Ready to see your spending clearly?
          </h2>
          <button
            type="button"
            onClick={onOpenApp}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold transition cursor-pointer"
          >
            <span>Open Manni</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <footer className="max-w-5xl mx-auto px-5 sm:px-8 pb-10 text-center text-xs text-[#7C8BA1] space-y-1">
        <p>Your transactions and receipt photos are stored in your browser.</p>
        <p>
          When AI scanning is on, the receipt image is sent to an AI provider to be read. Use
          Local OCR or manual entry to keep everything on your device.
        </p>
      </footer>
    </div>
  );
};

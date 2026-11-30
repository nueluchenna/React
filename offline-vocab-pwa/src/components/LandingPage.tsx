import React from 'react';
import {
  ArrowRight,
  Mic,
  Languages,
  Sparkles,
  Users,
  WifiOff,
  BookOpen
} from 'lucide-react';

interface LandingPageProps {
  onOpenApp: () => void;
}

const FEATURES = [
  {
    icon: Mic,
    title: 'Built for German & Bavarian lectures',
    text: 'Streams real-time speech recognition tuned for university courses, compound engineering nouns, and Bavarian accents.'
  },
  {
    icon: Languages,
    title: 'Live English subtitles',
    text: 'Every German sentence gets an English translation right underneath so you never lose the thread during fast lectures.'
  },
  {
    icon: Sparkles,
    title: 'Auto-highlighted vocabulary',
    text: 'Technical terms and Bavarian expressions stand out automatically. Tap any word to see its meaning in context.'
  },
  {
    icon: BookOpen,
    title: 'Instant FSRS flashcards',
    text: 'Turn unfamiliar lecture words into Cloze flashcards in one tap, scheduled with modern FSRS spaced repetition.'
  },
  {
    icon: Users,
    title: 'Share live with your class',
    text: 'Host a lecture room and share a link so classmates can read the live captions and save their own flashcards.'
  },
  {
    icon: WifiOff,
    title: 'Review offline anywhere',
    text: 'Install as a PWA on your tablet or phone. Your flashcards and German pronunciation audio stay on your device.'
  }
];

const STEPS = [
  {
    n: '1',
    title: 'Listen',
    text: 'Tap Start listening in your lecture hall to stream live German & English captions.'
  },
  {
    n: '2',
    title: 'Tap',
    text: 'Tap any unfamiliar German or Bavarian word to save a context Cloze flashcard.'
  },
  {
    n: '3',
    title: 'Review',
    text: 'Study your deck offline on the train with FSRS spaced repetition and German audio.'
  }
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenApp }) => {
  return (
    <div className="min-h-screen bg-white text-[#0B1221]">
      {/* Minimal Manni Top Bar */}
      <header className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white" aria-hidden="true">
              <path d="M6 4.5h3v6.8l6.2-6.8h3.7l-6.6 7.1 7 7.9h-3.8l-5.5-6.4-1 1.1v5.3H6v-15Z" />
            </svg>
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
          </div>
          <span className="font-display font-extrabold text-lg tracking-tight">klar</span>
        </div>

        <button
          type="button"
          onClick={onOpenApp}
          className="px-5 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold transition cursor-pointer"
        >
          Open app
        </button>
      </header>

      {/* Editorial Hero */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-14 sm:pt-24 pb-16 sm:pb-24 text-center space-y-7">
        <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF0F5] text-xs font-semibold text-[#526077]">
          Live lecture captions &amp; FSRS vocabulary tracker
        </span>

        <h1 className="text-4xl sm:text-6xl font-display font-extrabold tracking-tight leading-[1.05]">
          Follow every lecture.
          <br />
          <span className="text-[#2563EB]">Even with a Bavarian accent.</span>
        </h1>

        <p className="text-base sm:text-lg text-[#526077] max-w-xl mx-auto leading-relaxed">
          klar turns live German lectures into dual-language captions and one-tap spaced
          repetition flashcards, right on your tablet or phone.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenApp}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm sm:text-base transition cursor-pointer"
          >
            <span>Open klar</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <a
            href="#how-it-works"
            className="px-6 py-3.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] font-semibold text-sm sm:text-base transition"
          >
            How it works
          </a>
        </div>

        <p className="text-xs text-[#7C8BA1]">
          No sign-up needed. Install it on your tablet or phone from your browser menu.
        </p>
      </section>

      {/* Features Grid */}
      <section className="bg-[#F4F6F9]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
              Built for real university lectures
            </h2>
            <p className="text-sm sm:text-base text-[#526077]">
              Fast, readable, and designed to stay out of your way.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="bg-white rounded-3xl p-6 space-y-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-bold text-base text-[#0B1221]">{f.title}</h3>
                  <p className="text-sm text-[#526077] leading-relaxed">{f.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
            Three steps from lecture to memory
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {STEPS.map((s) => (
            <div key={s.n} className="bg-[#F4F6F9] rounded-3xl p-6 space-y-3">
              <div className="w-8 h-8 rounded-full bg-[#0B1221] text-white font-display font-bold text-sm flex items-center justify-center tabular-nums">
                {s.n}
              </div>
              <h3 className="font-display font-bold text-lg text-[#0B1221]">{s.title}</h3>
              <p className="text-sm text-[#526077] leading-relaxed">{s.text}</p>
            </div>
          ))}
        </div>

        <div className="text-center pt-4">
          <button
            type="button"
            onClick={onOpenApp}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm sm:text-base transition cursor-pointer"
          >
            <span>Start listening now</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E6EAF0] py-8 text-center text-xs text-[#7C8BA1]">
        klar · Local-first German &amp; Bavarian Lecture Captions
      </footer>
    </div>
  );
};

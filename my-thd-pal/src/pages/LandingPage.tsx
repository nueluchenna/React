import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  MonitorUp,
  ShieldCheck,
  Target,
  Users,
  Video,
  VolumeX,
} from 'lucide-react';
import { PRIVACY_NOTICE } from '@/lib/constants';
import { trackEvent } from '@/lib/analytics';
import { useAuthStore } from '@/store/useAuthStore';
import { useLobbyPresence } from '@/hooks/useRoomPresence';
import { Footer } from '@/components/Footer';
import { ThemeToggle } from '@/components/ThemeToggle';

const FEATURES = [
  {
    icon: Lock,
    title: 'THD students only',
    text: 'Sign in with your @stud.th-deg.de email. No strangers — just students from TH Deggendorf.',
  },
  {
    icon: VolumeX,
    title: 'Focus & Breakout Rooms',
    text: 'Choose Silent Library, Pomodoro 25/5, or 50/10 to stay on track — or hop into a Breakout Room when you need to talk.',
  },
  {
    icon: Target,
    title: 'One goal per session',
    text: 'Write down one clear task before joining and check it off when you finish. Simple accountability that actually works.',
  },
  {
    icon: MonitorUp,
    title: 'Optional cam & screen share',
    text: 'Keep your camera off, use live background blur, or share your slides and code in clear HD.',
  },
  {
    icon: ShieldCheck,
    title: 'Never recorded',
    text: 'Live streams only. Video, audio, and chat messages are never recorded or saved.',
  },
  {
    icon: Users,
    title: 'Study with classmates',
    text: 'Tag your subject or exam (Mathe 2, Stats, Algorithms...) and find a focus buddy working on the same course.',
  },
];

const STEPS = [
  {
    n: '1',
    title: 'One-time student check',
    text: 'Verify your @stud.th-deg.de email once with a quick code or link. No password needed, and your browser keeps you signed in.',
  },
  {
    n: '2',
    title: 'Pick a room & 1 goal',
    text: 'Choose Silent Library, Pomodoro 25/5, or 50/10 and write down one task you want to finish.',
  },
  {
    n: '3',
    title: 'Focus together',
    text: 'Cameras are optional, mics stay quiet during focus, and you can chat on breaks or hop into a Breakout Room.',
  },
];

export function LandingPage() {
  const { totalOnline } = useLobbyPresence();
  const userId = useAuthStore((s) => s.user?.id ?? null);

  useEffect(() => {
    trackEvent('landing_view', {
      userId,
      dedupeKey: 'landing_view',
    });
  }, [userId]);

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center">
              <Video className="w-4 h-4 text-white" />
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
            </div>
            <span className="font-display font-extrabold text-lg tracking-tight text-[#0B1221]">
              thd studyroom
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/login"
              className="px-5 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold text-[#0B1221] transition"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-14 sm:pt-24 pb-16 sm:pb-20 text-center space-y-7">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EFF6FF] text-xs font-semibold text-[#1D4ED8] tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
            <span>
              {totalOnline > 0
                ? `${totalOnline} THD ${totalOnline === 1 ? 'student' : 'students'} studying live right now`
                : 'Only for TH Deggendorf (@stud.th-deg.de)'}
            </span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-display font-extrabold tracking-tight leading-[1.06] text-[#0B1221]">
            Stop procrastinating alone.
            <br />
            <span className="text-[#2563EB]">Study live with a THD focus buddy.</span>
          </h1>

          <p className="text-base sm:text-lg text-[#526077] max-w-xl mx-auto leading-relaxed">
            Quiet online study rooms for TH Deggendorf students. Join Silent Library or a
            Pomodoro room, set one clear goal, and finish your work with an accountability
            partner.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm sm:text-base transition"
            >
              <span>Join a Study Room</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#how-it-works"
              className="px-6 py-3.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm sm:text-base transition"
            >
              How it works
            </a>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0F766E]">
              One-time @stud.th-deg.de check · No password · Stay signed in automatically
            </p>
            <p className="text-xs text-[#7C8BA1]">{PRIVACY_NOTICE}</p>
          </div>

          {/* Clean Visual Preview Card */}
          <div className="pt-6 max-w-3xl mx-auto">
            <div className="bg-[#F4F6F9] rounded-3xl p-4 sm:p-5 text-left space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    Pomodoro 50/10 · Focus 42:15
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#0B1221] tabular-nums shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
                  <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
                  4 Live
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#F4F6F9] flex items-center justify-center font-display font-bold text-xs text-[#0B1221] shrink-0">
                        OH
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1221] truncate">Omar H.</p>
                        <p className="text-[11px] text-[#7C8BA1]">EAI · Camera on</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-semibold inline-flex items-center gap-1 shrink-0">
                      <BookOpen className="w-2.5 h-2.5" />
                      Control Eng.
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F0FDFA] px-3 py-2 flex items-center gap-2 text-xs text-[#0F766E] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                    <span className="line-through truncate">Finish Control Engineering Sheet 4</span>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#F4F6F9] flex items-center justify-center font-display font-bold text-xs text-[#0B1221] shrink-0">
                        AP
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1221] truncate">Ananya P.</p>
                        <p className="text-[11px] text-[#7C8BA1]">AI · Screen shared</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-semibold inline-flex items-center gap-1 shrink-0">
                      <BookOpen className="w-2.5 h-2.5" />
                      Algorithms
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F4F6F9] px-3 py-2 flex items-center gap-2 text-xs text-[#0B1221] font-medium">
                    <Target className="w-3.5 h-3.5 text-[#7C8BA1] shrink-0" />
                    <span className="truncate">Review Dijkstra &amp; past exam 2024</span>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#F4F6F9] flex items-center justify-center font-display font-bold text-xs text-[#0B1221] shrink-0">
                        CO
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1221] truncate">Chidi O.</p>
                        <p className="text-[11px] text-[#7C8BA1]">AIN · Camera on</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-semibold inline-flex items-center gap-1 shrink-0">
                      <BookOpen className="w-2.5 h-2.5" />
                      Statistics
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F0FDFA] px-3 py-2 flex items-center gap-2 text-xs text-[#0F766E] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                    <span className="line-through truncate">Finish Statistics practice sheet</span>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#F4F6F9] flex items-center justify-center font-display font-bold text-xs text-[#0B1221] shrink-0">
                        LM
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1221] truncate">Lukas M.</p>
                        <p className="text-[11px] text-[#7C8BA1]">BWL · Camera off</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-semibold inline-flex items-center gap-1 shrink-0">
                      <BookOpen className="w-2.5 h-2.5" />
                      Mathe 2
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#F4F6F9] px-3 py-2 flex items-center gap-2 text-xs text-[#0B1221] font-medium">
                    <Target className="w-3.5 h-3.5 text-[#7C8BA1] shrink-0" />
                    <span className="truncate">Practice Matrix &amp; Eigenvalue sheets</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="bg-[#F4F6F9]">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10">
            <div className="text-center space-y-2">
              <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight text-[#0B1221]">
                Built for calm, distraction-free study
              </h2>
              <p className="text-sm sm:text-base text-[#526077]">
                No noisy servers or complicated setup — just a quiet room and a focus buddy.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="bg-white rounded-3xl p-6 space-y-3">
                  <div className="w-11 h-11 rounded-full bg-[#EBF0F5] text-[#2563EB] flex items-center justify-center">
                    <Icon className="w-5 h-5" strokeWidth={1.8} />
                  </div>
                  <h3 className="font-display font-bold text-base text-[#0B1221]">{title}</h3>
                  <p className="text-sm text-[#526077] leading-relaxed">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="max-w-5xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-10"
        >
          <div className="text-center space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              30-Second Setup
            </span>
            <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight text-[#0B1221]">
              How it works
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-3xl bg-[#F4F6F9] p-6 space-y-2.5 text-center">
                <div className="w-10 h-10 rounded-full bg-[#0B1221] text-white font-display font-bold flex items-center justify-center mx-auto tabular-nums">
                  {s.n}
                </div>
                <h3 className="font-display font-bold text-lg text-[#0B1221]">{s.title}</h3>
                <p className="text-sm text-[#526077] leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="max-w-5xl mx-auto px-5 sm:px-8 pb-16">
          <div className="rounded-3xl bg-[#0B1221] text-white p-8 sm:p-12 text-center space-y-5">
            <h2 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
              Ready to start your next study session?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-md mx-auto">
              Verify your <code className="text-white">@stud.th-deg.de</code> email once — no
              password, and you stay signed in on laptop or phone.
            </p>
            <div className="pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold transition"
              >
                <span>Open THD StudyRoom</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

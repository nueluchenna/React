import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  Coffee,
  KeyRound,
  Lock,
  Mail,
  Mic,
  ShieldCheck,
  Users,
  Video,
  VolumeX,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  FIXED_ROOM_SLUGS,
  isThdEmail,
  PRIVACY_NOTICE,
  THD_EMAIL_DOMAIN,
} from '@/lib/constants';
import { calculatePomodoroState } from '@/lib/pomodoro';
import { trackEvent } from '@/lib/analytics';
import { useLobbyPresence } from '@/hooks/useRoomPresence';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Footer } from '@/components/Footer';

interface RoomMetaFallback {
  slug: string;
  name: string;
  mode: 'silent' | 'pomodoro' | 'discussion';
  focusMinutes: number;
  breakMinutes: number;
  subtitle: string;
}

const KNOWN_ROOMS: Record<string, RoomMetaFallback> = {
  [FIXED_ROOM_SLUGS.SILENT_LIBRARY]: {
    slug: FIXED_ROOM_SLUGS.SILENT_LIBRARY,
    name: 'Silent Library',
    mode: 'silent',
    focusMinutes: 60,
    breakMinutes: 0,
    subtitle: 'Quiet deep work — mics stay off so everyone stays focused.',
  },
  [FIXED_ROOM_SLUGS.POMODORO_25]: {
    slug: FIXED_ROOM_SLUGS.POMODORO_25,
    name: 'Pomodoro 25/5',
    mode: 'pomodoro',
    focusMinutes: 25,
    breakMinutes: 5,
    subtitle: 'Synced 25-minute focus blocks with 5-minute breaks.',
  },
  [FIXED_ROOM_SLUGS.POMODORO]: {
    slug: FIXED_ROOM_SLUGS.POMODORO,
    name: 'Pomodoro 50/10',
    mode: 'pomodoro',
    focusMinutes: 50,
    breakMinutes: 10,
    subtitle: 'Synced 50-minute deep focus blocks with 10-minute breaks.',
  },
  [FIXED_ROOM_SLUGS.BREAKOUT_1]: {
    slug: FIXED_ROOM_SLUGS.BREAKOUT_1,
    name: 'Breakout Room 1',
    mode: 'discussion',
    focusMinutes: 0,
    breakMinutes: 0,
    subtitle: 'Open mic & chat — talk through exercises, slides, or exam prep.',
  },
  [FIXED_ROOM_SLUGS.BREAKOUT_2]: {
    slug: FIXED_ROOM_SLUGS.BREAKOUT_2,
    name: 'Breakout Room 2',
    mode: 'discussion',
    focusMinutes: 0,
    breakMinutes: 0,
    subtitle: 'Second open-mic table for group problem-solving and review.',
  },
};

function getRoomMeta(slug: string): RoomMetaFallback {
  return (
    KNOWN_ROOMS[slug] ?? {
      slug,
      name: 'THD Study Room',
      mode: 'pomodoro',
      focusMinutes: 50,
      breakMinutes: 10,
      subtitle: 'Quiet live study room for TH Deggendorf students.',
    }
  );
}

interface RoomInvitePreviewProps {
  slug: string;
}

export function RoomInvitePreview({ slug }: RoomInvitePreviewProps) {
  const room = getRoomMeta(slug);
  const { statsBySlug, totalOnline } = useLobbyPresence();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [emailPrefix, setEmailPrefix] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    trackEvent('invite_preview_view', {
      roomSlug: slug,
      dedupeKey: `invite_preview_view:${slug}`,
    });
  }, [slug]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const roomStats = statsBySlug.get(slug) ?? {
    participantCount: 0,
    courseTags: [],
    cycleAnchorMs: null,
  };

  const liveCount = roomStats.participantCount;
  const activeTags = roomStats.courseTags;
  const pomoState =
    room.mode === 'pomodoro' && liveCount > 0 && roomStats.cycleAnchorMs !== null
      ? calculatePomodoroState(
          new Date(roomStats.cycleAnchorMs).toISOString(),
          room.focusMinutes,
          room.breakMinutes,
          nowMs,
        )
      : null;

  const handlePrefixChange = (raw: string) => {
    const cleaned = raw.trim().toLowerCase();
    if (cleaned.endsWith(THD_EMAIL_DOMAIN)) {
      setEmailPrefix(cleaned.slice(0, -THD_EMAIL_DOMAIN.length));
    } else {
      setEmailPrefix(raw);
    }
    if (error) setError(null);
  };

  const resolveFullEmail = () => {
    const trimmed = emailPrefix.trim().toLowerCase();
    if (!trimmed) return '';
    if (trimmed.includes('@')) return trimmed;
    return `${trimmed}${THD_EMAIL_DOMAIN}`;
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const normalized = resolveFullEmail();
    if (!isThdEmail(normalized)) {
      setError(`Please use your official TH Deggendorf email ending in ${THD_EMAIL_DOMAIN}.`);
      return;
    }

    if (!isSupabaseConfigured) {
      setError('StudyRoom sign-in is currently unavailable.');
      return;
    }

    setLoading(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: normalized,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/room/${slug}`,
      },
    });
    setLoading(false);

    if (otpError) {
      setError(otpError.message);
      return;
    }

    trackEvent('otp_requested', {
      roomSlug: slug,
      meta: { entry: 'invite_preview' },
    });
    setSubmittedEmail(normalized);
    setStep('otp');
    trackEvent('otp_requested', {
      roomSlug: slug,
      meta: { entry: 'invite_preview_resend' },
    });
    setResendCooldown(45);
    setInfo(
      `Check your THD inbox (${normalized}). Enter the 6-digit code below — or click the link in the email to jump right into ${room.name}.`,
    );
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedToken = otp.replace(/\s+/g, '');
    if (cleanedToken.length < 6) {
      setError('Enter the 6-digit code from your THD email.');
      return;
    }

    setLoading(true);
    const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
      email: submittedEmail,
      token: cleanedToken,
      type: 'email',
    });
    setLoading(false);

    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    trackEvent('otp_verified', {
      userId: verifyData.user?.id ?? null,
      roomSlug: slug,
      meta: { entry: 'invite_preview' },
    });
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || loading) return;
    setError(null);
    setLoading(true);
    const { error: resendError } = await supabase.auth.signInWithOtp({
      email: submittedEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/room/${slug}`,
      },
    });
    setLoading(false);
    if (resendError) {
      setError(resendError.message);
      return;
    }
    trackEvent('otp_requested', {
      roomSlug: slug,
      meta: { entry: 'invite_preview_resend' },
    });
    setResendCooldown(45);
    setInfo(`A fresh code was sent to ${submittedEmail}.`);
  };

  const visiblePreviewSlots = Math.min(liveCount, 4);

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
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
              to="/"
              className="px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs sm:text-sm font-semibold text-[#0B1221] transition"
            >
              Overview
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Honest Live Room Preview Card */}
          <section className="lg:col-span-7 bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                  room.mode === 'silent'
                    ? 'bg-[#F0FDFA] text-[#0F766E]'
                    : 'bg-[#EFF6FF] text-[#1D4ED8]'
                }`}
              >
                {room.mode === 'silent' ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    Quiet Mode
                  </>
                ) : room.mode === 'discussion' ? (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    Open Mic · Breakout
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    Synced {room.focusMinutes}/{room.breakMinutes}
                  </>
                )}
              </span>

              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-semibold tabular-nums ${
                  liveCount > 0
                    ? 'bg-white text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)]'
                    : 'bg-[#EBF0F5] text-[#526077]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    liveCount > 0 ? 'bg-[#0D9488]' : 'bg-[#7C8BA1]/60'
                  }`}
                />
                {liveCount > 0
                  ? `${liveCount} ${liveCount === 1 ? 'student' : 'students'} live now`
                  : 'Room quiet right now'}
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Live Room Preview
              </p>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-[#0B1221]">
                {room.name}
              </h1>
              <p className="text-sm text-[#526077] leading-relaxed">{room.subtitle}</p>
            </div>

            {/* Real-Time Timer Status (if active Pomodoro) */}
            {pomoState && (
              <div className="bg-white rounded-2xl px-4 py-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {pomoState.phase === 'focus' ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                      <span className="text-[#0B1221]">Focus Block in Progress</span>
                    </>
                  ) : (
                    <>
                      <Coffee className="w-4 h-4 text-[#0D9488]" />
                      <span className="text-[#0F766E]">
                        {room.breakMinutes}-min Break Active
                      </span>
                    </>
                  )}
                </div>
                <span className="font-display font-bold text-sm text-[#0B1221] tabular-nums">
                  {pomoState.formattedTime} left
                </span>
              </div>
            )}

            {/* Privacy-Protected Anonymized Live Room Tiles */}
            {liveCount > 0 ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {Array.from({ length: visiblePreviewSlots }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex flex-col justify-between gap-4 min-h-[112px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 h-8 rounded-full bg-[#F4F6F9] flex items-center justify-center text-[#526077] shrink-0">
                            <Users className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B1221] truncate">
                              THD Student
                            </p>
                            <p className="text-[11px] text-[#0D9488] font-medium">
                              Studying live
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="h-2.5 w-3/4 rounded-full bg-[#F4F6F9]" />
                    </div>
                  ))}
                </div>

                {liveCount > visiblePreviewSlots && (
                  <p className="text-xs font-semibold text-[#526077] tabular-nums">
                    +{liveCount - visiblePreviewSlots} more studying in this room
                  </p>
                )}

                {activeTags.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7C8BA1]">
                      <BookOpen className="w-3 h-3" />
                      Active Courses in Room
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeTags.slice(0, 6).map((tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl bg-white/80 px-4 py-3 flex items-center gap-2.5 text-xs text-[#526077]">
                  <Lock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  <span>
                    Student names, study goals, and video stay private until you verify your{' '}
                    <strong className="text-[#0B1221]">@stud.th-deg.de</strong> email.
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-2">
                <p className="text-sm font-semibold text-[#0B1221]">
                  {totalOnline > 0
                    ? `${totalOnline} ${totalOnline === 1 ? 'student is' : 'students are'} studying in other THD rooms right now.`
                    : `No one is in ${room.name} right at this second.`}
                </p>
                <p className="text-xs text-[#526077] leading-relaxed">
                  Sign in once to start a fresh block here{totalOnline > 0 ? ' or hop into an active room' : ''} — the timer starts as soon as you join.
                </p>
              </div>
            )}
          </section>

          {/* Right: One-Time THD Student Check to Enter Directly */}
          <section className="lg:col-span-5 bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0FDFA] text-[#0F766E] text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
                One-time THD check
              </span>
              <h2 className="text-xl font-display font-extrabold text-[#0B1221] pt-1">
                Verify once to join {room.name}
              </h2>
              <p className="text-xs text-[#526077] leading-relaxed">
                No password needed. Your browser keeps you signed in automatically after this.
              </p>
            </div>

            {step === 'email' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="preview-thd-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#526077]"
                  >
                    THD Student Email
                  </label>
                  <div className="flex items-center bg-white border border-[#E2E8F0] focus-within:border-[#2563EB] rounded-2xl pl-3.5 pr-2 py-1.5 transition">
                    <Mail className="w-4 h-4 text-[#7C8BA1] shrink-0 mr-2" />
                    <input
                      id="preview-thd-email"
                      type="text"
                      inputMode="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={emailPrefix}
                      onChange={(e) => handlePrefixChange(e.target.value)}
                      placeholder="firstname.lastname"
                      required
                      className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none"
                    />
                    <span className="ml-1.5 px-2 py-1 rounded-xl bg-[#F4F6F9] text-[11px] font-semibold text-[#526077] shrink-0 select-none">
                      {THD_EMAIL_DOMAIN}
                    </span>
                  </div>
                </div>

                {error && (
                  <div className="rounded-2xl bg-[#FEE2E2] px-4 py-3 text-xs font-medium text-[#BE123C]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold transition cursor-pointer"
                >
                  {loading ? 'Sending code...' : `Verify & Join ${room.name}`}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setOtp('');
                    setError(null);
                    setInfo(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526077] hover:text-[#0B1221] transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Use a different email
                </button>

                <div className="space-y-2">
                  <label
                    htmlFor="preview-otp-code"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#526077]"
                  >
                    6-Digit Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#7C8BA1] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="preview-otp-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/[^0-9]/g, '').slice(0, 8));
                        if (error) setError(null);
                      }}
                      placeholder="123456"
                      required
                      autoFocus
                      className="w-full bg-white border border-[#E2E8F0] focus:border-[#2563EB] rounded-2xl pl-11 pr-4 py-3 text-base tracking-[0.25em] font-semibold tabular-nums text-[#0B1221] placeholder:text-[#7C8BA1] placeholder:tracking-normal focus:outline-none transition"
                    />
                  </div>
                </div>

                {info && (
                  <div className="rounded-2xl bg-[#F0FDFA] px-4 py-3 text-xs font-medium text-[#0F766E]">
                    {info}
                  </div>
                )}

                {error && (
                  <div className="rounded-2xl bg-[#FEE2E2] px-4 py-3 text-xs font-medium text-[#BE123C]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold transition cursor-pointer"
                >
                  {loading ? 'Verifying...' : `Enter ${room.name}`}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={() => void handleResend()}
                  className="w-full text-center text-xs font-semibold text-[#526077] hover:text-[#0B1221] disabled:opacity-50 transition cursor-pointer"
                >
                  {resendCooldown > 0
                    ? `Resend code in ${resendCooldown}s`
                    : 'Resend verification code'}
                </button>
              </form>
            )}

            <p className="text-[11px] text-[#7C8BA1] leading-relaxed">{PRIVACY_NOTICE}</p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

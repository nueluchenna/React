import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  KeyRound,
  Mail,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { trackEvent } from '@/lib/analytics';
import { isThdEmail, PRIVACY_NOTICE, THD_EMAIL_DOMAIN } from '@/lib/constants';
import { Footer } from '@/components/Footer';

type Step = 'email' | 'otp';

export function LoginPage() {
  const [step, setStep] = useState<Step>('email');
  const [emailPrefix, setEmailPrefix] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Surface Supabase redirect errors (e.g. expired link or university email pre-scanner)
  useEffect(() => {
    trackEvent('login_view', { dedupeKey: 'login_view' });
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search);
    const errCode = hashParams.get('error_code') || searchParams.get('error_code');
    const errDesc =
      hashParams.get('error_description') || searchParams.get('error_description');

    if (errCode || errDesc) {
      if (errCode === 'otp_expired') {
        setError(
          'That login link expired (THD email scanners sometimes pre-click links). Request a new one and type the 6-digit code instead.',
        );
      } else {
        setError(errDesc ? errDesc.replace(/\+/g, ' ') : 'Login link could not be verified. Try the 6-digit code instead.');
      }
      // Clean error params from URL bar
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const handlePrefixChange = (raw: string) => {
    const cleaned = raw.trim().toLowerCase();
    // If the student pastes their full @stud.th-deg.de email, strip the domain cleanly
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
      setError(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local and restart Vite.',
      );
      return;
    }

    setLoading(true);
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: normalized,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: window.location.origin,
      },
    });
    setLoading(false);

    if (otpError) {
      setError(otpError.message);
      return;
    }

    trackEvent('otp_requested', { meta: { entry: 'login' } });
    setSubmittedEmail(normalized);
    setStep('otp');
    trackEvent('otp_requested', { meta: { entry: 'login_resend' } });
    setResendCooldown(45);
    setInfo(
      `Check your THD inbox (${normalized}). Enter the 6-digit code below — or click the login link in the email.`,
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
      meta: { entry: 'login' },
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
        emailRedirectTo: window.location.origin,
      },
    });
    setLoading(false);

    if (resendError) {
      setError(resendError.message);
      return;
    }
    trackEvent('otp_requested', { meta: { entry: 'login_resend' } });
    setResendCooldown(45);
    setInfo(`A fresh code was sent to ${submittedEmail}.`);
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-6">
          {/* Brand Header */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center relative w-12 h-12 rounded-2xl bg-[#0B1221] mx-auto">
              <Video className="w-5 h-5 text-white" />
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#2563EB] ring-2 ring-white" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Technische Hochschule Deggendorf
              </p>
              <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-[#0B1221]">
                THD StudyRoom
              </h1>
              <p className="text-sm text-[#526077]">
                Your quiet focus buddy space for TH Deggendorf students.
              </p>
            </div>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-3xl bg-[#FEF3C7] p-4 flex items-start gap-3 text-xs text-[#B45309]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>
                <strong>Environment pending:</strong> Create <code className="underline">.env.local</code>{' '}
                with your Supabase URL &amp; anon key, then restart <code className="underline">npm run dev</code>.
              </p>
            </div>
          )}

          {/* Borderless Cool-Alabaster Auth Card */}
          <div className="bg-[#F4F6F9] rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="rounded-2xl bg-[#F0FDFA] px-4 py-3 text-xs font-medium text-[#0F766E] leading-relaxed">
              <strong className="font-semibold">One-time student check:</strong> No password
              needed. Verify your THD email once and this device stays signed in.
            </div>

            {step === 'email' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="thd-email"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#526077]"
                  >
                    THD Student Email
                  </label>
                  <div className="flex items-center bg-white border border-[#E2E8F0] focus-within:border-[#2563EB] rounded-2xl pl-3.5 pr-2 py-1.5 transition">
                    <Mail className="w-4 h-4 text-[#7C8BA1] shrink-0 mr-2.5" />
                    <input
                      id="thd-email"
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
                    <span className="ml-2 px-2.5 py-1 rounded-xl bg-[#F4F6F9] text-xs font-semibold text-[#526077] shrink-0 select-none">
                      {THD_EMAIL_DOMAIN}
                    </span>
                  </div>
                  <p className="text-xs text-[#526077]">
                    Just type your name —{' '}
                    <span className="text-[#0B1221] font-semibold">{THD_EMAIL_DOMAIN}</span>{' '}
                    is added for you. You only verify once.
                  </p>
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
                  {loading ? 'Sending verification...' : 'Verify Once & Enter'}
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
                    htmlFor="otp-code"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#526077]"
                  >
                    6-Digit Code{' '}
                    <span className="text-[#7C8BA1] normal-case font-medium">
                      (or click the email link)
                    </span>
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#7C8BA1] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="otp-code"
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
                  {loading ? 'Verifying...' : 'Verify & Enter Lobby'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={() => void handleResend()}
                    className="text-xs font-semibold text-[#526077] hover:text-[#0B1221] disabled:opacity-50 transition cursor-pointer tabular-nums"
                  >
                    {resendCooldown > 0
                      ? `Resend code in ${resendCooldown}s`
                      : 'Resend login code'}
                  </button>
                </div>
              </form>
            )}

            <div className="bg-white rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-start gap-2.5 text-xs text-[#526077]">
              <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
              <span>{PRIVACY_NOTICE}</span>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

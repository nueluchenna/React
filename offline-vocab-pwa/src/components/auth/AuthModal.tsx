import React, { useState } from 'react';
import { X, Mail, CheckCircle2, LogOut, Sparkles } from 'lucide-react';
import {
  signInWithGoogle,
  signInWithMagicLink,
  signOutUser,
  type AuthUser
} from '../../services/authService';

interface AuthModalProps {
  isOpen: boolean;
  user: AuthUser | null;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, user, onClose }) => {
  const [email, setEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    const { error } = await signInWithGoogle();
    if (error) setErrorMsg(error);
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setErrorMsg(null);
    setIsSending(true);
    try {
      const { error } = await signInWithMagicLink(email);
      if (error) {
        setErrorMsg(error);
      } else {
        setMagicLinkSent(true);
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold text-[#0B1221]">
            {user ? 'Your klar account' : 'Unlock 3 hrs/day free'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {user ? (
          <div className="space-y-4">
            <div className="bg-[#F4F6F9] rounded-2xl p-4 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F0FDFA] text-[#0F766E] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Priority tier · 180 mins / day</span>
              </div>
              <p className="text-sm font-semibold text-[#0B1221] break-all">
                {user.email || 'Signed-in student'}
              </p>
              <p className="text-xs text-[#526077] leading-relaxed">
                You get 3 hours of daily live cloud captions plus exclusive access to the reserved
                priority pool during busy lecture hours.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-sm font-semibold transition cursor-pointer"
              >
                Done
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] text-sm font-semibold transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        ) : magicLinkSent ? (
          <div className="bg-[#F0FDFA] rounded-2xl p-5 text-center space-y-2.5">
            <CheckCircle2 className="w-8 h-8 text-[#0D9488] mx-auto" />
            <p className="font-display font-bold text-[#0B1221]">Check your inbox</p>
            <p className="text-xs text-[#526077] leading-relaxed">
              We sent a 1-click sign-in link to <strong className="text-[#0B1221]">{email}</strong>.
              Tap it to unlock 3 hrs/day + priority access.
            </p>
            <button
              type="button"
              onClick={() => {
                setMagicLinkSent(false);
                onClose();
              }}
              className="mt-2 px-5 py-2 rounded-full bg-[#0B1221] text-white text-xs font-semibold cursor-pointer"
            >
              Got it
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-[#F4F6F9] rounded-2xl p-4 space-y-1.5 text-xs text-[#526077]">
              <p className="font-semibold text-[#0B1221]">Free student account perks:</p>
              <p>• <strong>180 mins / day</strong> of live German &amp; Bavarian cloud captions (3× guest limit)</p>
              <p>• <strong>Priority pool access</strong> reserved for signed-in users during busy hours</p>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition cursor-pointer"
            >
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] text-[#7C8BA1]">
              <span className="flex-1 h-px bg-[#E2E8F0]" />
              <span>or sign in with email link</span>
              <span className="flex-1 h-px bg-[#E2E8F0]" />
            </div>

            <form onSubmit={handleMagicLink} className="space-y-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.de"
                className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] focus:outline-none transition"
              />
              <button
                type="submit"
                disabled={isSending || !email.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#0B1221] hover:bg-[#1E293B] disabled:opacity-40 text-white font-semibold text-sm transition cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>{isSending ? 'Sending link...' : 'Send magic link'}</span>
              </button>
            </form>

            {errorMsg && (
              <div className="bg-[#FEE2E2] text-[#BE123C] px-3.5 py-2.5 rounded-2xl text-xs font-medium">
                {errorMsg}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

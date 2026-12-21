import React, { useState } from 'react';
import { Sparkles, X, FileText, Cloud, Languages } from 'lucide-react';

const DISMISS_STORAGE_KEY = 'klar_whats_new_v3_dismissed';

interface WhatsNewBannerProps {
  isSignedIn: boolean;
  isAuthConfigured: boolean;
  onOpenNotes: () => void;
  onOpenAuth: () => void;
}

export const WhatsNewBanner: React.FC<WhatsNewBannerProps> = ({
  isSignedIn,
  isAuthConfigured,
  onOpenNotes,
  onOpenAuth
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <section
      aria-label="What's new in klar"
      className="bg-[#F4F6F9] rounded-3xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2563EB] text-white text-[11px] font-bold tracking-wide uppercase">
            <Sparkles className="w-3 h-3" />
            What&apos;s new
          </span>
          <h2 className="font-display font-extrabold text-[#0B1221] text-base sm:text-lg tracking-tight">
            Shareable Lecture Notes, Folders &amp; Cloud Sync
          </h2>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss update banner"
          className="w-8 h-8 rounded-full bg-white hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="bg-white rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0B1221]">Shareable Notes &amp; Folders</p>
            <p className="text-xs text-[#526077] mt-0.5 leading-relaxed">
              Sort AI lecture summaries into subject folders and share links with classmates.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center shrink-0">
            <Cloud className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0B1221]">Sync Across Devices</p>
            <p className="text-xs text-[#526077] mt-0.5 leading-relaxed">
              Sign in once to keep notes &amp; flashcards synced on phone, tablet, and laptop.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
            <Languages className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0B1221]">Aligned Live Translations</p>
            <p className="text-xs text-[#526077] mt-0.5 leading-relaxed">
              German &amp; English stay strictly paired with auto-scroll &amp; screen wake lock.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap pt-0.5">
        <button
          type="button"
          onClick={() => {
            handleDismiss();
            onOpenNotes();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
        >
          Open Notes
        </button>

        {!isSignedIn && isAuthConfigured && (
          <button
            type="button"
            onClick={() => {
              handleDismiss();
              onOpenAuth();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-xs font-semibold transition cursor-pointer"
          >
            Sign in to sync
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[#526077] hover:text-[#0B1221] hover:bg-[#E9EEF5] text-xs font-medium transition cursor-pointer"
        >
          Got it
        </button>
      </div>
    </section>
  );
};

import { MonitorUp, ShieldAlert, X } from 'lucide-react';

interface ScreenShareConfirmModalProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ScreenShareConfirmModal({
  onCancel,
  onConfirm,
}: ScreenShareConfirmModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="screenshare-confirm-title"
    >
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FEF3C7] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[#B45309]" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                Privacy Check
              </p>
              <h2
                id="screenshare-confirm-title"
                className="text-xl font-display font-extrabold text-[#0B1221]"
              >
                Before you share your screen
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel screen share"
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F4F6F9] p-4 space-y-2">
          <p className="text-sm font-semibold text-[#0B1221] leading-relaxed">
            Make sure private tabs, messages, and grades are hidden before sharing.
          </p>
          <p className="text-xs text-[#526077] leading-relaxed">
            Tip: Choose a single application window (like VS Code, PDF slides, or Overleaf)
            instead of your entire screen. Stream is optimized for razor-sharp slides &amp; code
            (1080p @ 15fps).
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold text-[#0B1221] transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
          >
            <MonitorUp className="w-4 h-4" />
            Continue &amp; Share
          </button>
        </div>
      </div>
    </div>
  );
}

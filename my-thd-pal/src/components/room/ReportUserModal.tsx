import { useState, type FormEvent } from 'react';
import { CheckCircle2, Flag, ShieldAlert, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/useAuthStore';

const REPORT_PRESETS = [
  'Inappropriate camera or screen-share content',
  'Disruptive behavior or spam',
  'Harassment or disrespectful conduct',
  'Privacy violation (recording or sharing others)',
] as const;

interface ReportUserModalProps {
  roomId: string;
  reportedUserId: string;
  reportedDisplayName: string;
  onClose: () => void;
  onHideUserLocally: (userId: string) => void;
}

export function ReportUserModal({
  roomId,
  reportedUserId,
  reportedDisplayName,
  onClose,
  onHideUserLocally,
}: ReportUserModalProps) {
  const { user } = useAuthStore();

  const [selectedPreset, setSelectedPreset] = useState<string>(REPORT_PRESETS[0]);
  const [customDetails, setCustomDetails] = useState('');
  const [alsoHideVideo, setAlsoHideVideo] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError(null);
    const composedReason = customDetails.trim()
      ? `${selectedPreset} — ${customDetails.trim()}`
      : selectedPreset;

    if (composedReason.trim().length < 3) {
      setError('Please provide a brief reason for the report.');
      return;
    }

    setSubmitting(true);
    const { error: insertError } = await supabase.from('reports').insert({
      reporter_id: user.id,
      reported_user_id: reportedUserId,
      room_id: roomId,
      reason: composedReason.slice(0, 500),
    });
    setSubmitting(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    if (alsoHideVideo) {
      onHideUserLocally(reportedUserId);
    }
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FEE2E2] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[#BE123C]" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#BE123C]">
                Safety &amp; Moderation
              </p>
              <h2
                id="report-modal-title"
                className="text-xl font-display font-extrabold text-[#0B1221]"
              >
                Report {reportedDisplayName}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F0FDFA] p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0B1221]">Report submitted</p>
                <p className="text-xs text-[#0F766E] leading-relaxed">
                  Thank you for helping keep THD StudyRoom safe. Your report has been logged
                  privately.{alsoHideVideo ? ' Their video has also been hidden for you.' : ''}
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#526077]">
                Reason
              </span>
              <div className="space-y-2">
                {REPORT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSelectedPreset(preset)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition cursor-pointer ${
                      selectedPreset === preset
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#2563EB]/40'
                        : 'bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#0B1221]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="report-details"
                className="block text-xs font-semibold uppercase tracking-wider text-[#526077]"
              >
                Additional Details <span className="text-[#7C8BA1] normal-case">(optional)</span>
              </label>
              <textarea
                id="report-details"
                rows={3}
                value={customDetails}
                onChange={(e) => setCustomDetails(e.target.value.slice(0, 350))}
                placeholder="Briefly describe what happened..."
                className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition resize-none"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-[#526077] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={alsoHideVideo}
                onChange={(e) => setAlsoHideVideo(e.target.checked)}
                className="w-4 h-4 rounded accent-[#2563EB]"
              />
              Also hide {reportedDisplayName}&apos;s video locally
            </label>

            {error && (
              <div className="rounded-2xl bg-[#FEE2E2] px-4 py-2.5 text-xs font-medium text-[#BE123C]">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold text-[#0B1221] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-50 text-white text-sm font-semibold transition cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

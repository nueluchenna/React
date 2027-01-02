import { useState, type FormEvent } from 'react';
import { Camera, CameraOff, Check, Flame, Sparkles, X } from 'lucide-react';
import { DEGREE_PROGRAMS } from '@/lib/constants';
import { trackEvent } from '@/lib/analytics';
import { useAuthStore } from '@/store/useAuthStore';

interface OnboardingModalProps {
  isFirstTime: boolean;
  onClose?: () => void;
}

export function OnboardingModal({ isFirstTime, onClose }: OnboardingModalProps) {
  const { profile, user, updateProfile } = useAuthStore();

  const defaultName =
    profile?.display_name ??
    (user?.email
      ? user.email
          .split('@')[0]
          .split('.')
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(' ')
      : '');

  const [displayName, setDisplayName] = useState(defaultName);
  const [degreeProgram, setDegreeProgram] = useState(profile?.degree_program ?? 'AI');
  const [defaultCameraOn, setDefaultCameraOn] = useState(profile?.default_camera_on ?? false);
  const [showStreakBadge, setShowStreakBadge] = useState(profile?.show_streak_badge ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      setError('Display name must be between 2 and 40 characters.');
      return;
    }

    setSaving(true);
    const result = await updateProfile({
      display_name: trimmed,
      degree_program: degreeProgram,
      default_camera_on: defaultCameraOn,
      show_streak_badge: showStreakBadge,
    });
    setSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (isFirstTime && user?.id) {
      trackEvent('onboarding_completed', {
        userId: user.id,
        meta: {
          degree: degreeProgram,
          default_camera_on: defaultCameraOn,
        },
      });
    }

    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#1D4ED8]">
              <Sparkles className="w-3.5 h-3.5" />
              {isFirstTime ? 'Welcome to THD StudyRoom' : 'Study Profile'}
            </span>
            <h2
              id="onboarding-title"
              className="text-2xl font-display font-extrabold text-[#0B1221]"
            >
              {isFirstTime ? 'Set up your student card' : 'Update your preferences'}
            </h2>
            <p className="text-sm text-[#526077]">
              {isFirstTime
                ? 'Pick the name and degree other THD students will see on your study card.'
                : 'Your name and degree badge show up on your tile in study rooms.'}
            </p>
          </div>

          {!isFirstTime && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label
              htmlFor="display-name"
              className="block text-xs font-semibold uppercase tracking-wider text-[#526077]"
            >
              Display Name
            </label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Omar H., Ananya P., or Chidi O."
              maxLength={40}
              required
              autoFocus
              className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="degree-program"
              className="block text-xs font-semibold uppercase tracking-wider text-[#526077]"
            >
              Degree Program
            </label>
            <select
              id="degree-program"
              value={degreeProgram}
              onChange={(e) => setDegreeProgram(e.target.value)}
              className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] focus:outline-none transition"
            >
              {Array.from(new Set(DEGREE_PROGRAMS.map((p) => p.group))).map((group) => (
                <optgroup key={group} label={group}>
                  {DEGREE_PROGRAMS.filter((p) => p.group === group).map((program) => (
                    <option key={program.code} value={program.code}>
                      {program.label} ({program.code})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Default Camera Preference
            </span>
            <button
              type="button"
              onClick={() => setDefaultCameraOn((prev) => !prev)}
              className={`w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition cursor-pointer ${
                defaultCameraOn
                  ? 'bg-[#F0FDFA] text-[#0B1221]'
                  : 'bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#0B1221]'
              }`}
            >
              <div className="flex items-center gap-3">
                {defaultCameraOn ? (
                  <Camera className="w-5 h-5 text-[#0D9488] shrink-0" />
                ) : (
                  <CameraOff className="w-5 h-5 text-[#7C8BA1] shrink-0" />
                )}
                <div>
                  <p className="text-sm font-semibold text-[#0B1221]">
                    {defaultCameraOn ? 'Camera ON by default' : 'Camera OFF by default'}
                  </p>
                  <p className="text-xs text-[#526077]">
                    You can always switch it before or during a session.
                  </p>
                </div>
              </div>

              <span
                className={`w-11 h-6 rounded-full p-0.5 transition flex items-center shrink-0 ${
                  defaultCameraOn ? 'bg-[#0D9488] justify-end' : 'bg-[#CBD5E1] justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
              </span>
            </button>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#526077]">
              Study Streak Badge
            </span>
            <button
              type="button"
              onClick={() => setShowStreakBadge((prev) => !prev)}
              className={`w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition cursor-pointer ${
                showStreakBadge
                  ? 'bg-[#FEF3C7]/70 text-[#0B1221]'
                  : 'bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#0B1221]'
              }`}
            >
              <div className="flex items-center gap-3">
                <Flame
                  className={`w-5 h-5 shrink-0 ${
                    showStreakBadge ? 'text-[#B45309]' : 'text-[#7C8BA1]'
                  }`}
                />
                <div>
                  <p className="text-sm font-semibold text-[#0B1221]">
                    {showStreakBadge
                      ? 'Show streak badge in rooms'
                      : 'Hide streak badge in rooms'}
                  </p>
                  <p className="text-xs text-[#526077]">
                    Rest-day friendly (1 free day off per week). Your personal stats stay visible in
                    the lobby either way.
                  </p>
                </div>
              </div>

              <span
                className={`w-11 h-6 rounded-full p-0.5 transition flex items-center shrink-0 ${
                  showStreakBadge ? 'bg-[#0D9488] justify-end' : 'bg-[#CBD5E1] justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
              </span>
            </button>
          </div>

          {error && (
            <div className="rounded-2xl bg-[#FEE2E2] px-4 py-3 text-xs font-medium text-[#BE123C]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            {!isFirstTime && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold text-[#0B1221] transition cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving...' : isFirstTime ? 'Continue to Lobby' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

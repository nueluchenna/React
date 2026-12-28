import { useState, type FormEvent } from 'react';
import { BookOpen, Check, Target, X } from 'lucide-react';

interface GoalEditModalProps {
  initialGoal: string;
  initialCourseTag: string;
  onClose: () => void;
  onSave: (goal: string, courseTag: string) => Promise<void>;
}

export function GoalEditModal({
  initialGoal,
  initialCourseTag,
  onClose,
  onSave,
}: GoalEditModalProps) {
  const [goal, setGoal] = useState(initialGoal);
  const [courseTag, setCourseTag] = useState(initialCourseTag);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = goal.trim();
    if (trimmed.length < 3) {
      setError('Enter a short micro-goal (at least 3 characters).');
      return;
    }

    setSaving(true);
    try {
      await onSave(trimmed, courseTag.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update goal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-edit-title"
    >
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F0FDFA] text-[#0F766E]">
              <Target className="w-3.5 h-3.5" />
              Next Focus Block
            </span>
            <h2
              id="goal-edit-title"
              className="text-xl font-display font-extrabold text-[#0B1221]"
            >
              Update your micro-goal
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal editor"
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="edit-goal-input"
                className="text-xs font-semibold uppercase tracking-wider text-[#526077]"
              >
                Micro-Goal
              </label>
              <span className="text-[11px] text-[#7C8BA1] tabular-nums">{goal.length}/140</span>
            </div>
            <input
              id="edit-goal-input"
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value.slice(0, 140))}
              placeholder="e.g. Solve Linear Algebra Exercise 7"
              required
              autoFocus
              className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-course-input"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#526077]"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#2563EB]" />
              Course / Exam Tag <span className="text-[#7C8BA1] normal-case">(optional)</span>
            </label>
            <input
              id="edit-course-input"
              type="text"
              value={courseTag}
              onChange={(e) => setCourseTag(e.target.value.slice(0, 40))}
              placeholder="e.g. Mathe 2, Thermodynamik"
              className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
            />
          </div>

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
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

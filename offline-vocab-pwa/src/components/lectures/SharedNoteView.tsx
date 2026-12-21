import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Calendar,
  Clock,
  Lock,
  CheckSquare,
  Square,
  Volume2,
  Languages,
  BookmarkPlus,
  Check,
  Loader2,
  Folder,
  ArrowRight
} from 'lucide-react';
import { fetchSharedLecture, type SharedLectureRecord } from '../../services/sharedNoteService';
import { saveLectureRecord } from '../../db/database';
import { pushLectureToCloud } from '../../services/cloudSyncService';
import { ttsService } from '../../services/ttsService';
import { useAuth } from '../../hooks/useAuth';
import { AuthModal } from '../auth/AuthModal';
import { BuiltByTGB } from '../BuiltByTGB';

interface SharedNoteViewProps {
  shareId: string;
  onOpenApp: () => void;
}

function formatDuration(secs: number): string {
  const mins = Math.max(1, Math.round((secs || 0) / 60));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function formatLectureDate(dateVal: Date | string): string {
  const d = new Date(dateVal);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const SharedNoteView: React.FC<SharedNoteViewProps> = ({ shareId, onOpenApp }) => {
  const { user, isSignedIn } = useAuth();
  const [record, setRecord] = useState<SharedLectureRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [checkedTodos, setCheckedTodos] = useState<Record<number, boolean>>({});
  const [isSavingCopy, setIsSavingCopy] = useState(false);
  const [savedCopy, setSavedCopy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    fetchSharedLecture(shareId).then(({ record: data, error: err }) => {
      if (cancelled) return;
      if (err || !data) {
        setError(err || 'Shared note not found.');
      } else {
        setRecord(data);
      }
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  const handleSaveCopyToLibrary = async () => {
    if (!record || isSavingCopy || savedCopy) return;
    if (!isSignedIn || !user) {
      setShowAuthModal(true);
      return;
    }

    setIsSavingCopy(true);
    try {
      const saved = await saveLectureRecord({
        title: record.lecture.summary?.title || record.lecture.title,
        folder: record.lecture.folder || 'Shared Notes',
        createdAt: new Date(record.lecture.createdAt),
        durationSeconds: record.lecture.durationSeconds,
        entries: record.lecture.entries,
        summary: record.lecture.summary
      });
      await pushLectureToCloud(user.id, saved);
      setSavedCopy(true);
    } finally {
      setIsSavingCopy(false);
    }
  };

  const lecture = record?.lecture;
  const summary = lecture?.summary;
  const previewEntries = lecture ? lecture.entries.slice(0, 2) : [];
  const remainingEntries = lecture ? lecture.entries.slice(2) : [];
  const previewKeyPoints = summary ? summary.keyPoints.slice(0, 2) : [];
  const remainingKeyPoints = summary ? summary.keyPoints.slice(2) : [];

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      {/* Sticky Minimal Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenApp}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="relative w-9 h-9 rounded-xl bg-[#0B1221] flex items-center justify-center">
              <span className="font-display font-extrabold text-white text-base leading-none">
                k
              </span>
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white" />
            </div>
            <span className="font-display font-extrabold text-[#0B1221] text-lg tracking-tight">
              klar
            </span>
          </button>

          <div className="flex items-center gap-2">
            {!isSignedIn ? (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
              >
                Sign in free
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenApp}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-xs font-semibold transition cursor-pointer"
              >
                <span>Open klar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 pt-8 pb-20 space-y-8">
        {isLoading ? (
          <div className="bg-[#F4F6F9] rounded-3xl p-12 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-6 h-6 text-[#2563EB] animate-spin" />
            <p className="text-sm font-medium text-[#526077]">Loading shared lecture notes...</p>
          </div>
        ) : error || !record || !lecture ? (
          <div className="bg-[#F4F6F9] rounded-3xl p-10 text-center space-y-4">
            <p className="font-display font-extrabold text-xl text-[#0B1221]">
              Note not available
            </p>
            <p className="text-sm text-[#526077] max-w-md mx-auto">
              {error || 'This shared lecture link may have expired or been removed.'}
            </p>
            <button
              type="button"
              onClick={onOpenApp}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
            >
              Open klar live translator
            </button>
          </div>
        ) : (
          <>
            {/* Editorial Hero */}
            <section className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Shared by {record.ownerName}
                </span>
                {lecture.folder && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EBF0F5] text-[#0B1221] text-xs font-semibold">
                    <Folder className="w-3 h-3 text-[#526077]" />
                    {lecture.folder}
                  </span>
                )}
              </div>

              <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221] tracking-tight">
                {summary?.title || lecture.title}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#526077] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatLectureDate(lecture.createdAt)}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {formatDuration(lecture.durationSeconds)}
                </span>
                <span>•</span>
                <span>{lecture.entries.length} timestamped lines</span>
              </div>

              {/* Action rail when unlocked */}
              {isSignedIn && (
                <div className="flex items-center gap-2.5 flex-wrap pt-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveCopyToLibrary()}
                    disabled={isSavingCopy || savedCopy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-80 text-white text-sm font-semibold transition cursor-pointer"
                  >
                    {savedCopy ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Saved to your Notes</span>
                      </>
                    ) : isSavingCopy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-4 h-4" />
                        <span>Save copy to my Notes</span>
                      </>
                    )}
                  </button>

                  {savedCopy && (
                    <button
                      type="button"
                      onClick={onOpenApp}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-sm font-semibold transition cursor-pointer"
                    >
                      Open my library
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Summary Section (Teaser for guests, full for signed-in users) */}
            {summary && (
              <section className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Lecture summary &amp; to-dos
                  </span>
                  <span className="text-[11px] font-medium text-[#7C8BA1]">
                    {summary.source === 'ai' ? 'AI summary' : 'Summary'}
                  </span>
                </div>

                {summary.overview && (
                  <div className="bg-white rounded-2xl p-4 space-y-1">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                      Overview
                    </h2>
                    <p className="text-sm text-[#0B1221] leading-relaxed">{summary.overview}</p>
                  </div>
                )}

                {previewKeyPoints.length > 0 && (
                  <div className="bg-white rounded-2xl p-4 space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                      Key takeaways
                    </h2>
                    <ul className="space-y-1.5 text-sm text-[#0B1221]">
                      {(isSignedIn ? summary.keyPoints : previewKeyPoints).map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] mt-2 shrink-0" />
                          <span className="leading-snug">{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {isSignedIn && (
                  <>
                    <div className="bg-white rounded-2xl p-4 space-y-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                        To-dos &amp; deadlines
                      </h2>
                      {summary.actionItems.length === 0 ? (
                        <p className="text-xs text-[#7C8BA1]">
                          No homework, exams, or deadlines mentioned.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {summary.actionItems.map((item, idx) => {
                            const checked = Boolean(checkedTodos[idx]);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  setCheckedTodos((prev) => ({ ...prev, [idx]: !prev[idx] }))
                                }
                                className="w-full flex items-start gap-2.5 text-left text-sm cursor-pointer"
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-[#0D9488] mt-0.5 shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-[#7C8BA1] mt-0.5 shrink-0" />
                                )}
                                <span
                                  className={
                                    checked ? 'line-through text-[#7C8BA1]' : 'text-[#0B1221]'
                                  }
                                >
                                  {item}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {summary.keyTerms.length > 0 && (
                      <div className="bg-white rounded-2xl p-4 space-y-2.5">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                          Key vocabulary
                        </h2>
                        <div className="flex flex-wrap gap-2">
                          {summary.keyTerms.map((kt, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFF6FF] text-xs"
                            >
                              <span className="font-semibold text-[#1D4ED8]">{kt.term}</span>
                              {kt.meaning && (
                                <span className="text-[#526077]">· {kt.meaning}</span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* Transcript Preview (always shows first 2 lines) */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077] px-1">
                Timestamped German &amp; English transcript
              </h2>

              <div className="bg-[#F4F6F9] rounded-3xl p-3 space-y-2">
                {(isSignedIn ? lecture.entries : previewEntries).map((entry, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                  >
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => ttsService.speakGerman(entry.german)}
                        className="w-7 h-7 rounded-full bg-[#EBF0F5] hover:bg-[#2563EB] text-[#0B1221] hover:text-white flex items-center justify-center transition cursor-pointer"
                        title="Speak German"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[10px] font-medium tabular-nums text-[#7C8BA1]">
                        {entry.timeLabel}
                      </span>
                    </div>

                    <div className="flex-1 space-y-1 min-w-0">
                      <p className="text-sm text-[#0B1221] leading-snug">{entry.german}</p>
                      {entry.english && (
                        <div className="flex items-start gap-1.5 pl-2.5 py-0.5 border-l-2 border-[#0D9488]">
                          <Languages className="w-3 h-3 text-[#0D9488] mt-0.5 shrink-0" />
                          <p className="text-xs text-[#0F766E] font-medium leading-snug">
                            {entry.english}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Viral Registration Gate for Guests */}
              {!isSignedIn && (
                <div className="relative mt-4">
                  {/* Blurred tease of remaining content */}
                  {(remainingEntries.length > 0 || remainingKeyPoints.length > 0) && (
                    <div
                      aria-hidden="true"
                      className="bg-[#F4F6F9] rounded-3xl p-4 space-y-2.5 blur-[5px] opacity-65 select-none pointer-events-none max-h-60 overflow-hidden"
                    >
                      {remainingEntries.slice(0, 4).map((entry, idx) => (
                        <div key={idx} className="bg-white rounded-2xl p-3.5 space-y-1">
                          <p className="text-sm text-[#0B1221]">{entry.german}</p>
                          {entry.english && (
                            <p className="text-xs text-[#0F766E]">{entry.english}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Floating Sign-in CTA Card */}
                  <div
                    className={`${
                      remainingEntries.length > 0 || remainingKeyPoints.length > 0
                        ? '-mt-36 relative z-10'
                        : ''
                    } bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#E2E8F0] text-center space-y-4 max-w-xl mx-auto`}
                  >
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-semibold">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Free student account</span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-xl sm:text-2xl font-display font-extrabold text-[#0B1221] tracking-tight">
                        Sign in free to view the full lecture notes
                      </h3>
                      <p className="text-sm text-[#526077] leading-relaxed">
                        Unlock all{' '}
                        <strong className="text-[#0B1221] tabular-nums">
                          {lecture.entries.length}
                        </strong>{' '}
                        timestamped German &amp; English lines, complete to-dos &amp; key terms, and
                        save a copy to your own klar library — plus get 3 hrs/day of live Bavarian
                        &amp; German lecture translation free.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAuthModal(true)}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>Sign in free to unlock</span>
                      </button>

                      <button
                        type="button"
                        onClick={onOpenApp}
                        className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-sm font-semibold transition cursor-pointer"
                      >
                        Try klar live
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <BuiltByTGB className="pb-8" />

      <AuthModal
        isOpen={showAuthModal}
        user={user}
        onClose={() => setShowAuthModal(false)}
      />
    </div>
  );
};

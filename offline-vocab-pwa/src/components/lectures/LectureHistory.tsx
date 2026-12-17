import React, { useState } from 'react';
import {
  FileText,
  Sparkles,
  Trash2,
  ArrowLeft,
  Clock,
  Calendar,
  CheckSquare,
  Square,
  Copy,
  Check,
  Loader2,
  Volume2,
  Languages
} from 'lucide-react';
import { SavedLecture } from '../../types/flashcard';
import { ttsService } from '../../services/ttsService';
import { classifyGermanToken } from '../../services/translationService';

interface LectureHistoryProps {
  lectures: SavedLecture[];
  selectedLectureId: number | null;
  isSummarizingId: number | null;
  onSelectLecture: (id: number | null) => void;
  onGenerateSummary: (lecture: SavedLecture) => Promise<void>;
  onDeleteLecture: (id: number) => Promise<void>;
  onWordSelect: (word: string, sentence: string, existingTranslation?: string) => void;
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

export const LectureHistory: React.FC<LectureHistoryProps> = ({
  lectures,
  selectedLectureId,
  isSummarizingId,
  onSelectLecture,
  onGenerateSummary,
  onDeleteLecture,
  onWordSelect
}) => {
  const [checkedTodos, setCheckedTodos] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const selectedLecture =
    selectedLectureId !== null
      ? lectures.find((l) => l.id === selectedLectureId) || null
      : null;

  const handleCopyMarkdown = (lecture: SavedLecture) => {
    const dateStr = formatLectureDate(lecture.createdAt);
    const lines: string[] = [
      `# ${lecture.summary?.title || lecture.title}`,
      `Date: ${dateStr} · Duration: ${formatDuration(lecture.durationSeconds)}`,
      ''
    ];

    if (lecture.summary) {
      lines.push('## Summary', lecture.summary.overview, '');
      if (lecture.summary.keyPoints.length > 0) {
        lines.push('## Key Takeaways', ...lecture.summary.keyPoints.map((p) => `- ${p}`), '');
      }
      if (lecture.summary.actionItems.length > 0) {
        lines.push('## To-Dos', ...lecture.summary.actionItems.map((a) => `- [ ] ${a}`), '');
      }
      if (lecture.summary.keyTerms.length > 0) {
        lines.push(
          '## Key Terms',
          ...lecture.summary.keyTerms.map((k) => `- **${k.term}**: ${k.meaning}`),
          ''
        );
      }
    }

    lines.push('## Timestamped Transcript');
    for (const entry of lecture.entries) {
      lines.push(`- [${entry.timeLabel}] ${entry.german}`);
      if (entry.english) lines.push(`  _${entry.english}_`);
    }

    navigator.clipboard.writeText(lines.join('\n'));
    if (lecture.id) {
      setCopiedId(lecture.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // ── Detail View for a Single Saved Lecture ─────────────────────────────────
  if (selectedLecture) {
    const isGenerating = isSummarizingId === selectedLecture.id;
    const summary = selectedLecture.summary;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onSelectLecture(null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All notes</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void onGenerateSummary(selectedLecture)}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {isGenerating
                  ? 'Summarizing...'
                  : summary
                  ? 'Refresh summary'
                  : 'Generate summary'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyMarkdown(selectedLecture)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-xs font-semibold transition cursor-pointer"
            >
              {copiedId === selectedLecture.id ? (
                <Check className="w-3.5 h-3.5 text-[#0D9488]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === selectedLecture.id ? 'Copied!' : 'Copy notes'}</span>
            </button>

            {selectedLecture.id && (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteLecture(selectedLecture.id!);
                  onSelectLecture(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] text-xs font-semibold transition cursor-pointer"
                title="Delete lecture"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Lecture Hero */}
        <section className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#526077] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {formatLectureDate(selectedLecture.createdAt)}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDuration(selectedLecture.durationSeconds)}
            </span>
            <span>•</span>
            <span>{selectedLecture.entries.length} lines</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#0B1221] tracking-tight">
            {summary?.title || selectedLecture.title}
          </h1>
        </section>

        {/* Google Meet-Style AI Summary Card */}
        <section className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              <Sparkles className="w-3.5 h-3.5" />
              Lecture summary &amp; to-dos
            </span>
            {summary && (
              <span className="text-[11px] font-medium text-[#7C8BA1]">
                {summary.source === 'ai' ? 'AI summary' : 'Quick local summary'}
              </span>
            )}
          </div>

          {isGenerating ? (
            <div className="bg-white rounded-2xl p-6 flex items-center gap-3 text-sm text-[#526077]">
              <Loader2 className="w-5 h-5 text-[#2563EB] animate-spin shrink-0" />
              <span>Analyzing lecture transcript, extracting key takeaways and to-dos...</span>
            </div>
          ) : summary ? (
            <div className="space-y-4">
              {/* Overview */}
              {summary.overview && (
                <div className="bg-white rounded-2xl p-4 space-y-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                    Overview
                  </h2>
                  <p className="text-sm text-[#0B1221] leading-relaxed">{summary.overview}</p>
                </div>
              )}

              {/* Key Takeaways */}
              {summary.keyPoints.length > 0 && (
                <div className="bg-white rounded-2xl p-4 space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                    Key takeaways
                  </h2>
                  <ul className="space-y-1.5 text-sm text-[#0B1221]">
                    {summary.keyPoints.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] mt-2 shrink-0" />
                        <span className="leading-snug">{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* To-Dos / Action Items */}
              <div className="bg-white rounded-2xl p-4 space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                  To-dos &amp; deadlines
                </h2>
                {summary.actionItems.length === 0 ? (
                  <p className="text-xs text-[#7C8BA1]">
                    No homework, exams, or deadlines were mentioned in this recording.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {summary.actionItems.map((item, idx) => {
                      const todoKey = `${selectedLecture.id}-${idx}`;
                      const checked = Boolean(checkedTodos[todoKey]);
                      return (
                        <button
                          key={todoKey}
                          type="button"
                          onClick={() =>
                            setCheckedTodos((prev) => ({ ...prev, [todoKey]: !prev[todoKey] }))
                          }
                          className="w-full flex items-start gap-2.5 text-left text-sm cursor-pointer group"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-[#0D9488] mt-0.5 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[#7C8BA1] group-hover:text-[#2563EB] mt-0.5 shrink-0" />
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

              {/* Key Vocabulary Terms */}
              {summary.keyTerms.length > 0 && (
                <div className="bg-white rounded-2xl p-4 space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                    Key vocabulary (tap to save flashcard)
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {summary.keyTerms.map((kt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const matchingEntry = selectedLecture.entries.find((e) =>
                            e.german.toLowerCase().includes(kt.term.toLowerCase())
                          );
                          onWordSelect(
                            kt.term,
                            matchingEntry?.german || kt.term,
                            matchingEntry?.english || kt.meaning
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs transition cursor-pointer"
                      >
                        <span className="font-semibold text-[#1D4ED8]">{kt.term}</span>
                        {kt.meaning && (
                          <span className="text-[#526077]">· {kt.meaning}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#526077]">
                Generate an instant lecture summary with key takeaways, to-dos, and vocabulary.
              </p>
              <button
                type="button"
                onClick={() => void onGenerateSummary(selectedLecture)}
                className="px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                Generate now
              </button>
            </div>
          )}
        </section>

        {/* Full Timestamped Transcript */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077] px-1">
            Timestamped transcript (tap any German word to save card)
          </h2>
          <div className="bg-[#F4F6F9] rounded-3xl p-3 space-y-2">
            {selectedLecture.entries.map((entry, idx) => (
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
                  <p className="text-sm text-[#0B1221] flex flex-wrap gap-x-1 gap-y-0.5 leading-snug">
                    {entry.german.split(/\s+/).filter(Boolean).map((word, wIdx) => {
                      const tokenType = classifyGermanToken(word);
                      const badge =
                        tokenType === 'bavarian'
                          ? 'bg-[#FEF3C7] text-[#B45309] font-semibold'
                          : tokenType === 'tech'
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                          : '';
                      return (
                        <span
                          key={wIdx}
                          onClick={() => onWordSelect(word, entry.german, entry.english)}
                          className={`cursor-pointer px-1 py-0.5 rounded-md hover:bg-[#EBF0F5] hover:text-[#2563EB] transition select-none ${badge}`}
                        >
                          {word}
                        </span>
                      );
                    })}
                  </p>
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
        </section>
      </div>
    );
  }

  // ── Saved Lectures List View ───────────────────────────────────────────────
  return (
    <div className="space-y-8">
      <section className="space-y-1.5">
        <div className="text-sm font-medium text-[#526077]">
          Auto-saved lecture transcripts &amp; AI summaries
        </div>
        <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221] tracking-tight tabular-nums">
          {lectures.length} saved {lectures.length === 1 ? 'lecture' : 'lectures'}
        </h1>
      </section>

      {lectures.length === 0 ? (
        <div className="bg-[#F4F6F9] rounded-3xl p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-white mx-auto flex items-center justify-center shadow-sm">
            <FileText className="w-5 h-5 text-[#2563EB]" />
          </div>
          <p className="font-display font-bold text-[#0B1221]">No saved lectures yet</p>
          <p className="text-xs sm:text-sm text-[#526077] max-w-sm mx-auto">
            Whenever you tap <strong className="text-[#0B1221]">Stop</strong> after recording a
            lecture, klar automatically saves the timestamped transcript and builds a summary with
            to-dos here.
          </p>
        </div>
      ) : (
        <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2.5">
          {lectures.map((lecture) => (
            <div
              key={lecture.id}
              onClick={() => onSelectLecture(lecture.id ?? null)}
              className="bg-white hover:bg-[#FAFBFD] rounded-2xl p-4 flex items-center justify-between gap-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition cursor-pointer"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-display font-bold text-sm sm:text-base text-[#0B1221] truncate">
                    {lecture.summary?.title || lecture.title}
                  </p>
                  {lecture.summary && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-semibold">
                      <Sparkles className="w-2.5 h-2.5" />
                      Summary
                    </span>
                  )}
                </div>

                {lecture.summary?.overview && (
                  <p className="text-xs text-[#526077] line-clamp-1">
                    {lecture.summary.overview}
                  </p>
                )}

                <div className="flex items-center gap-2.5 text-[11px] font-medium text-[#7C8BA1] tabular-nums">
                  <span>{formatLectureDate(lecture.createdAt)}</span>
                  <span>•</span>
                  <span>{formatDuration(lecture.durationSeconds)}</span>
                  <span>•</span>
                  <span>{lecture.entries.length} lines</span>
                </div>
              </div>

              {lecture.id && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDeleteLecture(lecture.id!);
                  }}
                  className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#FEE2E2] text-[#7C8BA1] hover:text-[#BE123C] flex items-center justify-center transition shrink-0 cursor-pointer"
                  title="Delete lecture"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { VocabFlashcard } from '../../types/flashcard';
import { Play, Download, Trash2, Volume2, BookOpen } from 'lucide-react';
import { ttsService } from '../../services/ttsService';

interface DeckDashboardProps {
  allCards: VocabFlashcard[];
  dueCount: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  onStartReview: () => void;
  onDeleteCard: (id?: number) => void;
}

export const DeckDashboard: React.FC<DeckDashboardProps> = ({
  allCards,
  dueCount,
  newCount,
  learningCount,
  reviewCount,
  onStartReview,
  onDeleteCard
}) => {
  const exportCSV = () => {
    if (!allCards.length) return;
    const safeCell = (val: string) => {
      const str = String(val || '');
      // Prevent Excel/Sheets CSV formula injection
      const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };
    const rows = allCards.map(
      (c) => `${safeCell(c.frontCloze)},${safeCell(c.backAnswer)},${safeCell(c.translatedSentence)}`
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + rows.join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `klar_Export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Hero */}
      <section className="space-y-5">
        <div className="space-y-1.5">
          <div className="text-sm font-medium text-[#526077]">
            FSRS spaced repetition deck
          </div>
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-4xl sm:text-5xl font-display font-extrabold tabular-nums text-[#0B1221] tracking-tight">
              {dueCount} {dueCount === 1 ? 'card' : 'cards'} due
            </h1>
            <span className="text-sm font-medium text-[#526077] tabular-nums">
              of {allCards.length} saved
            </span>
          </div>
        </div>

        {/* Pill Action Rail */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onStartReview}
            disabled={dueCount === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#EBF0F5] disabled:text-[#7C8BA1] text-white font-semibold text-sm transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {dueCount > 0 ? `Study ${dueCount} due now` : 'All caught up'}
            </span>
          </button>

          {allCards.length > 0 && (
            <button
              type="button"
              onClick={exportCSV}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </section>

      {/* Borderless Cool-Alabaster Stat Cards (Manni Balance Cards Style) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col justify-between min-h-[128px]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            New
          </span>
          <div className="mt-3">
            <div className="text-3xl font-display font-extrabold tabular-nums text-[#2563EB]">
              {newCount}
            </div>
            <div className="text-xs text-[#7C8BA1] mt-1">Freshly captured</div>
          </div>
        </div>

        <div className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col justify-between min-h-[128px]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            Learning
          </span>
          <div className="mt-3">
            <div className="text-3xl font-display font-extrabold tabular-nums text-[#D97706]">
              {learningCount}
            </div>
            <div className="text-xs text-[#7C8BA1] mt-1">Short-term memory</div>
          </div>
        </div>

        <div className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col justify-between min-h-[128px]">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
            To review
          </span>
          <div className="mt-3">
            <div className="text-3xl font-display font-extrabold tabular-nums text-[#0D9488]">
              {reviewCount}
            </div>
            <div className="text-xs text-[#7C8BA1] mt-1">Long-term retention</div>
          </div>
        </div>
      </section>

      {/* Saved Cards List (Manni Feed Style) */}
      {allCards.length === 0 ? (
        <div className="bg-[#F4F6F9] rounded-3xl p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-white mx-auto flex items-center justify-center shadow-sm">
            <BookOpen className="w-5 h-5 text-[#2563EB]" />
          </div>
          <p className="font-display font-bold text-[#0B1221]">No saved cards yet</p>
          <p className="text-xs text-[#526077] max-w-sm mx-auto">
            Tap any word in your live German transcript to generate a Cloze flashcard and save it
            here for offline spaced repetition.
          </p>
        </div>
      ) : (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077] px-1">
            All saved cards ({allCards.length})
          </h2>
          <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2 max-h-96 overflow-y-auto">
            {allCards.map((card) => (
              <div
                key={card.id}
                className="bg-white rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-[#0B1221] truncate">
                    {card.backAnswer}
                  </p>
                  <p className="text-xs text-[#526077] line-clamp-1">{card.frontCloze}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => ttsService.speakGerman(card.originalSentence)}
                    className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#2563EB] text-[#526077] hover:text-white flex items-center justify-center transition cursor-pointer"
                    title="Play German sentence"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCard(card.id)}
                    className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#FEE2E2] text-[#7C8BA1] hover:text-[#BE123C] flex items-center justify-center transition cursor-pointer"
                    title="Delete card"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Rating } from 'ts-fsrs';
import { VocabFlashcard, ReviewGrade } from '../../types/flashcard';
import { getNextIntervalPreviews } from '../../db/database';
import { ttsService } from '../../services/ttsService';
import { Volume2, Eye, ArrowLeft, CheckCircle2 } from 'lucide-react';

interface FlashcardPlayerProps {
  dueCards: VocabFlashcard[];
  onGrade: (card: VocabFlashcard, grade: ReviewGrade) => Promise<void>;
  onExit: () => void;
}

export const FlashcardPlayer: React.FC<FlashcardPlayerProps> = ({
  dueCards,
  onGrade,
  onExit
}) => {
  const [isBackShown, setIsBackShown] = useState(false);

  if (dueCards.length === 0) {
    return (
      <div className="bg-[#F4F6F9] rounded-3xl p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-white mx-auto flex items-center justify-center shadow-sm">
          <CheckCircle2 className="w-6 h-6 text-[#0D9488]" />
        </div>
        <div className="space-y-1">
          <p className="font-display text-xl font-extrabold text-[#0B1221]">Session complete</p>
          <p className="text-sm text-[#526077]">
            You have reviewed all due cards for right now.
          </p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
        >
          Back to deck
        </button>
      </div>
    );
  }

  const currentCard = dueCards[0];
  const intervals = getNextIntervalPreviews(currentCard);

  const handleSelectGrade = async (grade: ReviewGrade) => {
    setIsBackShown(false);
    await onGrade(currentCard, grade);
  };

  const handleReveal = () => {
    setIsBackShown(true);
    ttsService.speakGerman(currentCard.originalSentence);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Exit session</span>
        </button>
        <span className="text-xs font-semibold tabular-nums text-[#526077] bg-[#F4F6F9] px-3.5 py-1.5 rounded-full">
          {dueCards.length} remaining
        </span>
      </div>

      <div className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-7 min-h-[300px] flex flex-col justify-between gap-6">
        {/* Card Prompt (Cloze) */}
        <div className="bg-white rounded-2xl p-6 shadow-[0_1px_2px_rgba(11,18,33,0.04)] space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#2563EB]">
              Cloze context
            </span>
            <button
              type="button"
              onClick={() => ttsService.speakGerman(currentCard.originalSentence)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#EBF0F5] hover:bg-[#2563EB] text-[#0B1221] hover:text-white px-3 py-1.5 rounded-full transition cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Speak</span>
            </button>
          </div>

          <p className="text-xl sm:text-2xl font-display font-bold text-[#0B1221] leading-relaxed py-2">
            {currentCard.frontCloze}
          </p>
        </div>

        {/* Back Answer Section */}
        {isBackShown ? (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl p-5 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
              <div className="space-y-1">
                <p className="text-lg font-display font-extrabold text-[#0D9488]">
                  {currentCard.backAnswer}
                </p>
                <p className="text-sm text-[#0B1221]">{currentCard.originalSentence}</p>
                <p className="text-xs text-[#526077] italic">{currentCard.translatedSentence}</p>
              </div>
              <button
                type="button"
                onClick={() => ttsService.speakGerman(currentCard.targetWord)}
                className="w-10 h-10 rounded-full bg-[#F0FDFA] hover:bg-[#0D9488] text-[#0D9488] hover:text-white flex items-center justify-center transition shrink-0 cursor-pointer"
                title="Pronounce target word"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {/* 4 FSRS Rating Buttons */}
            <div className="grid grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => handleSelectGrade(Rating.Again)}
                className="flex flex-col items-center py-3 px-2 rounded-2xl bg-[#FEE2E2] hover:bg-[#BE123C] text-[#BE123C] hover:text-white transition cursor-pointer"
              >
                <span className="text-[11px] font-mono font-semibold opacity-80">
                  {intervals[Rating.Again]}
                </span>
                <span className="text-sm font-bold">Again</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectGrade(Rating.Hard)}
                className="flex flex-col items-center py-3 px-2 rounded-2xl bg-[#FEF3C7] hover:bg-[#D97706] text-[#B45309] hover:text-white transition cursor-pointer"
              >
                <span className="text-[11px] font-mono font-semibold opacity-80">
                  {intervals[Rating.Hard]}
                </span>
                <span className="text-sm font-bold">Hard</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectGrade(Rating.Good)}
                className="flex flex-col items-center py-3 px-2 rounded-2xl bg-[#CCFBF1] hover:bg-[#0D9488] text-[#0F766E] hover:text-white transition cursor-pointer"
              >
                <span className="text-[11px] font-mono font-semibold opacity-80">
                  {intervals[Rating.Good]}
                </span>
                <span className="text-sm font-bold">Good</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectGrade(Rating.Easy)}
                className="flex flex-col items-center py-3 px-2 rounded-2xl bg-[#DBEAFE] hover:bg-[#2563EB] text-[#1D4ED8] hover:text-white transition cursor-pointer"
              >
                <span className="text-[11px] font-mono font-semibold opacity-80">
                  {intervals[Rating.Easy]}
                </span>
                <span className="text-sm font-bold">Easy</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleReveal}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold py-3.5 rounded-full transition cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Show answer</span>
          </button>
        )}
      </div>
    </div>
  );
};

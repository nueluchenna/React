import React from 'react';
import { TranscriptSegment } from '../../types/flashcard';
import { Volume2, Sparkles, Radio, Languages } from 'lucide-react';
import { ttsService } from '../../services/ttsService';
import { classifyGermanToken } from '../../services/translationService';

interface InteractiveTranscriptProps {
  segments: TranscriptSegment[];
  interimText?: string;
  interimTranslation?: string;
  onWordSelect: (word: string, sentence: string, existingTranslation?: string) => void;
}

export const InteractiveTranscript: React.FC<InteractiveTranscriptProps> = ({
  segments,
  interimText,
  interimTranslation,
  onWordSelect
}) => {
  if (segments.length === 0 && !interimText) {
    return (
      <div className="bg-[#F4F6F9] rounded-3xl p-10 sm:p-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-white mx-auto flex items-center justify-center shadow-sm">
          <Sparkles className="w-5 h-5 text-[#2563EB]" />
        </div>
        <p className="font-display font-bold text-[#0B1221] text-base">
          No live transcript yet
        </p>
        <p className="text-xs sm:text-sm text-[#526077] max-w-md mx-auto leading-relaxed">
          Tap <strong className="text-[#0B1221]">Start transcribe</strong> or{' '}
          <strong className="text-[#0B1221]">Bavarian sample</strong> above. Technical terms (
          <span className="text-[#1D4ED8] font-semibold">blue</span>) and Bavarian dialect (
          <span className="text-[#B45309] font-semibold">amber</span>) are highlighted automatically
          with live English subtitles underneath.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
          Live transcript · Tap any word to save card
        </h2>
        <div className="flex items-center gap-3 text-[11px] font-medium text-[#526077]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Tech vocab
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" /> Bavarian
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0D9488]" /> English
          </span>
        </div>
      </div>

      <div className="bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2.5 max-h-[62vh] overflow-y-auto">
        {segments.map((segment) => (
          <div key={segment.chunkId} className="space-y-2.5">
            {segment.sentences.map((sentence) => (
              <div
                key={sentence.sentenceId}
                className="flex items-start gap-3 p-4 rounded-2xl bg-white shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition"
              >
                <button
                  type="button"
                  onClick={() => ttsService.speakGerman(sentence.rawText)}
                  title="Listen to sentence in German"
                  className="mt-0.5 w-9 h-9 rounded-full bg-[#EBF0F5] hover:bg-[#2563EB] text-[#0B1221] hover:text-white flex items-center justify-center transition shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                </button>

                <div className="flex-1 space-y-2.5 min-w-0">
                  {/* Clickable German Sentence Tokens */}
                  <p className="text-[15px] sm:text-base leading-relaxed text-[#0B1221] flex flex-wrap gap-x-1 gap-y-1">
                    {sentence.words.map((word, idx) => {
                      const tokenType = classifyGermanToken(word);
                      const badgeStyle =
                        tokenType === 'bavarian'
                          ? 'bg-[#FEF3C7] text-[#B45309] font-semibold border border-[#FDE68A]'
                          : tokenType === 'tech'
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold border border-[#BFDBFE]'
                          : 'border border-transparent';

                      return (
                        <span
                          key={`${sentence.sentenceId}-w-${idx}`}
                          onClick={() =>
                            onWordSelect(word, sentence.rawText, sentence.translatedText)
                          }
                          title={
                            tokenType === 'bavarian'
                              ? 'Bavarian expression — tap to translate & normalize'
                              : tokenType === 'tech'
                              ? 'Technical vocabulary — tap to create flashcard'
                              : 'Tap to translate in context'
                          }
                          className={`cursor-pointer px-1.5 py-0.5 rounded-lg hover:bg-[#EBF0F5] hover:text-[#2563EB] active:bg-[#2563EB] active:text-white transition select-none ${badgeStyle}`}
                        >
                          {word}
                        </span>
                      );
                    })}
                  </p>

                  {/* Clean Teal English Subtitle */}
                  <div className="flex items-start gap-2 pl-3 py-1.5 pr-3 border-l-2 border-[#0D9488] bg-[#F0FDFA] rounded-r-xl">
                    <Languages className="w-3.5 h-3.5 text-[#0D9488] mt-0.5 shrink-0" />
                    <p className="text-xs sm:text-sm text-[#0F766E] font-medium leading-snug">
                      {sentence.translatedText || 'Translating to English...'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}

        {/* Live streaming interim speech + live translation preview */}
        {interimText && (
          <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1.5">
            <div className="flex items-center gap-2 text-[#1D4ED8]">
              <Radio className="w-4 h-4 text-[#2563EB] animate-pulse shrink-0" />
              <p className="text-sm font-semibold">{interimText} ...</p>
            </div>
            {interimTranslation && (
              <div className="flex items-center gap-1.5 pl-6 text-[#0F766E]">
                <Languages className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
                <p className="text-xs font-medium italic">{interimTranslation} ...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

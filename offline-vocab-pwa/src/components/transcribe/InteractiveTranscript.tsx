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
      <div className="bg-slate-900/50 border border-dashed border-slate-800 rounded-xl p-10 text-center space-y-2">
        <Sparkles className="w-8 h-8 text-slate-600 mx-auto" />
        <p className="text-slate-300 font-medium">No live transcript yet</p>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Tap <strong>Start Live Transcribe</strong> (with Soniox real-time streaming) or click{' '}
          <strong>Bavarian Sample</strong> above. Technical terms (
          <span className="text-blue-300">blue</span>) and Bavarian dialect (
          <span className="text-amber-300">amber</span>) are auto-highlighted with live English
          translations underneath every sentence.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg space-y-4 max-h-[65vh] overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">
          Live Dual-Language Transcript (Tap any German word for FSRS Card)
        </span>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-400" /> Tech Vocab
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> Bavarian
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> English Subtitle
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {segments.map((segment) => (
          <div key={segment.chunkId} className="space-y-2.5">
            {segment.sentences.map((sentence) => (
              <div
                key={sentence.sentenceId}
                className="group flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 transition"
              >
                <button
                  type="button"
                  onClick={() => ttsService.speakGerman(sentence.rawText)}
                  title="Listen to sentence in German"
                  className="mt-1 p-1.5 rounded-md bg-slate-800 text-slate-300 hover:text-white hover:bg-blue-600 transition shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>

                <div className="flex-1 space-y-2">
                  {/* Clickable German Sentence Tokens */}
                  <p className="text-base leading-relaxed text-slate-100 flex flex-wrap gap-x-1.5 gap-y-1">
                    {sentence.words.map((word, idx) => {
                      const tokenType = classifyGermanToken(word);
                      const badgeStyle =
                        tokenType === 'bavarian'
                          ? 'bg-amber-500/20 text-amber-200 border-amber-500/40 font-medium'
                          : tokenType === 'tech'
                          ? 'bg-blue-500/15 text-blue-200 border-blue-500/35 font-medium'
                          : 'border-transparent';

                      return (
                        <span
                          key={`${sentence.sentenceId}-w-${idx}`}
                          onClick={() =>
                            onWordSelect(word, sentence.rawText, sentence.translatedText)
                          }
                          title={
                            tokenType === 'bavarian'
                              ? 'Bavarian expression — tap to translate & normalize to Hochdeutsch'
                              : tokenType === 'tech'
                              ? 'Technical vocabulary — tap to create Cloze flashcard'
                              : 'Tap to translate in context'
                          }
                          className={`cursor-pointer px-1.5 py-0.5 rounded hover:bg-blue-600/30 hover:text-blue-200 active:bg-blue-600 active:text-white transition select-none border hover:border-blue-500/40 ${badgeStyle}`}
                        >
                          {word}
                        </span>
                      );
                    })}
                  </p>

                  {/* English Translation Subtitle directly underneath the German text */}
                  <div className="flex items-start gap-1.5 pl-2 border-l-2 border-emerald-500/60 bg-emerald-950/20 py-1 px-2 rounded-r-md">
                    <Languages className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    <p className="text-xs sm:text-sm text-emerald-300 font-medium leading-snug">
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
          <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-800/60 space-y-1.5">
            <div className="flex items-center gap-2 text-blue-200">
              <Radio className="w-4 h-4 text-blue-400 animate-pulse shrink-0" />
              <p className="text-sm font-medium">{interimText} ...</p>
            </div>
            {interimTranslation && (
              <div className="flex items-center gap-1.5 pl-6 text-emerald-300/90">
                <Languages className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <p className="text-xs italic">{interimTranslation} ...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

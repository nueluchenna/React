import React, { useEffect, useRef, useState, useCallback } from 'react';
import { TranscriptSegment } from '../../types/flashcard';
import { Volume2, Sparkles, Radio, Languages, ArrowDown } from 'lucide-react';
import { ttsService } from '../../services/ttsService';
import { classifyGermanToken } from '../../services/translationService';

type FontSizeOption = 'sm' | 'md' | 'lg';

const FONT_SIZE_KEY = 'techvocab_font_size';

function getStoredFontSize(): FontSizeOption {
  if (typeof window === 'undefined') return 'sm';
  const stored = localStorage.getItem(FONT_SIZE_KEY);
  if (stored === 'sm' || stored === 'md' || stored === 'lg') return stored;
  return 'sm';
}

const FONT_SIZE_CLASSES: Record<
  FontSizeOption,
  { german: string; english: string; rowPad: string; wordPad: string }
> = {
  sm: {
    german: 'text-[13px] sm:text-sm leading-snug',
    english: 'text-[11px] sm:text-xs leading-snug',
    rowPad: 'px-3 py-2',
    wordPad: 'px-1 py-0.5'
  },
  md: {
    german: 'text-sm sm:text-[15px] leading-relaxed',
    english: 'text-xs sm:text-[13px] leading-snug',
    rowPad: 'px-3.5 py-2.5',
    wordPad: 'px-1.5 py-0.5'
  },
  lg: {
    german: 'text-base sm:text-lg leading-relaxed',
    english: 'text-xs sm:text-sm leading-relaxed',
    rowPad: 'px-4 py-3',
    wordPad: 'px-1.5 py-0.5'
  }
};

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
  const [fontSize, setFontSize] = useState<FontSizeOption>(getStoredFontSize);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(true);
  const [isUserPaused, setIsUserPaused] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const userInteractedRef = useRef<boolean>(false);
  const programmaticScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isProgrammaticScrollRef = useRef<boolean>(false);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollContainerRef.current;
    if (!el) return;

    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current) {
      clearTimeout(programmaticScrollTimerRef.current);
    }

    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto'
    });

    programmaticScrollTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 450);
  }, []);

  const handleChangeFontSize = (size: FontSizeOption) => {
    setFontSize(size);
    try {
      localStorage.setItem(FONT_SIZE_KEY, size);
    } catch {}
  };

  // Only pause auto-scroll when the USER intentionally scrolls up (never during our own auto-scroll!)
  const markUserInteraction = () => {
    userInteractedRef.current = true;
    isProgrammaticScrollRef.current = false;
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;

    // Ignore scroll events triggered by our own programmatic auto-scroll
    if (isProgrammaticScrollRef.current) return;

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;

    if (distanceFromBottom <= 32) {
      setIsUserPaused(false);
      userInteractedRef.current = false;
    } else if (userInteractedRef.current && distanceFromBottom > 80) {
      setIsUserPaused(true);
    }
  };

  // Automatically follow ANY content growth (new sentences, incoming English translations, resizing)
  useEffect(() => {
    const contentEl = contentRef.current;
    if (!contentEl) return;

    const observer = new ResizeObserver(() => {
      if (autoScrollEnabled && !isUserPaused) {
        scrollToBottom(true);
      }
    });

    observer.observe(contentEl);
    return () => observer.disconnect();
  }, [autoScrollEnabled, isUserPaused, scrollToBottom]);

  // Also ensure scroll sticks immediately when new segments arrive
  useEffect(() => {
    if (autoScrollEnabled && !isUserPaused) {
      scrollToBottom(true);
    }
  }, [segments, autoScrollEnabled, isUserPaused, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (programmaticScrollTimerRef.current) {
        clearTimeout(programmaticScrollTimerRef.current);
      }
    };
  }, []);

  const handleJumpToLive = () => {
    userInteractedRef.current = false;
    setIsUserPaused(false);
    setAutoScrollEnabled(true);
    scrollToBottom(true);
  };

  const sizeStyle = FONT_SIZE_CLASSES[fontSize];

  if (segments.length === 0 && !interimText) {
    return (
      <div className="bg-[#F4F6F9] rounded-3xl p-8 sm:p-10 text-center space-y-3">
        <div className="w-11 h-11 rounded-2xl bg-white mx-auto flex items-center justify-center shadow-sm">
          <Sparkles className="w-5 h-5 text-[#2563EB]" />
        </div>
        <p className="font-display font-bold text-[#0B1221] text-base">
          No live transcript yet
        </p>
        <p className="text-xs sm:text-sm text-[#526077] max-w-md mx-auto leading-relaxed">
          Tap <strong className="text-[#0B1221]">Start listening</strong> above to see live German
          &amp; English captions. Technical terms (
          <span className="text-[#1D4ED8] font-semibold">blue</span>) and Bavarian dialect (
          <span className="text-[#B45309] font-semibold">amber</span>) are highlighted automatically—tap
          any word to save a flashcard.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-3">
      {/* Compact Header Bar with Font Size Selector & Auto-Scroll Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-3 text-[11px] font-medium text-[#526077]">
          <span className="uppercase tracking-wider font-semibold">Live captions</span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Tech
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" /> Bavarian
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Font Size Pill Toggle (S / M / L) */}
          <div
            className="inline-flex items-center bg-[#F4F6F9] p-0.5 rounded-full"
            role="group"
            aria-label="Caption font size"
          >
            {(
              [
                { id: 'sm', label: 'S' },
                { id: 'md', label: 'M' },
                { id: 'lg', label: 'L' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeFontSize(opt.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  fontSize === opt.id
                    ? 'bg-white text-[#0B1221] shadow-sm'
                    : 'text-[#526077] hover:text-[#0B1221]'
                }`}
                title={`Font size: ${opt.label}`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Auto-Scroll Toggle Pill */}
          <button
            type="button"
            onClick={() => {
              const next = !autoScrollEnabled || isUserPaused;
              setAutoScrollEnabled(next);
              if (next) {
                handleJumpToLive();
              }
            }}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
              autoScrollEnabled && !isUserPaused
                ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                : 'bg-[#F4F6F9] text-[#526077] hover:bg-[#EBF0F5]'
            }`}
          >
            {autoScrollEnabled && !isUserPaused ? 'Auto-scroll: ON' : 'Auto-scroll: Paused'}
          </button>
        </div>
      </div>

      {/* Borderless Cool-Alabaster Transcript Card */}
      <div className="bg-[#F4F6F9] rounded-3xl p-2.5 sm:p-3 space-y-2">
        <div className="relative">
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            onWheel={markUserInteraction}
            onTouchMove={markUserInteraction}
            onPointerDown={markUserInteraction}
            className="max-h-[50vh] overflow-y-auto pr-0.5"
          >
            <div ref={contentRef} className="space-y-2 pb-1">
              {segments.map((segment) => (
                <div key={segment.chunkId} className="space-y-2">
                  {segment.sentences.map((sentence) => (
                    <div
                      key={sentence.sentenceId}
                      className={`flex items-start gap-2.5 rounded-2xl bg-white shadow-[0_1px_2px_rgba(11,18,33,0.04)] ${sizeStyle.rowPad}`}
                    >
                      <div className="flex flex-col items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => ttsService.speakGerman(sentence.rawText)}
                          title="Listen to sentence in German"
                          className="mt-0.5 w-7 h-7 rounded-full bg-[#EBF0F5] hover:bg-[#2563EB] text-[#0B1221] hover:text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[10px] font-medium tabular-nums text-[#7C8BA1]">
                          {new Date(sentence.timestamp || segment.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>

                      <div className="flex-1 space-y-1 min-w-0">
                        {/* Clickable German Sentence Tokens */}
                        <p
                          className={`text-[#0B1221] flex flex-wrap gap-x-0.5 gap-y-0.5 ${sizeStyle.german}`}
                        >
                          {sentence.words.map((word, idx) => {
                            const tokenType = classifyGermanToken(word);
                            const badgeStyle =
                              tokenType === 'bavarian'
                                ? 'bg-[#FEF3C7] text-[#B45309] font-semibold'
                                : tokenType === 'tech'
                                ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                                : '';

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
                                className={`cursor-pointer rounded-md hover:bg-[#EBF0F5] hover:text-[#2563EB] active:bg-[#2563EB] active:text-white transition select-none ${sizeStyle.wordPad} ${badgeStyle}`}
                              >
                                {word}
                              </span>
                            );
                          })}
                        </p>

                        {/* Compact Teal English Subtitle */}
                        <div className="flex items-start gap-1.5 pl-2.5 py-0.5 border-l-2 border-[#0D9488]">
                          <Languages className="w-3 h-3 text-[#0D9488] mt-0.5 shrink-0" />
                          <p className={`text-[#0F766E] font-medium ${sizeStyle.english}`}>
                            {sentence.translatedText || 'Translating...'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Floating "Jump to live" pill when user scrolls up to read earlier text */}
          {(isUserPaused || !autoScrollEnabled) && segments.length > 0 && (
            <div className="absolute bottom-2 inset-x-0 flex justify-center pointer-events-none">
              <button
                type="button"
                onClick={handleJumpToLive}
                className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-lg transition cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Jump to live</span>
              </button>
            </div>
          )}
        </div>

        {/* Pinned Live Speaking Dock — ALWAYS visible on screen while someone is speaking */}
        {interimText && (
          <div
            className={`rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1 ${sizeStyle.rowPad}`}
          >
            <div className="flex items-start gap-2 text-[#1D4ED8]">
              <Radio className="w-3.5 h-3.5 text-[#2563EB] animate-pulse mt-0.5 shrink-0" />
              <p className={`font-semibold ${sizeStyle.german}`}>{interimText}</p>
            </div>
            {interimTranslation && (
              <div className="flex items-start gap-1.5 pl-5 text-[#0F766E]">
                <Languages className="w-3 h-3 text-[#0D9488] mt-0.5 shrink-0" />
                <p className={`font-medium ${sizeStyle.english}`}>{interimTranslation}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

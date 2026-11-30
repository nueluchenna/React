import React, { useState, useEffect } from 'react';
import { ClozePayload } from '../../types/worker';
import { Volume2, Check, X, Loader2 } from 'lucide-react';
import { ttsService } from '../../services/ttsService';

interface ContextCaptureModalProps {
  isGenerating: boolean;
  pendingCloze: ClozePayload | null;
  onSaveCard: (payload: ClozePayload) => Promise<void>;
  onClose: () => void;
}

export const ContextCaptureModal: React.FC<ContextCaptureModalProps> = ({
  isGenerating,
  pendingCloze,
  onSaveCard,
  onClose
}) => {
  const [frontCloze, setFrontCloze] = useState('');
  const [backAnswer, setBackAnswer] = useState('');
  const [translatedSentence, setTranslatedSentence] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (pendingCloze) {
      setFrontCloze(pendingCloze.frontCloze);
      setBackAnswer(pendingCloze.backAnswer);
      setTranslatedSentence(pendingCloze.translatedSentence);
    }
  }, [pendingCloze]);

  if (!isGenerating && !pendingCloze) return null;

  const handleConfirmSave = async () => {
    if (!pendingCloze) return;
    setIsSaving(true);
    try {
      await onSaveCard({
        ...pendingCloze,
        frontCloze,
        backAnswer,
        translatedSentence
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold text-[#0B1221]">
            {isGenerating ? 'Translating in context...' : 'Save FSRS flashcard'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isGenerating ? (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-[#526077]">
            <Loader2 className="w-7 h-7 text-[#2563EB] animate-spin" />
            <p className="text-sm font-medium">Translating word & building Cloze card...</p>
          </div>
        ) : (
          pendingCloze && (
            <div className="space-y-4">
              {/* Target Word & Audio */}
              <div className="flex items-center justify-between bg-[#F4F6F9] p-4 rounded-2xl">
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                    Selected term
                  </span>
                  <p className="text-lg font-display font-bold text-[#0B1221] mt-0.5">
                    {pendingCloze.targetWord}{' '}
                    <span className="text-[#2563EB] font-semibold">
                      → {pendingCloze.translatedWord}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => ttsService.speakGerman(pendingCloze.targetWord)}
                  className="w-10 h-10 rounded-full bg-white hover:bg-[#2563EB] text-[#0B1221] hover:text-white flex items-center justify-center shadow-sm transition shrink-0 cursor-pointer"
                  title="Pronounce word"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Editable Front (Cloze) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#526077]">
                  Front (German Cloze context)
                </label>
                <input
                  type="text"
                  value={frontCloze}
                  onChange={(e) => setFrontCloze(e.target.value)}
                  className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] focus:outline-none transition"
                />
              </div>

              {/* Editable Back */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#526077]">
                  Back (Word & translation)
                </label>
                <input
                  type="text"
                  value={backAnswer}
                  onChange={(e) => setBackAnswer(e.target.value)}
                  className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0D9488] font-semibold focus:outline-none transition"
                />
              </div>

              {/* Full Translated Sentence Reference */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#526077]">
                  Full English sentence
                </label>
                <input
                  type="text"
                  value={translatedSentence}
                  onChange={(e) => setTranslatedSentence(e.target.value)}
                  className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-xs text-[#526077] focus:outline-none transition"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-sm font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSave}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-5 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Save to deck</span>
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};

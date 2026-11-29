import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Trash2, PlusCircle, Radio, SlidersHorizontal, Check, Sparkles } from 'lucide-react';
import { ContinuousAudioRecorder } from '../../services/audioRecorder';
import {
  getStoredCourseTopic,
  setStoredCourseTopic,
  getStoredGroqKey,
  setStoredGroqKey
} from '../../services/translationService';

interface LiveRecorderBarProps {
  isModelsReady: boolean;
  onAudioChunk: (pcmData: Float32Array) => void;
  onLiveSpeechResult: (text: string, isFinal: boolean) => void;
  onManualSentenceSubmit: (text: string) => void;
  onClearTranscript: () => void;
  hasTranscript: boolean;
}

export const LiveRecorderBar: React.FC<LiveRecorderBarProps> = ({
  onAudioChunk,
  onLiveSpeechResult,
  onManualSentenceSubmit,
  onClearTranscript,
  hasTranscript
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [manualInput, setManualInput] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [courseTopic, setCourseTopic] = useState(getStoredCourseTopic());
  const [groqKey, setGroqKey] = useState(getStoredGroqKey());
  const [savedNotice, setSavedNotice] = useState(false);

  const recorderRef = useRef<ContinuousAudioRecorder | null>(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
    };
  }, []);

  const toggleRecording = async () => {
    setMicError(null);
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      setAudioLevel(0);
      onLiveSpeechResult('', false);
    } else {
      try {
        const recorder = new ContinuousAudioRecorder(
          (chunk) => onAudioChunk(chunk),
          (level) => setAudioLevel(level),
          (text, isFinal) => onLiveSpeechResult(text, isFinal)
        );
        recorderRef.current = recorder;
        await recorder.start();
        setIsRecording(true);
      } catch (err: any) {
        setMicError(err?.message || 'Microphone access denied. Check browser permissions.');
        setIsRecording(false);
      }
    }
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    onManualSentenceSubmit(manualInput.trim());
    setManualInput('');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredCourseTopic(courseTopic);
    setStoredGroqKey(groqKey);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleInsertSample = () => {
    onManualSentenceSubmit(
      'Servus, die Regelungstechnik und die Übertragungsfunktion san heuer fei gar ned so schwer, wenn der Wirkungsgrad passt.'
    );
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={toggleRecording}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm transition shadow ${
              isRecording
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                Stop Listening
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                Start Live Transcribe
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs px-3 py-2.5 rounded-lg border transition ${
              groqKey
                ? 'bg-emerald-950/50 border-emerald-800 text-emerald-300'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {groqKey ? 'Bavarian Turbo: ON' : 'Bavarian / Tech Settings'}
          </button>

          <button
            type="button"
            onClick={handleInsertSample}
            className="flex items-center gap-1 text-xs px-2.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-amber-300 border border-amber-500/20 transition"
            title="Insert sample Bavarian + Engineering sentence"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Test Bavarian Sample
          </button>

          {/* Real-time voice energy meter */}
          {isRecording && (
            <div className="flex items-center gap-2">
              <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, Math.round(audioLevel * 100))}%` }}
                />
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-mono">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                {groqKey ? 'TURBO DE' : 'LIVE DE'}
              </span>
            </div>
          )}
        </div>

        {hasTranscript && (
          <button
            onClick={onClearTranscript}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400 px-2.5 py-1.5 rounded-lg border border-slate-800 hover:border-rose-900 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Transcript
          </button>
        )}
      </div>

      {/* Expandable Bavarian + Technical Course Settings */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">
              Bavarian Accent & Technical Lecture Conditioning
            </span>
            <span className="text-[11px] text-slate-400">Saved locally on this device</span>
          </div>

          <div className="space-y-1">
            <label className="block text-slate-400">
              Course Subject & Technical Terms (primes speech decoder):
            </label>
            <input
              type="text"
              value={courseTopic}
              onChange={(e) => setCourseTopic(e.target.value)}
              placeholder="e.g., Regelungstechnik, Maschinenbau, Halbleiter, Thermodynamik"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-400">
              Optional Free Groq API Key (enables <code className="text-blue-300">whisper-large-v3-turbo</code> +{' '}
              <code className="text-blue-300">Llama-3.3-70B</code> for heavy Bavarian accents):
            </label>
            <input
              type="password"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_... (Leave blank to use built-in free mode)"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 font-mono focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg font-medium transition"
            >
              <Check className="w-3.5 h-3.5" />
              {savedNotice ? 'Saved!' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Manual sentence entry for PDF reading or testing without mic */}
      <form onSubmit={handleManualAdd} className="flex gap-2">
        <input
          type="text"
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          placeholder="Or paste/type a German or Bavarian sentence here (e.g., Die Regelungstechnik ist fei stabil.)..."
          className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
        />
        <button
          type="submit"
          disabled={!manualInput.trim()}
          className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 px-3 py-2 rounded-lg text-sm font-medium transition"
        >
          <PlusCircle className="w-4 h-4" />
          Add
        </button>
      </form>

      {micError && <p className="text-xs text-rose-400">{micError}</p>}
    </div>
  );
};

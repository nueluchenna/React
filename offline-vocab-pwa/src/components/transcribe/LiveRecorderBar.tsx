import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Trash2,
  Plus,
  Radio,
  SlidersHorizontal,
  Check,
  Sparkles,
  Users,
  Copy,
  ExternalLink
} from 'lucide-react';
import { ContinuousAudioRecorder } from '../../services/audioRecorder';
import {
  getStoredSonioxKey,
  setStoredSonioxKey,
  getStoredSonioxModel,
  setStoredSonioxModel,
  getStoredCourseTopic,
  setStoredCourseTopic,
  getStoredGroqKey,
  setStoredGroqKey
} from '../../services/translationService';

interface LiveRecorderBarProps {
  isModelsReady: boolean;
  onAudioChunk: (pcmData: Float32Array) => void;
  onLiveSpeechResult: (text: string, isFinal: boolean, translatedText?: string) => void;
  onManualSentenceSubmit: (text: string) => void;
  onClearTranscript: () => void;
  hasTranscript: boolean;
  roomMode: 'none' | 'host' | 'student';
  roomCode: string;
  isRoomConnected: boolean;
  onStartHostingRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
}

export const LiveRecorderBar: React.FC<LiveRecorderBarProps> = ({
  onAudioChunk,
  onLiveSpeechResult,
  onManualSentenceSubmit,
  onClearTranscript,
  hasTranscript,
  roomMode,
  roomCode,
  isRoomConnected,
  onStartHostingRoom,
  onJoinRoom,
  onLeaveRoom
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [manualInput, setManualInput] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(!getStoredSonioxKey());
  const [showRoomPanel, setShowRoomPanel] = useState(roomMode !== 'none');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [sonioxKey, setSonioxKey] = useState(getStoredSonioxKey());
  const [sonioxModel, setSonioxModel] = useState(getStoredSonioxModel());
  const [courseTopic, setCourseTopic] = useState(getStoredCourseTopic());
  const [groqKey, setGroqKey] = useState(getStoredGroqKey());
  const [savedNotice, setSavedNotice] = useState(false);

  const recorderRef = useRef<ContinuousAudioRecorder | null>(null);

  useEffect(() => {
    if (roomMode !== 'none') {
      setShowRoomPanel(true);
    }
  }, [roomMode]);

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
      setStoredSonioxKey(sonioxKey);
      setStoredSonioxModel(sonioxModel);
      setStoredCourseTopic(courseTopic);
      setStoredGroqKey(groqKey);

      try {
        const recorder = new ContinuousAudioRecorder(
          (chunk) => onAudioChunk(chunk),
          (level) => setAudioLevel(level),
          (text, isFinal, translatedText) =>
            onLiveSpeechResult(text, isFinal, translatedText),
          (errMsg) => setMicError(errMsg)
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
    setStoredSonioxKey(sonioxKey);
    setStoredSonioxModel(sonioxModel);
    setStoredCourseTopic(courseTopic);
    setStoredGroqKey(groqKey);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCopyRoomLink = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleInsertSample = () => {
    onManualSentenceSubmit(
      'Servus, die Regelungstechnik und die Übertragungsfunktion san heuer fei gar ned so schwer, wenn der Wirkungsgrad passt.'
    );
  };

  const activeEngineLabel = sonioxKey
    ? `Soniox Real-Time (${sonioxModel})`
    : groqKey
    ? 'Groq Whisper Large v3'
    : 'Built-in German Speech';

  return (
    <section className="space-y-6">
      {/* Manni Editorial Hero */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-medium text-[#526077]">
          <span>{activeEngineLabel}</span>
          {roomMode !== 'none' && (
            <>
              <span className="text-[#CBD5E1]">•</span>
              <span className="text-[#2563EB] font-semibold">
                {roomMode === 'host' ? `Hosting Room ${roomCode}` : `Room ${roomCode}`}
              </span>
            </>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221] tracking-tight">
            {isRecording ? 'Listening live' : 'Listen & capture'}
          </h1>

          {isRecording && (
            <div className="inline-flex items-center gap-2.5 bg-[#F4F6F9] px-3.5 py-1.5 rounded-full">
              <div className="w-20 h-1.5 bg-[#DCE3EC] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0D9488] rounded-full transition-all duration-75"
                  style={{ width: `${Math.min(100, Math.round(audioLevel * 100))}%` }}
                />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488]">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                LIVE DE
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Manni Pill Action Rail */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {roomMode !== 'student' && (
          <button
            type="button"
            onClick={toggleRecording}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition cursor-pointer ${
              isRecording
                ? 'bg-[#BE123C] hover:bg-[#9F1239] text-white'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop listening</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>Start transcribe</span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowSettings((prev) => !prev)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
            showSettings
              ? 'bg-[#0B1221] text-white'
              : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              sonioxKey ? 'bg-[#0D9488]' : 'bg-amber-500'
            }`}
          />
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{sonioxKey ? 'Soniox active' : 'API settings'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowRoomPanel((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
            showRoomPanel || roomMode !== 'none'
              ? 'bg-[#DBEAFE] text-[#1D4ED8]'
              : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>
            {roomMode === 'host'
              ? `Room ${roomCode}`
              : roomMode === 'student'
              ? `Joined ${roomCode}`
              : 'Class room'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleInsertSample}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#2563EB]" />
          <span>Bavarian sample</span>
        </button>

        {hasTranscript && (
          <button
            type="button"
            onClick={onClearTranscript}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] font-semibold text-sm transition cursor-pointer ml-auto"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Expandable Live Class Room Card */}
      {showRoomPanel && (
        <div className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-[#0B1221] text-base">
                Live Lecture Room
              </h2>
              <p className="text-xs text-[#526077] mt-0.5">
                1 Soniox stream on your tablet broadcasts live German & English subtitles to all
                classmates for $0 extra.
              </p>
            </div>
            {roomMode !== 'none' && (
              <button
                type="button"
                onClick={onLeaveRoom}
                className="text-xs font-semibold text-[#BE123C] hover:underline cursor-pointer"
              >
                Leave room
              </button>
            )}
          </div>

          {roomMode === 'none' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onStartHostingRoom}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Host new room</span>
              </button>
              <span className="text-xs text-[#7C8BA1] font-medium">or join with code</span>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCodeInput.trim()) onJoinRoom(joinCodeInput.trim().toUpperCase());
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="BAV42"
                  maxLength={8}
                  className="bg-white border border-[#E2E8F0] rounded-full px-4 py-2 text-xs text-[#0B1221] font-mono font-bold uppercase w-32 focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  disabled={!joinCodeInput.trim()}
                  className="px-4 py-2 rounded-full bg-[#0B1221] hover:bg-[#1E293B] disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Join
                </button>
              </form>
            </div>
          )}

          {roomMode === 'host' && (
            <div className="bg-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-[#526077]">Classmate room code</span>
                <div className="font-mono font-extrabold text-xl text-[#0B1221] tracking-wider mt-0.5">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyRoomLink}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedLink ? 'Link copied!' : 'Copy classmate link'}</span>
              </button>
            </div>
          )}

          {roomMode === 'student' && (
            <div className="bg-white rounded-2xl p-4 flex items-center gap-2.5 text-xs">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isRoomConnected ? 'bg-[#0D9488] animate-pulse' : 'bg-amber-500'
                }`}
              />
              <span className="text-[#0B1221] font-medium">
                Watching Room <strong className="font-mono">{roomCode}</strong> —{' '}
                {isRoomConnected
                  ? 'Connected. Live German & English sentences will appear below.'
                  : 'Connecting to room...'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Expandable Soniox & Bavarian Settings Card */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-[#0B1221] text-base">
                Soniox Real-Time & Bavarian Setup
              </h2>
              <p className="text-xs text-[#526077] mt-0.5">
                Keys stay strictly in your device's local storage.
              </p>
            </div>
            <a
              href="https://console.soniox.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-semibold"
            >
              <span>console.soniox.com</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block font-semibold text-[#526077]">Soniox API key</label>
              <input
                type="password"
                value={sonioxKey}
                onChange={(e) => setSonioxKey(e.target.value)}
                placeholder="Paste your Soniox API key..."
                className="w-full bg-white border border-[#E2E8F0] rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-[#526077]">Real-time model</label>
              <select
                value={sonioxModel}
                onChange={(e) => setSonioxModel(e.target.value)}
                className="w-full bg-white border border-[#E2E8F0] rounded-2xl px-3.5 py-2.5 text-sm text-[#0B1221] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="stt-rt-preview">stt-rt-preview</option>
                <option value="stt-rt-v6">stt-rt-v6 (Latest)</option>
                <option value="stt-rt-v4">stt-rt-v4</option>
                <option value="stt-rt-v3">stt-rt-v3</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-[#526077]">
              Course subject & Bavarian/technical terms
            </label>
            <input
              type="text"
              value={courseTopic}
              onChange={(e) => setCourseTopic(e.target.value)}
              placeholder="Regelungstechnik, Übertragungsfunktion, Wirkungsgrad, Halbleiter"
              className="w-full bg-white border border-[#E2E8F0] rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-[#526077]">
              Optional Groq API key (for Llama-3.3-70B flashcard context)
            </label>
            <input
              type="password"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_... (optional)"
              className="w-full bg-white border border-[#E2E8F0] rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] font-mono focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savedNotice ? 'Saved!' : 'Save settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Clean Cool-Alabaster Manual Input Pill Bar */}
      <form
        onSubmit={handleManualAdd}
        className="flex items-center gap-2 bg-[#F4F6F9] rounded-full p-1.5 pl-5"
      >
        <input
          type="text"
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          placeholder="Type or paste a German or Bavarian sentence..."
          className="flex-1 bg-transparent text-sm text-[#0B1221] placeholder-[#7C8BA1] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!manualInput.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B1221] hover:bg-[#1E293B] disabled:opacity-30 text-white text-xs font-semibold transition cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </form>

      {micError && (
        <div className="bg-[#FEE2E2] text-[#BE123C] px-4 py-3 rounded-2xl text-xs font-medium">
          {micError}
        </div>
      )}
    </section>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Trash2,
  PlusCircle,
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
      // Save any typed keys before starting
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

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {roomMode !== 'student' && (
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
          )}

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs px-3 py-2.5 rounded-lg border transition ${
              sonioxKey
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300 font-medium'
                : 'bg-amber-950/40 border-amber-700/60 text-amber-200 hover:border-amber-600'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {sonioxKey ? `Soniox Live (${sonioxModel}): ON` : 'Configure Soniox API Key'}
          </button>

          <button
            type="button"
            onClick={() => setShowRoomPanel((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs px-3 py-2.5 rounded-lg border transition ${
              roomMode !== 'none'
                ? 'bg-indigo-950/60 border-indigo-700 text-indigo-200'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {roomMode === 'host'
              ? `Hosting: ${roomCode}`
              : roomMode === 'student'
              ? `Joined: ${roomCode}`
              : 'Class Room (Share Live)'}
          </button>

          <button
            type="button"
            onClick={handleInsertSample}
            className="flex items-center gap-1 text-xs px-2.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-amber-300 border border-amber-500/20 transition"
            title="Insert sample Bavarian + Engineering sentence"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Bavarian Sample
          </button>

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
                {sonioxKey ? 'SONIOX RT' : groqKey ? 'WHISPER' : 'LIVE DE'}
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
            Clear
          </button>
        )}
      </div>

      {/* Live Classmate Room Panel: 1 Host Stream -> Unlimited Students for $0 */}
      {showRoomPanel && (
        <div className="bg-indigo-950/25 border border-indigo-800/60 rounded-xl p-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-400" />
              <span className="font-semibold text-white">
                Share Live Transcript & Translations with Classmates (1 Stream → All Students)
              </span>
            </div>
            {roomMode !== 'none' && (
              <button
                type="button"
                onClick={onLeaveRoom}
                className="text-rose-400 hover:text-rose-300 underline"
              >
                Leave Room
              </button>
            )}
          </div>

          {roomMode === 'none' && (
            <div className="space-y-2 pt-1">
              <p className="text-slate-400">
                <strong>How it works:</strong> You click <strong>Host New Lecture Room</strong> and
                share the link with your classmates. Only your tablet runs Soniox; every German
                sentence + English translation appears live on their phones/tablets for $0 extra.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onStartHostingRoom}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-3 py-1.5 rounded-lg transition"
                >
                  Host New Lecture Room
                </button>
                <span className="text-slate-500">or</span>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (joinCodeInput.trim()) onJoinRoom(joinCodeInput.trim().toUpperCase());
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Enter Room Code (e.g. BAV42)"
                    maxLength={8}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white font-mono uppercase w-44 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!joinCodeInput.trim()}
                    className="bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 px-3 py-1.5 rounded-lg font-medium transition"
                  >
                    Join Room
                  </button>
                </form>
              </div>
            </div>
          )}

          {roomMode === 'host' && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-indigo-800/50 rounded-lg p-2.5">
              <div>
                <span className="text-slate-400">Room Code for classmates: </span>
                <span className="font-mono font-bold text-sm text-indigo-300 ml-1">
                  {roomCode}
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Send the link below to your WhatsApp/Telegram class group. They don't need an API
                  key!
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyRoomLink}
                className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg font-medium transition"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedLink ? 'Link Copied!' : 'Copy Classmate Link'}
              </button>
            </div>
          )}

          {roomMode === 'student' && (
            <div className="flex items-center justify-between bg-slate-950/80 border border-emerald-800/50 rounded-lg p-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isRoomConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span className="text-slate-200">
                  Watching Live Lecture Room{' '}
                  <strong className="font-mono text-indigo-300">{roomCode}</strong>{' '}
                  {isRoomConnected
                    ? '(Connected — Live German sentences & English translations appear below)'
                    : '(Connecting...)'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Soniox Real-Time WebSocket + Bavarian Context Settings */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            <span className="font-semibold text-emerald-300">
              Soniox Real-Time Bavarian & Technical German WebSocket Setup
            </span>
            <a
              href="https://console.soniox.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline"
            >
              Get Soniox API Key at console.soniox.com
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2 space-y-1">
              <label className="block text-slate-300 font-medium">
                1. Soniox API Key (streams live German + instant English translation):
              </label>
              <input
                type="password"
                value={sonioxKey}
                onChange={(e) => setSonioxKey(e.target.value)}
                placeholder="Paste your Soniox API key here..."
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-slate-300 font-medium">Soniox Real-Time Model:</label>
              <select
                value={sonioxModel}
                onChange={(e) => setSonioxModel(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="stt-rt-preview">stt-rt-preview (Recommended)</option>
                <option value="stt-rt-v6">stt-rt-v6 (Latest v6)</option>
                <option value="stt-rt-v4">stt-rt-v4</option>
                <option value="stt-rt-v3">stt-rt-v3</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-slate-400">
              2. Lecture Subject & Bavarian/Technical Context Terms (sent to Soniox{' '}
              <code>context.terms</code>):
            </label>
            <input
              type="text"
              value={courseTopic}
              onChange={(e) => setCourseTopic(e.target.value)}
              placeholder="e.g., Regelungstechnik, Übertragungsfunktion, Wirkungsgrad, Halbleiter"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-400">
              3. Optional Groq API Key (used by <code>Llama-3.3-70B</code> when you tap a word to
              build FSRS Cloze cards):
            </label>
            <input
              type="password"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_... (Optional)"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 font-mono focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-500">
              Keys are stored only in your browser's localStorage (never exposed to GitHub or
              students).
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-lg font-semibold transition"
            >
              <Check className="w-3.5 h-3.5" />
              {savedNotice ? 'Saved!' : 'Save Soniox Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Manual sentence entry */}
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

      {micError && (
        <div className="bg-rose-950/60 border border-rose-800 text-rose-200 px-3 py-2 rounded-lg text-xs">
          {micError}
        </div>
      )}
    </div>
  );
};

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
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { ContinuousAudioRecorder } from '../../services/audioRecorder';
import {
  getStoredCourseTopic,
  setStoredCourseTopic,
  getStoredGroqKey,
  setStoredGroqKey,
  verifyGroqApiKey
} from '../../services/translationService';

interface LiveRecorderBarProps {
  isModelsReady: boolean;
  onAudioChunk: (pcmData: Float32Array) => void;
  onLiveSpeechResult: (text: string, isFinal: boolean) => void;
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
  const [showSettings, setShowSettings] = useState(false);
  const [showRoomPanel, setShowRoomPanel] = useState(roomMode !== 'none');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [courseTopic, setCourseTopic] = useState(getStoredCourseTopic());
  const [groqKey, setGroqKey] = useState(getStoredGroqKey());
  const [savedNotice, setSavedNotice] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<{
    loading: boolean;
    valid?: boolean;
    message?: string;
  }>({ loading: false });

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

  const handleVerifyKey = async () => {
    setVerifyStatus({ loading: true });
    const res = await verifyGroqApiKey(groqKey);
    if (res.valid) {
      setStoredGroqKey(groqKey);
      setStoredCourseTopic(courseTopic);
    }
    setVerifyStatus({ loading: false, valid: res.valid, message: res.message });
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
              groqKey
                ? 'bg-emerald-950/50 border-emerald-800 text-emerald-300'
                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {groqKey ? 'Whisper Large v3: ON' : 'Whisper Large ($0 API)'}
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
                {groqKey ? 'WHISPER-LARGE' : 'LIVE DE'}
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
                Live Lecture Room (1 Mic Stream → All Classmates Free)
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
            <div className="flex flex-wrap items-center gap-2 pt-1">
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
          )}

          {roomMode === 'host' && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-indigo-800/50 rounded-lg p-2.5">
              <div>
                <span className="text-slate-400">Share Room Code with classmates: </span>
                <span className="font-mono font-bold text-sm text-indigo-300 ml-1">
                  {roomCode}
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Only your tablet uses the mic/API. Every sentence + English translation broadcasts
                  live to your classmates for $0.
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
                  Watching Live Lecture Room <strong className="font-mono text-indigo-300">{roomCode}</strong>{' '}
                  {isRoomConnected ? '(Connected — Live sentences & translations will appear below)' : '(Connecting...)'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Expandable Whisper Large v3 ($0 Free Groq API) + Bavarian/Tech Settings */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-200">
              Free Whisper-Large-v3-Turbo + Bavarian Lecture Setup ($0.00)
            </span>
            <a
              href="https://console.groq.com/keys"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline"
            >
              Get Free API Key at console.groq.com/keys
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="space-y-1">
            <label className="block text-slate-400">
              1. Free Groq API Key (<code className="text-emerald-300">whisper-large-v3-turbo</code> +{' '}
              <code className="text-emerald-300">Llama-3.3-70B</code> — stored only on your device):
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={groqKey}
                onChange={(e) => setGroqKey(e.target.value)}
                placeholder="Paste free key starting with gsk_..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 font-mono focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleVerifyKey}
                disabled={verifyStatus.loading || !groqKey.trim()}
                className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 px-3 py-1.5 rounded-lg font-medium transition"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                {verifyStatus.loading ? 'Testing...' : 'Verify Key'}
              </button>
            </div>
            {verifyStatus.message && (
              <p className={verifyStatus.valid ? 'text-emerald-400' : 'text-rose-400'}>
                {verifyStatus.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="block text-slate-400">
              2. Lecture Subject & Bavarian/Technical Prompt Keywords:
            </label>
            <input
              type="text"
              value={courseTopic}
              onChange={(e) => setCourseTopic(e.target.value)}
              placeholder="e.g., Regelungstechnik, Maschinenbau, Halbleiter, Thermodynamik"
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 focus:outline-none focus:border-blue-500"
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

      {micError && <p className="text-xs text-rose-400">{micError}</p>}
    </div>
  );
};

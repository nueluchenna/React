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
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Clock,
  Sun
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
  setStoredGroqKey,
  sendCloudHeartbeat
} from '../../services/translationService';
import { trackKpiEvent } from '../../services/kpiService';

const MAX_SESSION_SECONDS = 3600; // 1-hour hard limit per recording session

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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
  onRecordingChange?: (recording: boolean) => void;
  onSessionStopped?: (durationSeconds: number) => void;
  onSaveNotesNow?: () => void;
  isWakeLockActive?: boolean;
  isSignedIn?: boolean;
  isAuthConfigured?: boolean;
  onOpenAuth?: () => void;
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
  onLeaveRoom,
  onRecordingChange,
  onSessionStopped,
  onSaveNotesNow,
  isWakeLockActive,
  isSignedIn,
  isAuthConfigured,
  onOpenAuth
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [limitReachedNotice, setLimitReachedNotice] = useState(false);
  const [sessionMode, setSessionMode] = useState<'cloud' | 'custom' | 'local' | null>(null);
  const [remainingCloudSeconds, setRemainingCloudSeconds] = useState<number | null>(null);
  const [quotaNotice, setQuotaNotice] = useState<string | null>(null);
  const [pausedReason, setPausedReason] = useState<'silence' | 'hidden' | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [manualInput, setManualInput] = useState('');
  const [micError, setMicError] = useState<string | null>(null);

  // Clean by default: technical options and room panel are tucked away until clicked
  const [showOptions, setShowOptions] = useState(false);
  const [showAdvancedApi, setShowAdvancedApi] = useState(false);
  const [showRoomPanel, setShowRoomPanel] = useState(roomMode !== 'none');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [sonioxKey, setSonioxKey] = useState(getStoredSonioxKey());
  const [sonioxModel, setSonioxModel] = useState(getStoredSonioxModel());
  const [courseTopic, setCourseTopic] = useState(getStoredCourseTopic());
  const [groqKey, setGroqKey] = useState(getStoredGroqKey());
  const [savedNotice, setSavedNotice] = useState(false);

  const recorderRef = useRef<ContinuousAudioRecorder | null>(null);
  const sessionStartMsRef = useRef<number | null>(null);
  const lastFlushedMsRef = useRef<number | null>(null);
  const sessionModeRef = useRef<'cloud' | 'local' | 'custom' | null>(null);
  sessionModeRef.current = sessionMode;

  const getExactElapsedSeconds = () => {
    if (!sessionStartMsRef.current) return elapsedSeconds;
    return Math.max(1, Math.round((Date.now() - sessionStartMsRef.current) / 1000));
  };

  const flushCloudUsage = (isFinal: boolean) => {
    if (sessionModeRef.current !== 'cloud' || !lastFlushedMsRef.current) return;
    const now = Date.now();
    const deltaSeconds = Math.round((now - lastFlushedMsRef.current) / 1000);
    if (deltaSeconds < 1) return;
    lastFlushedMsRef.current = now;
    void sendCloudHeartbeat(Math.min(deltaSeconds, 90), isFinal).then((res) => {
      if (typeof res.remainingSeconds === 'number') {
        setRemainingCloudSeconds(res.remainingSeconds);
      }
    });
  };

  useEffect(() => {
    if (roomMode !== 'none') {
      setShowRoomPanel(true);
    }
  }, [roomMode]);

  // 1-hour (3600s) automatic session timer & auto-stop protection (wall-clock accurate)
  useEffect(() => {
    if (!isRecording) return;

    const timer = setInterval(() => {
      const exact = getExactElapsedSeconds();
      if (exact >= MAX_SESSION_SECONDS) {
        flushCloudUsage(true);
        recorderRef.current?.stop();
        setIsRecording(false);
        setSessionMode(null);
        setAudioLevel(0);
        onSessionStopped?.(MAX_SESSION_SECONDS);
        onLiveSpeechResult('', false);
        setLimitReachedNotice(true);
        setElapsedSeconds(MAX_SESSION_SECONDS);
        return;
      }
      setElapsedSeconds(exact);
    }, 1000);

    return () => clearInterval(timer);
  }, [isRecording, onLiveSpeechResult]);

  // Exact wall-clock heartbeat every 30s + final flush on tab close (pagehide)
  useEffect(() => {
    if (!isRecording || sessionMode !== 'cloud') return;

    if (!lastFlushedMsRef.current) {
      lastFlushedMsRef.current = Date.now();
    }

    const handlePageHide = () => {
      flushCloudUsage(true);
    };
    window.addEventListener('pagehide', handlePageHide);

    const heartbeatInterval = setInterval(async () => {
      if (!lastFlushedMsRef.current) return;
      const now = Date.now();
      const deltaSeconds = Math.round((now - lastFlushedMsRef.current) / 1000);
      if (deltaSeconds < 5) return;
      lastFlushedMsRef.current = now;

      const res = await sendCloudHeartbeat(Math.min(deltaSeconds, 90), false);
      if (typeof res.remainingSeconds === 'number') {
        setRemainingCloudSeconds(res.remainingSeconds);
      }

      if (!res.allowed) {
        // Daily cloud limit reached mid-lecture -> seamlessly switch to Local Mode
        recorderRef.current?.stop();
        setQuotaNotice(
          res.message ||
            'Daily free cloud pool is full — switched to local mode so you can keep translating.'
        );
        setSessionMode('local');
        setRemainingCloudSeconds(0);

        try {
          const localRecorder = new ContinuousAudioRecorder(
            (chunk) => onAudioChunk(chunk),
            (level) => setAudioLevel(level),
            (text, isFinal, translatedText) =>
              onLiveSpeechResult(text, isFinal, translatedText),
            (errMsg) => setMicError(errMsg)
          );
          recorderRef.current = localRecorder;
          await localRecorder.start(true);
        } catch {
          setIsRecording(false);
        }
      }
    }, 30_000);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      clearInterval(heartbeatInterval);
    };
  }, [isRecording, sessionMode, onAudioChunk, onLiveSpeechResult]);

  useEffect(() => {
    onRecordingChange?.(isRecording);
  }, [isRecording, onRecordingChange]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
    };
  }, []);

  const toggleRecording = async () => {
    setMicError(null);
    setLimitReachedNotice(false);
    setPausedReason(null);

    if (isRecording) {
      const exactDuration = getExactElapsedSeconds();
      flushCloudUsage(true);
      recorderRef.current?.stop();
      setIsRecording(false);
      setSessionMode(null);
      setAudioLevel(0);
      sessionStartMsRef.current = null;
      lastFlushedMsRef.current = null;
      // Save BEFORE clearing interimSpeech so any in-progress spoken words are captured too!
      onSessionStopped?.(exactDuration);
      onLiveSpeechResult('', false);
    } else {
      setIsStarting(true);
      setElapsedSeconds(0);
      setQuotaNotice(null);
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
          (errMsg) => setMicError(errMsg),
          (reason) => {
            const exactDuration = getExactElapsedSeconds();
            flushCloudUsage(true);
            setIsRecording(false);
            setSessionMode(null);
            setAudioLevel(0);
            sessionStartMsRef.current = null;
            lastFlushedMsRef.current = null;
            onSessionStopped?.(exactDuration);
            onLiveSpeechResult('', false);
            setPausedReason(reason);
            trackKpiEvent('silence_pause');
          }
        );
        recorderRef.current = recorder;
        const startInfo = await recorder.start();
        const now = Date.now();
        sessionStartMsRef.current = now;
        lastFlushedMsRef.current = startInfo.mode === 'cloud' ? now : null;
        setSessionMode(startInfo.mode);
        if (startInfo.mode === 'local') {
          trackKpiEvent('local_session');
        }
        if (typeof startInfo.remainingSeconds === 'number') {
          setRemainingCloudSeconds(startInfo.remainingSeconds);
        }
        if (startInfo.limitMessage) {
          setQuotaNotice(startInfo.limitMessage);
        }
        setIsRecording(true);
      } catch (err: any) {
        setMicError(err?.message || 'Microphone access denied. Check browser permissions.');
        setIsRecording(false);
      } finally {
        setIsStarting(false);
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
    setShowOptions(false);
  };

  return (
    <section className="space-y-6">
      {/* Clean Manni Editorial Hero */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-sm font-medium text-[#526077]">
          <span>German &amp; Bavarian live captions</span>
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
            {isRecording ? 'Listening live' : 'Listen & learn'}
          </h1>

          {isRecording && (
            <div className="inline-flex items-center gap-2.5 bg-[#F4F6F9] px-3.5 py-1.5 rounded-full flex-wrap">
              <div className="w-14 h-1.5 bg-[#DCE3EC] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0D9488] rounded-full transition-all duration-75"
                  style={{ width: `${Math.min(100, Math.round(audioLevel * 100))}%` }}
                />
              </div>

              <span className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums text-[#0B1221]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    sessionMode === 'local' ? 'bg-[#526077]' : 'bg-[#0D9488]'
                  }`}
                />
                {sessionMode === 'cloud' && remainingCloudSeconds !== null
                  ? `Cloud Live · ${Math.max(1, Math.ceil(remainingCloudSeconds / 60))}m left`
                  : sessionMode === 'local'
                  ? 'Local Mode'
                  : sessionMode === 'custom'
                  ? 'Custom API'
                  : 'Live'}
              </span>

              <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-[#526077]">
                <Clock className="w-3.5 h-3.5" />
                {formatTimer(elapsedSeconds)}
              </span>

              {isWakeLockActive && (
                <span
                  title="Screen will stay awake while listening"
                  className="inline-flex items-center text-[#0D9488]"
                >
                  <Sun className="w-3.5 h-3.5" />
                </span>
              )}
              <Radio className="w-3.5 h-3.5 text-[#0D9488] animate-pulse" />
            </div>
          )}
        </div>
      </div>

      {/* Simplified Pill Action Rail */}
      <div className="flex items-center gap-2.5 flex-wrap">
        {roomMode !== 'student' && (
          <button
            type="button"
            onClick={toggleRecording}
            disabled={isStarting}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition cursor-pointer disabled:opacity-60 ${
              isRecording
                ? 'bg-[#BE123C] hover:bg-[#9F1239] text-white'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>{isStarting ? 'Starting...' : 'Start listening'}</span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setShowRoomPanel((prev) => !prev);
            setShowOptions(false);
          }}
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
              : 'Share with class'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShowOptions((prev) => !prev);
            setShowRoomPanel(false);
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
            showOptions
              ? 'bg-[#0B1221] text-white'
              : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Options</span>
        </button>

        {hasTranscript && (
          <div className="flex items-center gap-2 ml-auto">
            {!isRecording && onSaveNotesNow && (
              <button
                type="button"
                onClick={onSaveNotesNow}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F0FDFA] hover:bg-[#CCFBF1] text-[#0F766E] font-semibold text-sm transition cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Save notes</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClearTranscript}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] font-semibold text-sm transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      {/* Auto-Pause due to silence / hidden tab pill */}
      {pausedReason && !isRecording && (
        <div className="bg-[#F4F6F9] px-4 py-3 rounded-2xl text-xs sm:text-sm font-medium text-[#0B1221] flex flex-wrap items-center justify-between gap-3">
          <span>
            {pausedReason === 'hidden'
              ? 'Paused while tab was hidden to save cloud minutes.'
              : 'Paused after 60s of silence to save cloud minutes.'}
          </span>
          <button
            type="button"
            onClick={toggleRecording}
            className="px-4 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
          >
            Tap to resume
          </button>
        </div>
      )}

      {/* Calm Quota / Local Mode Fallback Banner */}
      {quotaNotice && (
        <div className="bg-[#F0FDFA] text-[#0F766E] px-4 py-3 rounded-2xl text-xs sm:text-sm font-medium flex flex-wrap items-center justify-between gap-3">
          <span>{quotaNotice}</span>
          {!isSignedIn && isAuthConfigured && onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer shrink-0"
            >
              Sign in (free)
            </button>
          )}
        </div>
      )}

      {/* Gentle 15-minute low-quota heads-up */}
      {isRecording &&
        sessionMode === 'cloud' &&
        remainingCloudSeconds !== null &&
        remainingCloudSeconds > 0 &&
        remainingCloudSeconds <= 900 && (
          <div className="bg-[#FEF3C7] text-[#B45309] px-4 py-2.5 rounded-2xl text-xs font-medium tabular-nums flex flex-wrap items-center justify-between gap-2.5">
            <span>
              {Math.max(1, Math.ceil(remainingCloudSeconds / 60))} mins of{' '}
              {isSignedIn ? 'cloud' : 'guest cloud'} time left today.
              {!isSignedIn && isAuthConfigured
                ? ' Sign in (free) to unlock 3 hrs/day + priority access.'
                : ' Local mode will take over automatically afterward.'}
            </span>
            {!isSignedIn && isAuthConfigured && onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3.5 py-1 rounded-full bg-[#0B1221] hover:bg-[#1E293B] text-white text-xs font-semibold transition cursor-pointer shrink-0"
              >
                Sign in (free)
              </button>
            )}
          </div>
        )}

      {/* 1-Hour Auto-Stop Notice */}
      {limitReachedNotice && (
        <div className="bg-[#FEF3C7] text-[#B45309] px-4 py-3 rounded-2xl text-xs sm:text-sm font-medium flex items-center justify-between gap-3">
          <span>
            1-hour session limit reached. Tap <strong>Start listening</strong> whenever you're ready
            to begin another hour.
          </span>
        </div>
      )}

      {/* Expandable Live Class Room Card */}
      {showRoomPanel && (
        <div className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-[#0B1221] text-base">
                Share with classmates
              </h2>
              <p className="text-xs text-[#526077] mt-0.5">
                Start a room so classmates can read the live German &amp; English captions on their
                own devices.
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
                <span>Start class room</span>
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
                <span className="text-xs font-medium text-[#526077]">Class room code</span>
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
                <span>{copiedLink ? 'Link copied!' : 'Copy invite link'}</span>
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
                  ? 'Connected. Live captions will appear below.'
                  : 'Connecting to room...'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Expandable Options Card (Simple by default; technical API keys tucked inside Advanced) */}
      {showOptions && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-[#F4F6F9] rounded-3xl p-5 sm:p-6 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-[#0B1221] text-base">
                Lecture options
              </h2>
              <p className="text-xs text-[#526077] mt-0.5">
                Sessions automatically pause after 60 minutes. Tap Start listening to continue.
              </p>
            </div>

            <button
              type="button"
              onClick={handleInsertSample}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#EBF0F5] text-[#0B1221] font-semibold text-xs transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Try Bavarian sample</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-[#526077]">
              Lecture subject &amp; key terms (improves accuracy)
            </label>
            <input
              type="text"
              value={courseTopic}
              onChange={(e) => setCourseTopic(e.target.value)}
              placeholder="e.g., Regelungstechnik, Maschinenbau, Halbleiter"
              className="w-full bg-white border border-[#E2E8F0] rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {/* Technical / Developer Settings hidden behind a second click */}
          <div className="pt-1 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setShowAdvancedApi((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526077] hover:text-[#0B1221] py-1 cursor-pointer"
            >
              {showAdvancedApi ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
              <span>Advanced (Bring your own API keys)</span>
            </button>

            {showAdvancedApi && (
              <div className="mt-3 space-y-3 bg-white rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#526077]">
                    Optional: leave blank to use the built-in shared service.
                  </span>
                  <a
                    href="https://console.soniox.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-semibold"
                  >
                    <span>console.soniox.com</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block font-semibold text-[#526077]">
                      Custom Soniox API key
                    </label>
                    <input
                      type="password"
                      value={sonioxKey}
                      onChange={(e) => setSonioxKey(e.target.value)}
                      placeholder="Leave blank to use default"
                      className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-3.5 py-2 text-xs text-[#0B1221] font-mono focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-[#526077]">Model</label>
                    <select
                      value={sonioxModel}
                      onChange={(e) => setSonioxModel(e.target.value)}
                      className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-3 py-2 text-xs text-[#0B1221] focus:outline-none"
                    >
                      <option value="stt-rt-preview">stt-rt-preview</option>
                      <option value="stt-rt-v6">stt-rt-v6</option>
                      <option value="stt-rt-v4">stt-rt-v4</option>
                      <option value="stt-rt-v3">stt-rt-v3</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-semibold text-[#526077]">
                    Custom Groq API key (optional)
                  </label>
                  <input
                    type="password"
                    value={groqKey}
                    onChange={(e) => setGroqKey(e.target.value)}
                    placeholder="gsk_... (optional)"
                    className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-3.5 py-2 text-xs text-[#0B1221] font-mono focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savedNotice ? 'Saved!' : 'Save options'}</span>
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
          placeholder="Type or paste a German sentence to translate..."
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

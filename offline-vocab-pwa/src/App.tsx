import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Mic, BookOpen, FileText, Sparkles } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAIWorker } from './hooks/useAIWorker';
import { useFSRSDeck } from './hooks/useFSRSDeck';
import { useWakeLock } from './hooks/useWakeLock';
import { useAuth } from './hooks/useAuth';
import { AuthModal } from './components/auth/AuthModal';
import { Header } from './components/layout/Header';
import { ModelDownloadBar } from './components/layout/ModelDownloadBar';
import { WhatsNewBanner } from './components/layout/WhatsNewBanner';
import { LiveRecorderBar } from './components/transcribe/LiveRecorderBar';
import { InteractiveTranscript } from './components/transcribe/InteractiveTranscript';
import { ContextCaptureModal } from './components/transcribe/ContextCaptureModal';
import { DeckDashboard } from './components/review/DeckDashboard';
import { FlashcardPlayer } from './components/review/FlashcardPlayer';
import { LectureHistory } from './components/lectures/LectureHistory';
import { BuiltByTGB } from './components/BuiltByTGB';
import {
  TranscriptSegment,
  SavedLecture,
  LectureTranscriptEntry
} from './types/flashcard';
import {
  db,
  saveLectureRecord,
  updateLectureSummary,
  updateLectureFolder,
  updateLectureShareId,
  deleteLectureRecord
} from './db/database';
import { publishSharedLecture } from './services/sharedNoteService';
import { translateSingleText } from './services/translationService';
import { generateLectureSummary } from './services/lectureSummaryService';
import { trackKpiEvent } from './services/kpiService';
import {
  generateRoomCode,
  broadcastLectureSentence,
  subscribeToLectureRoom
} from './services/roomBroadcastService';
import {
  syncAllWithCloud,
  pushLectureToCloud,
  deleteLectureFromCloud
} from './services/cloudSyncService';

export function App() {
  const [activeView, setActiveView] = useState<'transcribe' | 'notes' | 'review'>('transcribe');
  const [isReviewingSession, setIsReviewingSession] = useState(false);
  const [manualSegments, setManualSegments] = useState<TranscriptSegment[]>([]);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [interimTranslation, setInterimTranslation] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Saved Lectures & AI Summary state
  const [selectedLectureId, setSelectedLectureId] = useState<number | null>(null);
  const [isSummarizingId, setIsSummarizingId] = useState<number | null>(null);
  const [savedLectureBanner, setSavedLectureBanner] = useState<{
    id: number;
    status: 'saving' | 'ready';
    title: string;
  } | null>(null);

  const { user, isSignedIn, isAuthConfigured } = useAuth();

  // Live Lecture Room state (Host 1 stream -> Many Students free)
  const [roomMode, setRoomMode] = useState<'none' | 'host' | 'student'>('none');
  const [roomCode, setRoomCode] = useState('');
  const [isRoomConnected, setIsRoomConnected] = useState(false);

  const roomModeRef = useRef(roomMode);
  const roomCodeRef = useRef(roomCode);
  roomModeRef.current = roomMode;
  roomCodeRef.current = roomCode;

  const {
    isModelsReady,
    isTranslatorReady,
    isTranscriberReady,
    modelProgress,
    transcriptSegments,
    pendingCloze,
    isGeneratingCloze,
    workerError,
    sendAudioChunk,
    requestClozeGeneration,
    clearPendingCloze,
    clearTranscript
  } = useAIWorker();

  const {
    allCards,
    dueCards,
    newCount,
    learningCount,
    reviewCount,
    addCard,
    submitGrade,
    deleteCard
  } = useFSRSDeck(user?.id);

  const savedLectures =
    useLiveQuery(() => db.lectures.orderBy('createdAt').reverse().toArray(), []) || [];

  const combinedSegments = [...transcriptSegments, ...manualSegments];

  const latestTranscriptRef = useRef({
    combinedSegments,
    interimSpeech,
    interimTranslation
  });
  latestTranscriptRef.current = {
    combinedSegments,
    interimSpeech,
    interimTranslation
  };

  // Two-way sync flashcards & lecture notes across all signed-in devices
  useEffect(() => {
    if (!user?.id) return;
    void syncAllWithCloud(user.id);
    const handleOnline = () => {
      void syncAllWithCloud(user.id);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [user?.id]);

  // Keep the screen awake automatically while live transcription, room watching, or translation is active
  const isWakeLockActive = useWakeLock(
    isRecording ||
      (roomMode === 'student' && isRoomConnected) ||
      isGeneratingCloze ||
      Boolean(interimSpeech)
  );

  const updateSentenceTranslation = useCallback(
    (chunkId: string, sentenceId: string, translatedText: string) => {
      setManualSegments((prev) =>
        prev.map((seg) =>
          seg.chunkId !== chunkId
            ? seg
            : {
                ...seg,
                sentences: seg.sentences.map((s) =>
                  s.sentenceId === sentenceId ? { ...s, translatedText } : s
                )
              }
        )
      );
    },
    []
  );

  const appendSentenceSegment = useCallback(
    (text: string, prefix = 'manual', preTranslatedText?: string, fromBroadcast = false) => {
      const nowMs = Date.now();
      const chunkId = `${prefix}-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
      const rawSentences = (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text])
        .map((s) => s.trim())
        .filter(Boolean);

      const sentences = rawSentences.map((rawText, idx) => ({
        sentenceId: `${chunkId}-s${idx}`,
        rawText,
        timestamp: nowMs,
        translatedText:
          rawSentences.length === 1 && preTranslatedText ? preTranslatedText : undefined,
        words: rawText.split(/\s+/).filter(Boolean)
      }));

      if (sentences.length > 0) {
        setManualSegments((prev) => [
          ...prev,
          { chunkId, timestamp: nowMs, sentences }
        ]);

        sentences.forEach(async (s) => {
          const initialEng =
            rawSentences.length === 1 && preTranslatedText ? preTranslatedText.trim() : '';
          const eng = initialEng || (await translateSingleText(s.rawText));
          if (eng) {
            updateSentenceTranslation(chunkId, s.sentenceId, eng);
          }
          if (!fromBroadcast && roomModeRef.current === 'host' && roomCodeRef.current) {
            broadcastLectureSentence(roomCodeRef.current, s.rawText, eng || '');
          }
        });
      }
    },
    [updateSentenceTranslation]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room')?.trim().toUpperCase();
    if (urlRoom) {
      setRoomCode(urlRoom);
      setRoomMode('student');
    }
  }, []);

  useEffect(() => {
    if (roomMode !== 'student' || !roomCode) {
      setIsRoomConnected(false);
      return;
    }

    const unsubscribe = subscribeToLectureRoom(
      roomCode,
      (msg) => {
        appendSentenceSegment(msg.rawText, 'room', msg.translatedText, true);
      },
      (connected) => setIsRoomConnected(connected)
    );

    return () => {
      unsubscribe();
    };
  }, [roomMode, roomCode, appendSentenceSegment]);

  const handleGenerateSummary = useCallback(
    async (lecture: SavedLecture) => {
      if (!lecture.id) return;
      setIsSummarizingId(lecture.id);
      try {
        const summary = await generateLectureSummary(lecture.entries, new Date(lecture.createdAt));
        const updated = await updateLectureSummary(lecture.id, summary);
        if (user?.id && updated) {
          void pushLectureToCloud(user.id, updated);
        }
        setSavedLectureBanner((prev) =>
          prev && prev.id === lecture.id
            ? { id: lecture.id!, status: 'ready', title: summary.title }
            : prev
        );
      } finally {
        setIsSummarizingId(null);
      }
    },
    [user?.id]
  );

  const handleDeleteLecture = useCallback(
    async (id: number) => {
      const syncId = await deleteLectureRecord(id);
      if (user?.id && syncId) {
        void deleteLectureFromCloud(user.id, syncId);
      }
    },
    [user?.id]
  );

  const handleChangeLectureFolder = useCallback(
    async (id: number, folder: string) => {
      const updated = await updateLectureFolder(id, folder);
      if (user?.id && updated) {
        void pushLectureToCloud(user.id, updated);
      }
    },
    [user?.id]
  );

  const handleShareLecture = useCallback(
    async (lecture: SavedLecture): Promise<{ url?: string; error?: string }> => {
      if (!user) {
        return { error: 'Sign in to create a shareable lecture link.' };
      }
      const res = await publishSharedLecture(user, lecture);
      if (res.error || !res.shareId || !res.url) {
        return { error: res.error || 'Could not publish link.' };
      }

      if (lecture.id) {
        const updated = await updateLectureShareId(lecture.id, res.shareId);
        if (updated) {
          void pushLectureToCloud(user.id, updated);
        }
      }

      try {
        await navigator.clipboard.writeText(res.url);
      } catch {
        // Clipboard permission fallback ignored; URL is still shown in UI banner
      }

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: lecture.summary?.title || lecture.title,
            text: 'Check out these lecture notes & AI summary on klar:',
            url: res.url
          });
        } catch {
          // User cancelled native share sheet; link is already copied
        }
      }

      return { url: res.url };
    },
    [user]
  );

  // Automatically save the timestamped lecture and build a Google Meet-style summary when Stop is tapped
  const handleSessionStopped = useCallback(
    async (durationSeconds: number) => {
      const {
        combinedSegments: segs,
        interimSpeech: pendingSpeech,
        interimTranslation: pendingTranslation
      } = latestTranscriptRef.current;

      const entries: LectureTranscriptEntry[] = [];
      for (const seg of segs) {
        for (const s of seg.sentences) {
          const ts = s.timestamp || seg.timestamp || Date.now();
          entries.push({
            timestamp: ts,
            timeLabel: new Date(ts).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            }),
            german: s.rawText,
            english: s.translatedText || ''
          });
        }
      }

      // Flush any un-finalized live text so short recordings or mid-sentence stops still save
      const trimmedPending = pendingSpeech.trim();
      if (trimmedPending) {
        const nowMs = Date.now();
        const trimmedPendingEn = pendingTranslation.trim();
        entries.push({
          timestamp: nowMs,
          timeLabel: new Date(nowMs).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          }),
          german: trimmedPending,
          english: trimmedPendingEn
        });
        appendSentenceSegment(trimmedPending, 'speech', trimmedPendingEn || undefined);
      }

      if (entries.length === 0) return;

      const createdAt = new Date();
      const defaultTitle = `Lecture · ${createdAt.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric'
      })}, ${createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

      const newLecture: Omit<SavedLecture, 'id'> = {
        title: defaultTitle,
        createdAt,
        durationSeconds: Math.max(durationSeconds, 1),
        entries
      };

      const saved = await saveLectureRecord(newLecture);
      if (user?.id) {
        void pushLectureToCloud(user.id, saved);
      }

      if (saved.id) {
        setSavedLectureBanner({ id: saved.id, status: 'saving', title: defaultTitle });
        // Generate AI summary in the background
        void handleGenerateSummary(saved);
      }
    },
    [appendSentenceSegment, handleGenerateSummary, user?.id]
  );

  const handleStartHostingRoom = () => {
    const newCode = generateRoomCode();
    setRoomCode(newCode);
    setRoomMode('host');
    setIsRoomConnected(true);
    trackKpiEvent('room_hosted');
  };

  const handleJoinRoom = (code: string) => {
    setRoomCode(code.trim().toUpperCase());
    setRoomMode('student');
    trackKpiEvent('room_joined');
  };

  const handleLeaveRoom = () => {
    setRoomMode('none');
    setRoomCode('');
    setIsRoomConnected(false);
  };

  const handleManualSentenceSubmit = useCallback(
    (text: string) => {
      appendSentenceSegment(text, 'manual');
    },
    [appendSentenceSegment]
  );

  const handleLiveSpeechResult = useCallback(
    (text: string, isFinal: boolean, translatedText?: string) => {
      if (isFinal) {
        if (text.trim()) {
          appendSentenceSegment(text.trim(), 'speech', translatedText);
        }
        setInterimSpeech('');
        setInterimTranslation('');
      } else {
        setInterimSpeech(text);
        setInterimTranslation(translatedText || '');
      }
    },
    [appendSentenceSegment]
  );

  const handleClearAllTranscripts = () => {
    clearTranscript();
    setManualSegments([]);
    setInterimSpeech('');
    setInterimTranslation('');
    setSavedLectureBanner(null);
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <Header
        activeView={activeView}
        setActiveView={(view) => {
          setActiveView(view);
          setIsReviewingSession(false);
          if (view !== 'notes') setSelectedLectureId(null);
        }}
        isModelsReady={isModelsReady}
        isTranslatorReady={isTranslatorReady}
        isTranscriberReady={isTranscriberReady}
        dueCount={dueCards.length}
        notesCount={savedLectures.length}
        user={user}
        isAuthConfigured={isAuthConfigured}
        onOpenAuth={() => setShowAuthModal(true)}
      />

      <ModelDownloadBar progress={modelProgress} isReady={isModelsReady} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 pt-6 sm:pt-10 pb-28 space-y-8">
        {workerError && (
          <div className="bg-[#FEE2E2] text-[#BE123C] px-4 py-3 rounded-2xl text-xs font-medium">
            {workerError}
          </div>
        )}

        {activeView === 'transcribe' && (
          <WhatsNewBanner
            isSignedIn={isSignedIn}
            isAuthConfigured={isAuthConfigured}
            onOpenNotes={() => {
              setActiveView('notes');
              setIsReviewingSession(false);
            }}
            onOpenAuth={() => setShowAuthModal(true)}
          />
        )}

        {activeView === 'transcribe' && savedLectureBanner && (
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1D4ED8]">
              <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span>
                {savedLectureBanner.status === 'saving'
                  ? 'Lecture saved! Generating your summary & to-dos...'
                  : `Saved & summarized: "${savedLectureBanner.title}"`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedLectureId(savedLectureBanner.id);
                setActiveView('notes');
                setSavedLectureBanner(null);
              }}
              className="px-4 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer shrink-0"
            >
              View summary
            </button>
          </div>
        )}

        {activeView === 'transcribe' ? (
          <>
            <LiveRecorderBar
              isModelsReady={isTranscriberReady || isModelsReady}
              onAudioChunk={sendAudioChunk}
              onLiveSpeechResult={handleLiveSpeechResult}
              onManualSentenceSubmit={handleManualSentenceSubmit}
              onClearTranscript={handleClearAllTranscripts}
              onSaveNotesNow={() => void handleSessionStopped(0)}
              hasTranscript={combinedSegments.length > 0 || Boolean(interimSpeech.trim())}
              roomMode={roomMode}
              roomCode={roomCode}
              isRoomConnected={isRoomConnected}
              onStartHostingRoom={handleStartHostingRoom}
              onJoinRoom={handleJoinRoom}
              onLeaveRoom={handleLeaveRoom}
              onRecordingChange={setIsRecording}
              onSessionStopped={(secs) => void handleSessionStopped(secs)}
              isWakeLockActive={isWakeLockActive}
              isSignedIn={isSignedIn}
              isAuthConfigured={isAuthConfigured}
              onOpenAuth={() => setShowAuthModal(true)}
            />

            <InteractiveTranscript
              segments={combinedSegments}
              interimText={interimSpeech}
              interimTranslation={interimTranslation}
              onWordSelect={(word, sentence, existingTranslation) =>
                requestClozeGeneration(word, sentence, existingTranslation)
              }
            />
          </>
        ) : activeView === 'notes' ? (
          <LectureHistory
            lectures={savedLectures}
            selectedLectureId={selectedLectureId}
            isSummarizingId={isSummarizingId}
            isSignedIn={isSignedIn}
            onOpenAuth={() => setShowAuthModal(true)}
            onSelectLecture={setSelectedLectureId}
            onGenerateSummary={handleGenerateSummary}
            onChangeFolder={handleChangeLectureFolder}
            onShareLecture={handleShareLecture}
            onDeleteLecture={handleDeleteLecture}
            onWordSelect={(word, sentence, existingTranslation) =>
              requestClozeGeneration(word, sentence, existingTranslation)
            }
          />
        ) : isReviewingSession ? (
          <FlashcardPlayer
            dueCards={dueCards}
            onGrade={async (card, grade) => {
              await submitGrade(card, grade);
              trackKpiEvent('card_reviewed');
            }}
            onExit={() => setIsReviewingSession(false)}
          />
        ) : (
          <DeckDashboard
            allCards={allCards}
            dueCount={dueCards.length}
            newCount={newCount}
            learningCount={learningCount}
            reviewCount={reviewCount}
            onStartReview={() => setIsReviewingSession(true)}
            onDeleteCard={deleteCard}
          />
        )}
      </main>

      <BuiltByTGB className="pb-24 md:pb-8" />

      {/* Manni-Style Flat Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6EAF0] px-4 py-2 flex items-center justify-around">
        <button
          type="button"
          onClick={() => {
            setActiveView('transcribe');
            setIsReviewingSession(false);
          }}
          className={`flex flex-col items-center gap-1 py-1 px-4 text-[11px] cursor-pointer transition ${
            activeView === 'transcribe'
              ? 'text-[#0B1221] font-semibold'
              : 'text-[#7C8BA1] font-medium'
          }`}
        >
          <Mic className="w-5 h-5" strokeWidth={activeView === 'transcribe' ? 2.2 : 1.7} />
          <span>Transcribe</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView('notes');
            setIsReviewingSession(false);
          }}
          className={`relative flex flex-col items-center gap-1 py-1 px-4 text-[11px] cursor-pointer transition ${
            activeView === 'notes'
              ? 'text-[#0B1221] font-semibold'
              : 'text-[#7C8BA1] font-medium'
          }`}
        >
          <FileText className="w-5 h-5" strokeWidth={activeView === 'notes' ? 2.2 : 1.7} />
          <span>Notes</span>
          {savedLectures.length > 0 && (
            <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EBF0F5] text-[#0B1221] text-[10px] font-bold flex items-center justify-center tabular-nums">
              {savedLectures.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView('review');
            setIsReviewingSession(false);
          }}
          className={`relative flex flex-col items-center gap-1 py-1 px-4 text-[11px] cursor-pointer transition ${
            activeView === 'review'
              ? 'text-[#0B1221] font-semibold'
              : 'text-[#7C8BA1] font-medium'
          }`}
        >
          <BookOpen className="w-5 h-5" strokeWidth={activeView === 'review' ? 2.2 : 1.7} />
          <span>Review</span>
          {dueCards.length > 0 && (
            <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
              {dueCards.length}
            </span>
          )}
        </button>
      </nav>

      <ContextCaptureModal
        isGenerating={isGeneratingCloze}
        pendingCloze={pendingCloze}
        onSaveCard={async (payload) => {
          await addCard(payload);
          trackKpiEvent('card_saved');
        }}
        onClose={clearPendingCloze}
      />

      <AuthModal
        isOpen={showAuthModal}
        user={user}
        onClose={() => setShowAuthModal(false)}
      />
    </div>
  );
}

export default App;

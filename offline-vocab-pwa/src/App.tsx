import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Mic, BookOpen } from 'lucide-react';
import { useAIWorker } from './hooks/useAIWorker';
import { useFSRSDeck } from './hooks/useFSRSDeck';
import { useWakeLock } from './hooks/useWakeLock';
import { useAuth } from './hooks/useAuth';
import { AuthModal } from './components/auth/AuthModal';
import { Header } from './components/layout/Header';
import { ModelDownloadBar } from './components/layout/ModelDownloadBar';
import { LiveRecorderBar } from './components/transcribe/LiveRecorderBar';
import { InteractiveTranscript } from './components/transcribe/InteractiveTranscript';
import { ContextCaptureModal } from './components/transcribe/ContextCaptureModal';
import { DeckDashboard } from './components/review/DeckDashboard';
import { FlashcardPlayer } from './components/review/FlashcardPlayer';
import { BuiltByTGB } from './components/BuiltByTGB';
import { TranscriptSegment } from './types/flashcard';
import { translateSingleText } from './services/translationService';
import { trackKpiEvent } from './services/kpiService';
import {
  generateRoomCode,
  broadcastLectureSentence,
  subscribeToLectureRoom
} from './services/roomBroadcastService';

export function App() {
  const [activeView, setActiveView] = useState<'transcribe' | 'review'>('transcribe');
  const [isReviewingSession, setIsReviewingSession] = useState(false);
  const [manualSegments, setManualSegments] = useState<TranscriptSegment[]>([]);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [interimTranslation, setInterimTranslation] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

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
  } = useFSRSDeck();

  const combinedSegments = [...transcriptSegments, ...manualSegments];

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
      const chunkId = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const rawSentences = (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text])
        .map((s) => s.trim())
        .filter(Boolean);

      const sentences = rawSentences.map((rawText, idx) => ({
        sentenceId: `${chunkId}-s${idx}`,
        rawText,
        translatedText:
          rawSentences.length === 1 && preTranslatedText ? preTranslatedText : undefined,
        words: rawText.split(/\s+/).filter(Boolean)
      }));

      if (sentences.length > 0) {
        setManualSegments((prev) => [
          ...prev,
          { chunkId, timestamp: Date.now(), sentences }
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
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <Header
        activeView={activeView}
        setActiveView={(view) => {
          setActiveView(view);
          setIsReviewingSession(false);
        }}
        isModelsReady={isModelsReady}
        isTranslatorReady={isTranslatorReady}
        isTranscriberReady={isTranscriberReady}
        dueCount={dueCards.length}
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

        {activeView === 'transcribe' ? (
          <>
            <LiveRecorderBar
              isModelsReady={isTranscriberReady || isModelsReady}
              onAudioChunk={sendAudioChunk}
              onLiveSpeechResult={handleLiveSpeechResult}
              onManualSentenceSubmit={handleManualSentenceSubmit}
              onClearTranscript={handleClearAllTranscripts}
              hasTranscript={combinedSegments.length > 0}
              roomMode={roomMode}
              roomCode={roomCode}
              isRoomConnected={isRoomConnected}
              onStartHostingRoom={handleStartHostingRoom}
              onJoinRoom={handleJoinRoom}
              onLeaveRoom={handleLeaveRoom}
              onRecordingChange={setIsRecording}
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
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6EAF0] px-6 py-2 flex items-center justify-around">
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
            <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center">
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

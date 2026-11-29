import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useAIWorker } from './hooks/useAIWorker';
import { useFSRSDeck } from './hooks/useFSRSDeck';
import { Header } from './components/layout/Header';
import { ModelDownloadBar } from './components/layout/ModelDownloadBar';
import { LiveRecorderBar } from './components/transcribe/LiveRecorderBar';
import { InteractiveTranscript } from './components/transcribe/InteractiveTranscript';
import { ContextCaptureModal } from './components/transcribe/ContextCaptureModal';
import { DeckDashboard } from './components/review/DeckDashboard';
import { FlashcardPlayer } from './components/review/FlashcardPlayer';
import { TranscriptSegment } from './types/flashcard';
import { translateSingleText } from './services/translationService';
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

        // Auto-translate each sentence into English for live dual-language subtitles
        // and broadcast to classmates if currently hosting a Live Lecture Room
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

  // Check URL for ?room=CODE so classmates opening a shared link join automatically
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room')?.trim().toUpperCase();
    if (urlRoom) {
      setRoomCode(urlRoom);
      setRoomMode('student');
    }
  }, []);

  // Subscribe when in student room mode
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
  };

  const handleJoinRoom = (code: string) => {
    setRoomCode(code.trim().toUpperCase());
    setRoomMode('student');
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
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
      />

      <ModelDownloadBar progress={modelProgress} isReady={isModelsReady} />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 space-y-6">
        {workerError && (
          <div className="bg-rose-950/60 border border-rose-800 text-rose-200 px-4 py-2.5 rounded-xl text-xs">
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

      <ContextCaptureModal
        isGenerating={isGeneratingCloze}
        pendingCloze={pendingCloze}
        onSaveCard={addCard}
        onClose={clearPendingCloze}
      />
    </div>
  );
}

export default App;

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  WorkerRequest,
  WorkerResponse,
  ClozePayload
} from '../types/worker';
import { TranscriptSegment, SentenceBlock } from '../types/flashcard';
import { generateClozeCardFast } from '../services/translationService';

export interface ModelProgressState {
  file: string;
  progress: number;
  status: string;
}

function parseTextIntoSentences(rawText: string, chunkId: string): SentenceBlock[] {
  const sentenceMatches = rawText.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [rawText];

  return sentenceMatches
    .map((s) => s.trim())
    .filter(Boolean)
    .map((sentenceText, index) => ({
      sentenceId: `${chunkId}-s${index}`,
      rawText: sentenceText,
      words: sentenceText.split(/\s+/).filter(Boolean)
    }));
}

export function useAIWorker() {
  const workerRef = useRef<Worker | null>(null);

  // Ready immediately without forcing a 165MB upfront ONNX download
  const [isModelsReady, setIsModelsReady] = useState(true);
  const [isTranslatorReady, setIsTranslatorReady] = useState(true);
  const [isTranscriberReady, setIsTranscriberReady] = useState(true);
  const [modelProgress, setModelProgress] = useState<ModelProgressState | null>(null);
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([]);
  const [pendingCloze, setPendingCloze] = useState<ClozePayload | null>(null);
  const [isGeneratingCloze, setIsGeneratingCloze] = useState(false);
  const [workerError, setWorkerError] = useState<string | null>(null);

  const ensureWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;

    const worker = new Worker(new URL('../workers/ai.worker.ts', import.meta.url), {
      type: 'module'
    });
    workerRef.current = worker;

    worker.onerror = (err) => {
      console.warn('[useAIWorker] Worker fallback error:', err);
      setIsGeneratingCloze(false);
    };

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;

      switch (msg.type) {
        case 'MODEL_PROGRESS': {
          setModelProgress(msg.payload);
          break;
        }
        case 'TRANSLATOR_READY': {
          setIsTranslatorReady(true);
          break;
        }
        case 'TRANSCRIBER_READY': {
          setIsTranscriberReady(true);
          break;
        }
        case 'MODELS_READY': {
          setIsModelsReady(true);
          setIsTranslatorReady(true);
          setIsTranscriberReady(true);
          setModelProgress(null);
          break;
        }
        case 'TRANSCRIPTION_RESULT': {
          setModelProgress(null);
          const { chunkId, text, timestamp } = msg.payload;
          const sentences = parseTextIntoSentences(text, chunkId);

          if (sentences.length > 0) {
            setTranscriptSegments((prev) => [
              ...prev,
              { chunkId, timestamp, sentences }
            ]);
          }
          break;
        }
        case 'CLOZE_GENERATED': {
          setPendingCloze(msg.payload);
          setIsGeneratingCloze(false);
          break;
        }
        case 'ERROR': {
          console.warn('[useAIWorker] Worker error message:', msg.payload);
          setModelProgress(null);
          setWorkerError(`${msg.payload.source}: ${msg.payload.message}`);
          setIsGeneratingCloze(false);
          break;
        }
      }
    };

    return worker;
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  /**
   * Sends a 16kHz Float32Array audio buffer to local Whisper fallback only if needed.
   */
  const sendAudioChunk = useCallback(
    (audio: Float32Array) => {
      const worker = ensureWorker();
      const chunkId = `chunk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const copy = new Float32Array(audio);

      const request: WorkerRequest = {
        type: 'TRANSCRIBE_AUDIO',
        payload: { audio: copy, chunkId }
      };
      worker.postMessage(request, [copy.buffer]);
    },
    [ensureWorker]
  );

  /**
   * Triggered when the user clicks any word <span> in the transcript.
   * Uses fast direct translation + Bavarian/Tech lexicon (~120ms) without waiting on heavy WASM downloads.
   */
  const requestClozeGeneration = useCallback(
    async (word: string, sentence: string, existingSentenceTranslation?: string) => {
      setWorkerError(null);
      setIsGeneratingCloze(true);

      try {
        const payload = await generateClozeCardFast(word, sentence, existingSentenceTranslation);
        setPendingCloze(payload);
      } catch (err: any) {
        setWorkerError(err?.message || 'Could not translate selected word.');
      } finally {
        setIsGeneratingCloze(false);
      }
    },
    []
  );

  const clearPendingCloze = useCallback(() => {
    setPendingCloze(null);
    setIsGeneratingCloze(false);
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscriptSegments([]);
  }, []);

  return {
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
  };
}

import { SonioxClient, SpeechToTextAPIResponse } from '@soniox/speech-to-text-web';
import {
  getStoredSonioxKey,
  getStoredSonioxModel,
  fetchTemporarySonioxKey,
  getStoredGroqKey,
  getStoredCourseTopic,
  transcribeWithGroqWhisper
} from './translationService';

export type AudioChunkCallback = (pcmData: Float32Array) => void;
export type AudioLevelCallback = (rmsLevel: number) => void;
export type LiveSpeechCallback = (
  text: string,
  isFinal: boolean,
  translatedText?: string
) => void;
export type RecorderErrorCallback = (errorMsg: string) => void;
export type AutoPauseCallback = (reason: 'silence' | 'hidden') => void;

export interface SessionStartInfo {
  mode: 'cloud' | 'custom' | 'local';
  remainingSeconds?: number;
  dailyLimitSeconds?: number;
  limitMessage?: string;
}

const TARGET_SAMPLE_RATE = 16000;
const MIN_SPEECH_DURATION_SECONDS = 1.4;
const MAX_CHUNK_DURATION_SECONDS = 4.2;
const OVERLAP_DURATION_SECONDS = 0.3;
const SILENCE_RMS_THRESHOLD = 0.009;
const PAUSE_SILENCE_FRAMES = 2;
const AUTO_PAUSE_SILENCE_MS = 60_000; // 60 seconds of continuous silence pauses cloud stream
const AUTO_PAUSE_HIDDEN_MS = 90_000; // 90 seconds hidden tab without speech pauses cloud stream

export class ContinuousAudioRecorder {
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sonioxClient: SonioxClient | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private startNextMediaCycle: (() => void) | null = null;
  private mediaCycleStartTime = 0;
  private mediaSilenceFrames = 0;
  private recognition: any = null;
  private usingNativeSpeech = false;

  private sampleBuffer: number[] = [];
  private silenceFrameCount = 0;
  private hasSpokenInChunk = false;
  private hasSpokenInMediaChunk = false;
  private isRecordingState = false;
  private lastSpeechDetectedAt = 0;
  private silenceWatchdogTimer: ReturnType<typeof setInterval> | null = null;

  private onChunk: AudioChunkCallback;
  private onLevel?: AudioLevelCallback;
  private onLiveSpeech?: LiveSpeechCallback;
  private onError?: RecorderErrorCallback;
  private onAutoPause?: AutoPauseCallback;

  constructor(
    onChunk: AudioChunkCallback,
    onLevel?: AudioLevelCallback,
    onLiveSpeech?: LiveSpeechCallback,
    onError?: RecorderErrorCallback,
    onAutoPause?: AutoPauseCallback
  ) {
    this.onChunk = onChunk;
    this.onLevel = onLevel;
    this.onLiveSpeech = onLiveSpeech;
    this.onError = onError;
    this.onAutoPause = onAutoPause;
  }

  public async start(forceLocalMode = false): Promise<SessionStartInfo> {
    if (this.isRecordingState) {
      return { mode: 'local' };
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });

    this.isRecordingState = true;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.audioContext = new AudioCtx();

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const actualSampleRate = this.audioContext.sampleRate;
    this.sourceNode = this.audioContext.createMediaStreamSource(this.stream);
    this.processorNode = this.audioContext.createScriptProcessor(4096, 1, 1);

    const minSpeechSamples = TARGET_SAMPLE_RATE * MIN_SPEECH_DURATION_SECONDS;
    const maxChunkSamples = TARGET_SAMPLE_RATE * MAX_CHUNK_DURATION_SECONDS;
    const overlapSamples = TARGET_SAMPLE_RATE * OVERLAP_DURATION_SECONDS;

    let sonioxKey = forceLocalMode ? '' : getStoredSonioxKey();
    let activeMode: 'cloud' | 'custom' | 'local' = sonioxKey ? 'custom' : 'local';
    let remainingSeconds: number | undefined;
    let dailyLimitSeconds: number | undefined;
    let limitMessage: string | undefined;

    if (!forceLocalMode && !sonioxKey && navigator.onLine !== false) {
      const tempRes = await fetchTemporarySonioxKey();
      if (tempRes.apiKey) {
        sonioxKey = tempRes.apiKey;
        activeMode = 'cloud';
        remainingSeconds = tempRes.remainingSeconds;
        dailyLimitSeconds = tempRes.dailyLimitSeconds;
      } else if (tempRes.limitReached) {
        activeMode = 'local';
        remainingSeconds = 0;
        dailyLimitSeconds = tempRes.dailyLimitSeconds;
        limitMessage = tempRes.limitMessage;
      }
    }

    const groqKey = forceLocalMode ? '' : getStoredGroqKey();
    const useSoniox = Boolean(!forceLocalMode && sonioxKey && navigator.onLine !== false);
    const useGroqTurbo = Boolean(!forceLocalMode && !useSoniox && groqKey && navigator.onLine !== false);
    if (useGroqTurbo) {
      activeMode = 'custom';
    }

    if (useSoniox) {
      this.startSonioxRealtimeStream(this.stream, sonioxKey);
    } else if (useGroqTurbo) {
      this.startGroqMediaRecorder(this.stream, groqKey);
      this.startNativeSpeechRecognition(true);
    } else if (this.onLiveSpeech) {
      this.startNativeSpeechRecognition(false);
    }

    this.lastSpeechDetectedAt = Date.now();

    // Auto-pause watchdog: stops cloud billing if there's 60s of continuous silence or hidden tab
    if (useSoniox || useGroqTurbo) {
      this.silenceWatchdogTimer = setInterval(() => {
        if (!this.isRecordingState) return;
        const silentMs = Date.now() - this.lastSpeechDetectedAt;
        const isHidden =
          typeof document !== 'undefined' && document.visibilityState === 'hidden';

        if (isHidden && silentMs >= AUTO_PAUSE_HIDDEN_MS) {
          this.stop();
          this.onAutoPause?.('hidden');
        } else if (silentMs >= AUTO_PAUSE_SILENCE_MS) {
          this.stop();
          this.onAutoPause?.('silence');
        }
      }, 5000);
    }

    this.processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!this.isRecordingState) return;

      const inputChannel = event.inputBuffer.getChannelData(0);
      const instantRms = this.calculateRMS(inputChannel);

      if (instantRms >= SILENCE_RMS_THRESHOLD) {
        this.lastSpeechDetectedAt = Date.now();
      }

      if (this.onLevel) {
        this.onLevel(Math.min(1, instantRms * 6));
      }

      // If Soniox real-time WebSocket is active, it streams directly from the MediaStream
      if (useSoniox) {
        return;
      }

      // Smart VAD cutting for Groq Whisper-Large-v3-Turbo
      if (useGroqTurbo && this.mediaRecorder && this.startNextMediaCycle) {
        if (instantRms >= SILENCE_RMS_THRESHOLD) {
          this.hasSpokenInMediaChunk = true;
          this.mediaSilenceFrames = 0;
        } else if (this.hasSpokenInMediaChunk) {
          this.mediaSilenceFrames++;
        }

        const elapsedMs = Date.now() - this.mediaCycleStartTime;
        const naturalPauseCut =
          this.hasSpokenInMediaChunk && elapsedMs >= 1300 && this.mediaSilenceFrames >= 2;
        const maxDurationCut = this.hasSpokenInMediaChunk && elapsedMs >= 3800;
        const idleResetCut = !this.hasSpokenInMediaChunk && elapsedMs >= 5000;

        if (naturalPauseCut || maxDurationCut || idleResetCut) {
          if (this.mediaRecorder.state === 'recording') {
            this.mediaRecorder.stop();
          }
          this.startNextMediaCycle();
        }
        return;
      }

      if (this.usingNativeSpeech) {
        return;
      }

      const processedSamples =
        actualSampleRate === TARGET_SAMPLE_RATE
          ? inputChannel
          : this.downsampleBuffer(inputChannel, actualSampleRate, TARGET_SAMPLE_RATE);

      for (let i = 0; i < processedSamples.length; i++) {
        this.sampleBuffer.push(processedSamples[i]);
      }

      if (instantRms >= SILENCE_RMS_THRESHOLD) {
        this.hasSpokenInChunk = true;
        this.silenceFrameCount = 0;
      } else if (this.hasSpokenInChunk) {
        this.silenceFrameCount++;
      }

      const reachedNaturalPause =
        this.hasSpokenInChunk &&
        this.sampleBuffer.length >= minSpeechSamples &&
        this.silenceFrameCount >= PAUSE_SILENCE_FRAMES;

      const reachedMaxDuration = this.sampleBuffer.length >= maxChunkSamples;

      if (reachedNaturalPause || reachedMaxDuration) {
        const chunkArray = new Float32Array(this.sampleBuffer);
        const chunkRms = this.calculateRMS(chunkArray);

        if (this.hasSpokenInChunk && chunkRms >= SILENCE_RMS_THRESHOLD * 0.7) {
          this.onChunk(chunkArray);
        }

        this.sampleBuffer = reachedMaxDuration
          ? this.sampleBuffer.slice(Math.max(0, this.sampleBuffer.length - overlapSamples))
          : [];
        this.hasSpokenInChunk = false;
        this.silenceFrameCount = 0;
      } else if (!this.hasSpokenInChunk && this.sampleBuffer.length > TARGET_SAMPLE_RATE) {
        this.sampleBuffer = this.sampleBuffer.slice(-Math.round(TARGET_SAMPLE_RATE * 0.3));
      }
    };

    this.sourceNode.connect(this.processorNode);
    this.processorNode.connect(this.audioContext.destination);

    return {
      mode: activeMode,
      remainingSeconds,
      dailyLimitSeconds,
      limitMessage
    };
  }

  /**
   * Real-time <200ms Bavarian + Technical German WebSocket streaming & live translation via Soniox SDK
   */
  private startSonioxRealtimeStream(stream: MediaStream, apiKey: string): void {
    const courseTopic = getStoredCourseTopic();
    const terms = courseTopic
      .split(/[,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    let accumulatedGerman = '';
    let accumulatedEnglish = '';

    const client = new SonioxClient({
      apiKey: apiKey.trim(),
      keepAlive: true,
      keepAliveInterval: 5000
    });

    this.sonioxClient = client;

    client
      .start({
        model: getStoredSonioxModel(),
        stream,
        languageHints: ['de', 'en'],
        enableLanguageIdentification: true,
        enableEndpointDetection: true,
        context: {
          general: [
            {
              key: 'domain',
              value: 'Technical University Engineering Lecture in Bavaria (German and Bavarian accent)'
            },
            { key: 'topic', value: courseTopic }
          ],
          terms
        },
        translation: {
          type: 'one_way',
          target_language: 'en'
        },
        onPartialResult: (result: SpeechToTextAPIResponse) => {
          if (!this.onLiveSpeech || !result?.tokens) return;

          let interimGerman = '';
          let interimEnglish = '';
          let endpointReached = false;

          for (const token of result.tokens) {
            const txt = token.text || '';
            if (txt === '<end>' || txt === '<fin>') {
              endpointReached = true;
              continue;
            }

            if (token.translation_status === 'translation') {
              if (token.is_final) {
                accumulatedEnglish += txt;
              } else {
                interimEnglish += txt;
              }
            } else {
              if (token.is_final) {
                accumulatedGerman += txt;
              } else {
                interimGerman += txt;
              }
            }
          }

          const cleanFinalGerman = accumulatedGerman.trim();
          const hasSentenceEndPunctuation = /[.!?]$/.test(cleanFinalGerman);
          const wordCount = cleanFinalGerman
            ? cleanFinalGerman.split(/\s+/).length
            : 0;

          if (
            cleanFinalGerman &&
            (endpointReached ||
              (hasSentenceEndPunctuation && wordCount >= 3) ||
              wordCount >= 16)
          ) {
            // Pass undefined so App.tsx translates this exact German sentence 1-to-1,
            // preventing Soniox's async translation token lag from drifting onto the next sentence.
            this.onLiveSpeech(cleanFinalGerman, true, undefined);
            accumulatedGerman = '';
            accumulatedEnglish = '';
          }

          const liveGerman = (accumulatedGerman + interimGerman).trim();
          const liveEnglish = interimEnglish.trim();
          if (liveGerman) {
            this.onLiveSpeech(liveGerman, false, liveEnglish || undefined);
          }
        },
        onError: (status, message, errorCode) => {
          console.error('[SonioxClient] Error:', status, message, errorCode);
          const errText = `Soniox API (${status}${errorCode ? ' ' + errorCode : ''}): ${message}`;
          if (this.onError) {
            this.onError(errText);
          }
        }
      })
      .catch((err) => {
        console.error('[SonioxClient] Failed to start:', err);
        if (this.onError) {
          this.onError(`Soniox start failed: ${err?.message || err}`);
        }
      });
  }

  private startGroqMediaRecorder(stream: MediaStream, groqKey: string): void {
    try {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const startCycle = () => {
        if (!this.isRecordingState || !this.stream) return;
        const chunks: BlobPart[] = [];
        this.hasSpokenInMediaChunk = false;
        this.mediaSilenceFrames = 0;
        this.mediaCycleStartTime = Date.now();
        let cycleHadSpeech = false;

        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunks.push(e.data);
          }
          if (this.hasSpokenInMediaChunk) {
            cycleHadSpeech = true;
          }
        };

        recorder.onstop = async () => {
          if (!cycleHadSpeech || chunks.length === 0) return;
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size < 1000) return;

          try {
            const text = await transcribeWithGroqWhisper(blob, groqKey);
            if (text && this.onLiveSpeech) {
              this.onLiveSpeech(text, true);
            }
          } catch (err) {
            console.warn('[Groq Whisper-Large-v3] Error:', err);
          }
        };

        recorder.start();
        this.mediaRecorder = recorder;
      };

      this.startNextMediaCycle = startCycle;
      startCycle();
    } catch {
      this.startNativeSpeechRecognition(false);
    }
  }

  private startNativeSpeechRecognition(interimPreviewOnly = false): void {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      if (!interimPreviewOnly) this.usingNativeSpeech = false;
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'de-DE';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (!interimPreviewOnly) {
          this.usingNativeSpeech = true;
        }
      };

      recognition.onresult = (event: any) => {
        if (!this.onLiveSpeech) return;
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript?.trim() || '';
          if (!transcript) continue;

          if (result.isFinal) {
            if (!interimPreviewOnly) {
              this.onLiveSpeech(transcript, true);
            }
          } else {
            interimTranscript += (interimTranscript ? ' ' : '') + transcript;
          }
        }

        if (interimTranscript) {
          this.onLiveSpeech(interimTranscript, false);
        }
      };

      recognition.onerror = (event: any) => {
        const errType = event?.error;
        if (errType === 'no-speech' || errType === 'aborted') {
          return;
        }
        if (!interimPreviewOnly) {
          this.usingNativeSpeech = false;
        }
      };

      recognition.onend = () => {
        if (this.isRecordingState && (interimPreviewOnly || this.usingNativeSpeech)) {
          setTimeout(() => {
            if (!this.isRecordingState) return;
            try {
              recognition.start();
            } catch {
              if (!interimPreviewOnly) this.usingNativeSpeech = false;
            }
          }, 120);
        }
      };

      recognition.start();
      this.recognition = recognition;
      if (!interimPreviewOnly) {
        this.usingNativeSpeech = true;
      }
    } catch {
      if (!interimPreviewOnly) {
        this.usingNativeSpeech = false;
      }
    }
  }

  public stop(): void {
    this.isRecordingState = false;
    this.startNextMediaCycle = null;

    if (this.silenceWatchdogTimer) {
      clearInterval(this.silenceWatchdogTimer);
      this.silenceWatchdogTimer = null;
    }

    if (this.sonioxClient) {
      try {
        this.sonioxClient.stop();
      } catch {}
      this.sonioxClient = null;
    }

    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state === 'recording') {
          this.mediaRecorder.stop();
        }
      } catch {}
      this.mediaRecorder = null;
    }

    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {}
      this.recognition = null;
    }

    if (
      !this.usingNativeSpeech &&
      this.hasSpokenInChunk &&
      this.sampleBuffer.length >= TARGET_SAMPLE_RATE * 0.8
    ) {
      const remainingChunk = new Float32Array(this.sampleBuffer);
      if (this.calculateRMS(remainingChunk) >= SILENCE_RMS_THRESHOLD * 0.7) {
        this.onChunk(remainingChunk);
      }
    }

    this.usingNativeSpeech = false;
    this.sampleBuffer = [];
    this.hasSpokenInChunk = false;
    this.silenceFrameCount = 0;

    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    if (this.onLevel) {
      this.onLevel(0);
    }
  }

  public isRecording(): boolean {
    return this.isRecordingState;
  }

  private calculateRMS(buffer: Float32Array): number {
    let sumSquares = 0;
    for (let i = 0; i < buffer.length; i++) {
      sumSquares += buffer[i] * buffer[i];
    }
    return Math.sqrt(sumSquares / buffer.length);
  }

  private downsampleBuffer(
    buffer: Float32Array,
    inputSampleRate: number,
    outputSampleRate: number
  ): Float32Array {
    if (outputSampleRate === inputSampleRate) {
      return buffer;
    }
    const sampleRateRatio = inputSampleRate / outputSampleRate;
    const newLength = Math.round(buffer.length / sampleRateRatio);
    const result = new Float32Array(newLength);

    let offsetResult = 0;
    let offsetBuffer = 0;

    while (offsetResult < result.length) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
        accum += buffer[i];
        count++;
      }
      result[offsetResult] = count > 0 ? accum / count : 0;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }

    return result;
  }
}

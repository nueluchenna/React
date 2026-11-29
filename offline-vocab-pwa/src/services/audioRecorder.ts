import { getStoredGroqKey, transcribeWithGroqWhisper } from './translationService';

export type AudioChunkCallback = (pcmData: Float32Array) => void;
export type AudioLevelCallback = (rmsLevel: number) => void;
export type LiveSpeechCallback = (text: string, isFinal: boolean) => void;

const TARGET_SAMPLE_RATE = 16000;
const MIN_SPEECH_DURATION_SECONDS = 1.4;
const MAX_CHUNK_DURATION_SECONDS = 4.5;
const OVERLAP_DURATION_SECONDS = 0.3;
const SILENCE_RMS_THRESHOLD = 0.009;
const PAUSE_SILENCE_FRAMES = 2;

export class ContinuousAudioRecorder {
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private groqInterval: ReturnType<typeof setInterval> | null = null;
  private recognition: any = null;
  private usingNativeSpeech = false;

  private sampleBuffer: number[] = [];
  private silenceFrameCount = 0;
  private hasSpokenInChunk = false;
  private hasSpokenInMediaChunk = false;
  private isRecordingState = false;

  private onChunk: AudioChunkCallback;
  private onLevel?: AudioLevelCallback;
  private onLiveSpeech?: LiveSpeechCallback;

  constructor(
    onChunk: AudioChunkCallback,
    onLevel?: AudioLevelCallback,
    onLiveSpeech?: LiveSpeechCallback
  ) {
    this.onChunk = onChunk;
    this.onLevel = onLevel;
    this.onLiveSpeech = onLiveSpeech;
  }

  public async start(): Promise<void> {
    if (this.isRecordingState) return;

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

    const groqKey = getStoredGroqKey();
    const useGroqTurbo = Boolean(groqKey && navigator.onLine !== false);

    if (useGroqTurbo) {
      this.startGroqMediaRecorder(this.stream, groqKey);
    } else if (this.onLiveSpeech) {
      this.startNativeSpeechRecognition();
    }

    this.processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!this.isRecordingState) return;

      const inputChannel = event.inputBuffer.getChannelData(0);
      const instantRms = this.calculateRMS(inputChannel);

      if (instantRms >= SILENCE_RMS_THRESHOLD) {
        this.hasSpokenInMediaChunk = true;
      }

      if (this.onLevel) {
        this.onLevel(Math.min(1, instantRms * 6));
      }

      // If Groq Whisper or native SpeechRecognition is actively handling transcription, skip local WASM queue
      if (useGroqTurbo || this.usingNativeSpeech) {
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
  }

  /**
   * High-accuracy Bavarian & Technical German transcription via Groq whisper-large-v3-turbo
   */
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

        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunks.push(e.data);
          }
        };

        recorder.onstop = async () => {
          if (!this.hasSpokenInMediaChunk || chunks.length === 0) return;
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size < 1200) return;

          try {
            if (this.onLiveSpeech) {
              this.onLiveSpeech('Transcribing Bavarian / Technical German...', false);
            }
            const text = await transcribeWithGroqWhisper(blob, groqKey);
            if (text && this.onLiveSpeech) {
              this.onLiveSpeech(text, true);
            } else if (this.onLiveSpeech) {
              this.onLiveSpeech('', false);
            }
          } catch (err) {
            console.warn('[Groq Whisper] Falling back:', err);
            if (this.onLiveSpeech) this.onLiveSpeech('', false);
          }
        };

        recorder.start();
        this.mediaRecorder = recorder;
      };

      startCycle();
      this.groqInterval = setInterval(() => {
        if (!this.isRecordingState) return;
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
          this.mediaRecorder.stop();
        }
        startCycle();
      }, 3600);
    } catch {
      // If MediaRecorder fails, fall back to native SpeechRecognition
      this.startNativeSpeechRecognition();
    }
  }

  private startNativeSpeechRecognition(): void {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      this.usingNativeSpeech = false;
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'de-DE';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        this.usingNativeSpeech = true;
      };

      recognition.onresult = (event: any) => {
        if (!this.onLiveSpeech) return;
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript?.trim() || '';
          if (!transcript) continue;

          if (result.isFinal) {
            this.onLiveSpeech(transcript, true);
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
        // 'no-speech' and 'aborted' are normal during lecture pauses; keep native speech active so onend restarts it
        if (errType === 'no-speech' || errType === 'aborted') {
          return;
        }
        // For network, permission, or hardware conflict errors, fall back to local audio chunk processing
        console.warn('[SpeechRecognition] Falling back to PCM due to:', errType);
        this.usingNativeSpeech = false;
      };

      recognition.onend = () => {
        if (this.isRecordingState && this.usingNativeSpeech) {
          setTimeout(() => {
            if (!this.isRecordingState || !this.usingNativeSpeech) return;
            try {
              recognition.start();
            } catch {
              this.usingNativeSpeech = false;
            }
          }, 120);
        }
      };

      recognition.start();
      this.recognition = recognition;
      this.usingNativeSpeech = true;
    } catch {
      this.usingNativeSpeech = false;
    }
  }

  public stop(): void {
    this.isRecordingState = false;

    if (this.groqInterval) {
      clearInterval(this.groqInterval);
      this.groqInterval = null;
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

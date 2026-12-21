import { Card as FSRSCard, Rating } from 'ts-fsrs';

export type ReviewGrade =
  | Rating.Again
  | Rating.Hard
  | Rating.Good
  | Rating.Easy;

export interface VocabFlashcard extends FSRSCard {
  id?: number;
  syncId?: string;
  updatedAt?: number;
  targetWord: string;
  translatedWord: string;
  originalSentence: string;
  translatedSentence: string;
  frontCloze: string;
  backAnswer: string;
  createdAt: Date;
}

export interface SentenceBlock {
  sentenceId: string;
  rawText: string;
  translatedText?: string;
  timestamp?: number;
  words: string[];
}

export interface TranscriptSegment {
  chunkId: string;
  timestamp: number;
  sentences: SentenceBlock[];
}

export interface LectureTranscriptEntry {
  timestamp: number;
  timeLabel: string;
  german: string;
  english: string;
}

export interface LectureSummary {
  title: string;
  overview: string;
  keyPoints: string[];
  actionItems: string[];
  keyTerms: Array<{ term: string; meaning: string }>;
  generatedAt: Date;
  source: 'ai' | 'local';
  fallbackReason?: string;
}

export interface SavedLecture {
  id?: number;
  syncId?: string;
  updatedAt?: number;
  title: string;
  folder?: string;
  shareId?: string;
  createdAt: Date;
  durationSeconds: number;
  entries: LectureTranscriptEntry[];
  summary?: LectureSummary;
}

import Dexie, { type Table } from 'dexie';
import { createEmptyCard, fsrs, Rating, State } from 'ts-fsrs';
import {
  VocabFlashcard,
  ReviewGrade,
  SavedLecture,
  LectureSummary
} from '../types/flashcard';
import { ClozePayload } from '../types/worker';

function generateSyncId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sync-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export class VocabDatabase extends Dexie {
  flashcards!: Table<VocabFlashcard, number>;
  lectures!: Table<SavedLecture, number>;

  constructor() {
    super('OfflineVocabDatabase');
    this.version(1).stores({
      flashcards: '++id, due, state, targetWord, createdAt'
    });
    this.version(2).stores({
      flashcards: '++id, due, state, targetWord, createdAt',
      lectures: '++id, createdAt, title'
    });
    this.version(3).stores({
      flashcards: '++id, syncId, due, state, targetWord, createdAt, updatedAt',
      lectures: '++id, syncId, createdAt, title, updatedAt'
    });
    this.version(4).stores({
      flashcards: '++id, syncId, due, state, targetWord, createdAt, updatedAt',
      lectures: '++id, syncId, createdAt, title, folder, updatedAt'
    });
  }
}

export const db = new VocabDatabase();
const scheduler = fsrs();

export async function saveNewFlashcard(payload: ClozePayload): Promise<VocabFlashcard> {
  const now = new Date();
  const baseCard = createEmptyCard(now);

  const newCard: VocabFlashcard = {
    ...baseCard,
    syncId: generateSyncId(),
    updatedAt: now.getTime(),
    targetWord: payload.targetWord,
    translatedWord: payload.translatedWord,
    originalSentence: payload.originalSentence,
    translatedSentence: payload.translatedSentence,
    frontCloze: payload.frontCloze,
    backAnswer: payload.backAnswer,
    createdAt: now
  };

  const id = await db.flashcards.add(newCard);
  return { ...newCard, id };
}

export async function gradeFlashcard(
  card: VocabFlashcard,
  grade: ReviewGrade
): Promise<VocabFlashcard> {
  if (!card.id) {
    throw new Error('Cannot grade a flashcard without a valid database ID.');
  }

  const now = new Date();
  const schedulingCards = scheduler.repeat(card, now);
  const updatedFSRSCard = schedulingCards[grade].card;

  const updatedRecord: VocabFlashcard = {
    ...card,
    ...updatedFSRSCard,
    syncId: card.syncId || generateSyncId(),
    updatedAt: now.getTime()
  };

  await db.flashcards.put(updatedRecord);
  return updatedRecord;
}

export function getNextIntervalPreviews(card: VocabFlashcard): Record<ReviewGrade, string> {
  const now = new Date();
  const preview = scheduler.repeat(card, now);

  const formatDiff = (due: Date): string => {
    const diffMinutes = Math.max(1, Math.round((due.getTime() - now.getTime()) / 60000));
    if (diffMinutes < 60) return `${diffMinutes}m`;
    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h`;
    const diffDays = Math.round(diffHours / 24);
    return `${diffDays}d`;
  };

  return {
    [Rating.Again]: formatDiff(preview[Rating.Again].card.due),
    [Rating.Hard]: formatDiff(preview[Rating.Hard].card.due),
    [Rating.Good]: formatDiff(preview[Rating.Good].card.due),
    [Rating.Easy]: formatDiff(preview[Rating.Easy].card.due)
  };
}

export function categorizeCards(cards: VocabFlashcard[]) {
  const now = new Date();
  const dueCards = cards.filter((c) => new Date(c.due) <= now);

  return {
    dueCards,
    newCount: dueCards.filter((c) => c.state === State.New).length,
    learningCount: dueCards.filter(
      (c) => c.state === State.Learning || c.state === State.Relearning
    ).length,
    reviewCount: dueCards.filter((c) => c.state === State.Review).length,
    totalSaved: cards.length
  };
}

// ── Saved Lecture Transcripts & Summaries ────────────────────────────────────

export async function saveLectureRecord(
  lecture: Omit<SavedLecture, 'id'>
): Promise<SavedLecture> {
  const record: Omit<SavedLecture, 'id'> = {
    ...lecture,
    syncId: lecture.syncId || generateSyncId(),
    updatedAt: Date.now()
  };
  const id = await db.lectures.add(record);
  return { ...record, id };
}

export async function updateLectureSummary(
  lectureId: number,
  summary: LectureSummary
): Promise<SavedLecture | undefined> {
  const updatedAt = Date.now();
  await db.lectures.update(lectureId, {
    title: summary.title || undefined,
    summary,
    updatedAt
  });
  return await db.lectures.get(lectureId);
}

export async function updateLectureFolder(
  lectureId: number,
  folder: string
): Promise<SavedLecture | undefined> {
  const trimmed = folder.trim();
  const updatedAt = Date.now();
  await db.lectures.update(lectureId, {
    folder: trimmed || undefined,
    updatedAt
  });
  return await db.lectures.get(lectureId);
}

export async function updateLectureShareId(
  lectureId: number,
  shareId: string
): Promise<SavedLecture | undefined> {
  const updatedAt = Date.now();
  await db.lectures.update(lectureId, {
    shareId,
    updatedAt
  });
  return await db.lectures.get(lectureId);
}

export async function deleteLectureRecord(lectureId: number): Promise<string | undefined> {
  const existing = await db.lectures.get(lectureId);
  await db.lectures.delete(lectureId);
  return existing?.syncId;
}

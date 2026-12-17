import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  saveNewFlashcard,
  gradeFlashcard,
  categorizeCards
} from '../db/database';
import {
  pushFlashcardToCloud,
  deleteFlashcardFromCloud
} from '../services/cloudSyncService';
import { VocabFlashcard, ReviewGrade } from '../types/flashcard';
import { ClozePayload } from '../types/worker';

export function useFSRSDeck(userId?: string | null) {
  const allCards = useLiveQuery(() => db.flashcards.orderBy('due').toArray(), []) || [];

  const stats = categorizeCards(allCards);

  const addCard = async (payload: ClozePayload) => {
    const saved = await saveNewFlashcard(payload);
    if (userId) {
      void pushFlashcardToCloud(userId, saved);
    }
  };

  const submitGrade = async (card: VocabFlashcard, grade: ReviewGrade) => {
    const updated = await gradeFlashcard(card, grade);
    if (userId) {
      void pushFlashcardToCloud(userId, updated);
    }
    return updated;
  };

  const deleteCard = async (id?: number) => {
    if (!id) return;
    const existing = await db.flashcards.get(id);
    await db.flashcards.delete(id);
    if (userId && existing?.syncId) {
      void deleteFlashcardFromCloud(userId, existing.syncId);
    }
  };

  return {
    allCards,
    dueCards: stats.dueCards,
    newCount: stats.newCount,
    learningCount: stats.learningCount,
    reviewCount: stats.reviewCount,
    totalSaved: stats.totalSaved,
    addCard,
    submitGrade,
    deleteCard
  };
}

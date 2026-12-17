import { supabase } from './authService';
import { db } from '../db/database';
import { SavedLecture, VocabFlashcard } from '../types/flashcard';

function ensureSyncId(existing?: string): string {
  if (existing) return existing;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sync-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function serializeFlashcard(card: VocabFlashcard): Record<string, unknown> {
  return {
    ...card,
    due: card.due instanceof Date ? card.due.toISOString() : card.due,
    last_review:
      card.last_review instanceof Date ? card.last_review.toISOString() : card.last_review,
    createdAt: card.createdAt instanceof Date ? card.createdAt.toISOString() : card.createdAt
  };
}

function deserializeFlashcard(
  syncId: string,
  payload: Record<string, any>,
  updatedAtMs: number
): Omit<VocabFlashcard, 'id'> {
  const { id: _ignored, ...rest } = payload;
  return {
    ...(rest as Omit<VocabFlashcard, 'id'>),
    syncId,
    updatedAt: updatedAtMs,
    due: new Date(rest.due || Date.now()),
    last_review: rest.last_review ? new Date(rest.last_review) : undefined,
    createdAt: new Date(rest.createdAt || Date.now())
  };
}

function serializeLecture(lecture: SavedLecture): Record<string, unknown> {
  return {
    ...lecture,
    createdAt:
      lecture.createdAt instanceof Date ? lecture.createdAt.toISOString() : lecture.createdAt,
    summary: lecture.summary
      ? {
          ...lecture.summary,
          generatedAt:
            lecture.summary.generatedAt instanceof Date
              ? lecture.summary.generatedAt.toISOString()
              : lecture.summary.generatedAt
        }
      : undefined
  };
}

function deserializeLecture(
  syncId: string,
  payload: Record<string, any>,
  updatedAtMs: number
): Omit<SavedLecture, 'id'> {
  const { id: _ignored, ...rest } = payload;
  return {
    ...(rest as Omit<SavedLecture, 'id'>),
    syncId,
    updatedAt: updatedAtMs,
    createdAt: new Date(rest.createdAt || Date.now()),
    summary: rest.summary
      ? {
          ...rest.summary,
          generatedAt: new Date(rest.summary.generatedAt || Date.now())
        }
      : undefined
  };
}

export async function pushFlashcardToCloud(
  userId: string,
  card: VocabFlashcard
): Promise<void> {
  if (!supabase || !userId || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return;
  }
  const syncId = ensureSyncId(card.syncId);
  const updatedAt = card.updatedAt || Date.now();
  try {
    await supabase.from('user_flashcards').upsert(
      {
        user_id: userId,
        sync_id: syncId,
        payload: serializeFlashcard({ ...card, syncId, updatedAt }),
        updated_at: new Date(updatedAt).toISOString()
      },
      { onConflict: 'user_id,sync_id' }
    );
  } catch {
    // Offline or table not created yet — silently skip
  }
}

export async function deleteFlashcardFromCloud(
  userId: string,
  syncId?: string
): Promise<void> {
  if (!supabase || !userId || !syncId) return;
  try {
    await supabase
      .from('user_flashcards')
      .delete()
      .eq('user_id', userId)
      .eq('sync_id', syncId);
  } catch {
    // Ignore offline delete errors
  }
}

export async function pushLectureToCloud(
  userId: string,
  lecture: SavedLecture
): Promise<void> {
  if (!supabase || !userId || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return;
  }
  const syncId = ensureSyncId(lecture.syncId);
  const updatedAt = lecture.updatedAt || Date.now();
  try {
    await supabase.from('user_lectures').upsert(
      {
        user_id: userId,
        sync_id: syncId,
        title: lecture.summary?.title || lecture.title,
        payload: serializeLecture({ ...lecture, syncId, updatedAt }),
        updated_at: new Date(updatedAt).toISOString()
      },
      { onConflict: 'user_id,sync_id' }
    );
  } catch {
    // Offline or table not created yet — silently skip
  }
}

export async function deleteLectureFromCloud(
  userId: string,
  syncId?: string
): Promise<void> {
  if (!supabase || !userId || !syncId) return;
  try {
    await supabase
      .from('user_lectures')
      .delete()
      .eq('user_id', userId)
      .eq('sync_id', syncId);
  } catch {
    // Ignore offline delete errors
  }
}

/**
 * Two-way merge between local IndexedDB (Dexie) and Supabase Postgres
 * so flashcards and saved lectures stay synced across phone, tablet, and laptop.
 */
export async function syncAllWithCloud(userId: string): Promise<void> {
  if (!supabase || !userId || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return;
  }

  try {
    // 1. Sync Flashcards
    const localCards = await db.flashcards.toArray();
    for (const c of localCards) {
      if (!c.syncId && c.id) {
        c.syncId = ensureSyncId();
        c.updatedAt = c.updatedAt || Date.now();
        await db.flashcards.update(c.id, { syncId: c.syncId, updatedAt: c.updatedAt });
      }
    }

    const { data: remoteCards, error: cardsErr } = await supabase
      .from('user_flashcards')
      .select('sync_id, payload, updated_at')
      .eq('user_id', userId);

    if (!cardsErr && Array.isArray(remoteCards)) {
      const localBySyncId = new Map<string, VocabFlashcard>();
      for (const c of localCards) {
        if (c.syncId) localBySyncId.set(c.syncId, c);
      }

      const remoteBySyncId = new Map<string, { payload: any; updatedAt: number }>();
      for (const r of remoteCards) {
        const remoteMs = new Date(r.updated_at).getTime() || 0;
        remoteBySyncId.set(r.sync_id, { payload: r.payload, updatedAt: remoteMs });

        const local = localBySyncId.get(r.sync_id);
        if (!local) {
          await db.flashcards.add(deserializeFlashcard(r.sync_id, r.payload, remoteMs));
        } else if (remoteMs > (local.updatedAt || 0) && local.id) {
          await db.flashcards.put({
            ...deserializeFlashcard(r.sync_id, r.payload, remoteMs),
            id: local.id
          });
        }
      }

      // Push local-only or newer local flashcards to Supabase
      for (const c of localCards) {
        if (!c.syncId) continue;
        const remote = remoteBySyncId.get(c.syncId);
        if (!remote || (c.updatedAt || 0) > remote.updatedAt) {
          await pushFlashcardToCloud(userId, c);
        }
      }
    }

    // 2. Sync Lectures
    const localLectures = await db.lectures.toArray();
    for (const l of localLectures) {
      if (!l.syncId && l.id) {
        l.syncId = ensureSyncId();
        l.updatedAt = l.updatedAt || Date.now();
        await db.lectures.update(l.id, { syncId: l.syncId, updatedAt: l.updatedAt });
      }
    }

    const { data: remoteLectures, error: lecturesErr } = await supabase
      .from('user_lectures')
      .select('sync_id, payload, updated_at')
      .eq('user_id', userId);

    if (!lecturesErr && Array.isArray(remoteLectures)) {
      const localBySyncId = new Map<string, SavedLecture>();
      for (const l of localLectures) {
        if (l.syncId) localBySyncId.set(l.syncId, l);
      }

      const remoteBySyncId = new Map<string, { payload: any; updatedAt: number }>();
      for (const r of remoteLectures) {
        const remoteMs = new Date(r.updated_at).getTime() || 0;
        remoteBySyncId.set(r.sync_id, { payload: r.payload, updatedAt: remoteMs });

        const local = localBySyncId.get(r.sync_id);
        if (!local) {
          await db.lectures.add(deserializeLecture(r.sync_id, r.payload, remoteMs));
        } else if (remoteMs > (local.updatedAt || 0) && local.id) {
          await db.lectures.put({
            ...deserializeLecture(r.sync_id, r.payload, remoteMs),
            id: local.id
          });
        }
      }

      // Push local-only or newer local lectures to Supabase
      for (const l of localLectures) {
        if (!l.syncId) continue;
        const remote = remoteBySyncId.get(l.syncId);
        if (!remote || (l.updatedAt || 0) > remote.updatedAt) {
          await pushLectureToCloud(userId, l);
        }
      }
    }
  } catch {
    // Non-blocking sync
  }
}

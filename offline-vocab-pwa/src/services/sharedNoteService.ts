import { supabase, type AuthUser } from './authService';
import { SavedLecture } from '../types/flashcard';

export interface SharedLectureRecord {
  shareId: string;
  ownerName: string;
  lecture: Omit<SavedLecture, 'id'>;
  createdAt: Date;
}

function generateShareId(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let id = '';
  for (let i = 0; i < bytes.length; i++) {
    id += chars[bytes[i] % chars.length];
  }
  return id;
}

function getDisplayName(user: AuthUser): string {
  const metaName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'A klar student';
  return String(metaName).trim();
}

function serializeSharedPayload(lecture: SavedLecture): Record<string, unknown> {
  return {
    title: lecture.summary?.title || lecture.title,
    folder: lecture.folder,
    createdAt:
      lecture.createdAt instanceof Date ? lecture.createdAt.toISOString() : lecture.createdAt,
    durationSeconds: lecture.durationSeconds,
    entries: lecture.entries,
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

/**
 * Publishes or updates a public share link for a saved lecture in Supabase (`shared_lectures`).
 */
export async function publishSharedLecture(
  user: AuthUser,
  lecture: SavedLecture
): Promise<{ shareId?: string; url?: string; error?: string }> {
  if (!supabase) {
    return { error: 'Cloud sharing is not configured yet.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { error: 'Connect to the internet to create a shareable link.' };
  }

  const shareId = lecture.shareId || generateShareId();
  const title = lecture.summary?.title || lecture.title;
  const payload = serializeSharedPayload(lecture);

  try {
    const { error } = await supabase.from('shared_lectures').upsert(
      {
        share_id: shareId,
        owner_id: user.id,
        owner_name: getDisplayName(user),
        title,
        payload,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'share_id' }
    );

    if (error) {
      return {
        error:
          error.code === '42P01'
            ? 'Run the updated supabase-sync-schema.sql in Supabase SQL Editor first.'
            : error.message
      };
    }

    const url = `${window.location.origin}/?note=${encodeURIComponent(shareId)}`;
    return { shareId, url };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Could not publish shared note.'
    };
  }
}

/**
 * Fetches a publicly shared lecture by its short `shareId` (works for both guests and signed-in users).
 */
export async function fetchSharedLecture(
  shareId: string
): Promise<{ record?: SharedLectureRecord; error?: string }> {
  if (!supabase) {
    return { error: 'Cloud sharing is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('shared_lectures')
      .select('share_id, owner_name, title, payload, created_at')
      .eq('share_id', shareId.trim())
      .maybeSingle();

    if (error) {
      return { error: error.message };
    }
    if (!data) {
      return { error: 'This shared lecture note could not be found or was removed.' };
    }

    const p = (data.payload || {}) as Record<string, any>;
    const lecture: Omit<SavedLecture, 'id'> = {
      title: String(p.title || data.title || 'Shared Lecture'),
      folder: p.folder ? String(p.folder) : undefined,
      shareId: data.share_id,
      createdAt: new Date(p.createdAt || data.created_at || Date.now()),
      durationSeconds: Number(p.durationSeconds) || 60,
      entries: Array.isArray(p.entries) ? p.entries : [],
      summary: p.summary
        ? {
            ...p.summary,
            generatedAt: new Date(p.summary.generatedAt || Date.now())
          }
        : undefined
    };

    return {
      record: {
        shareId: data.share_id,
        ownerName: String(data.owner_name || 'A klar student'),
        lecture,
        createdAt: new Date(data.created_at || Date.now())
      }
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Failed to load shared lecture.'
    };
  }
}

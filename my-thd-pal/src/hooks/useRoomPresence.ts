import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export const GLOBAL_PRESENCE_CHANNEL = 'studyroom-global-presence';

export interface RoomPresencePayload {
  userId: string;
  roomId: string;
  roomSlug: string;
  courseTag: string | null;
  cycleAnchorMs: number;
}

export interface RoomPresenceStats {
  participantCount: number;
  courseTags: string[];
  cycleAnchorMs: number | null;
}

function extractPayloads(
  state: Record<string, unknown[]>,
): RoomPresencePayload[] {
  const result: RoomPresencePayload[] = [];
  for (const entries of Object.values(state)) {
    for (const raw of entries) {
      const entry = raw as Partial<RoomPresencePayload>;
      if (entry && typeof entry.userId === 'string' && typeof entry.roomId === 'string') {
        result.push({
          userId: entry.userId,
          roomId: entry.roomId,
          roomSlug: entry.roomSlug ?? '',
          courseTag: entry.courseTag ?? null,
          cycleAnchorMs:
            typeof entry.cycleAnchorMs === 'number' && Number.isFinite(entry.cycleAnchorMs)
              ? entry.cycleAnchorMs
              : Date.now(),
        });
      }
    }
  }
  return result;
}

/**
 * Subscribes (read-only) to Supabase Realtime Presence across all study rooms.
 * Automatically removes disconnected/closed-tab users within seconds so lobby
 * participant counts, active course tags, and Pomodoro timers stay 100% live.
 */
export function useLobbyPresence() {
  const [statsByRoomId, setStatsByRoomId] = useState<Map<string, RoomPresenceStats>>(
    () => new Map(),
  );
  const [totalOnline, setTotalOnline] = useState(0);

  useEffect(() => {
    const channel = supabase.channel(GLOBAL_PRESENCE_CHANNEL);

    const recompute = () => {
      const payloads = extractPayloads(channel.presenceState());
      const allUsers = new Set<string>();
      const byRoom = new Map<
        string,
        { users: Set<string>; tags: Map<string, string>; earliestAnchor: number | null }
      >();

      for (const p of payloads) {
        allUsers.add(p.userId);
        let bucket = byRoom.get(p.roomId);
        if (!bucket) {
          bucket = { users: new Set(), tags: new Map(), earliestAnchor: null };
          byRoom.set(p.roomId, bucket);
        }
        bucket.users.add(p.userId);

        const tag = p.courseTag?.trim();
        if (tag && !bucket.tags.has(tag.toLowerCase())) {
          bucket.tags.set(tag.toLowerCase(), tag);
        }

        if (
          bucket.earliestAnchor === null ||
          p.cycleAnchorMs < bucket.earliestAnchor
        ) {
          bucket.earliestAnchor = p.cycleAnchorMs;
        }
      }

      const nextMap = new Map<string, RoomPresenceStats>();
      for (const [roomId, bucket] of byRoom.entries()) {
        nextMap.set(roomId, {
          participantCount: bucket.users.size,
          courseTags: Array.from(bucket.tags.values()),
          cycleAnchorMs: bucket.earliestAnchor,
        });
      }

      setStatsByRoomId(nextMap);
      setTotalOnline(allUsers.size);
    };

    channel
      .on('presence', { event: 'sync' }, recompute)
      .on('presence', { event: 'join' }, recompute)
      .on('presence', { event: 'leave' }, recompute)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  return { statsByRoomId, totalOnline };
}

interface UseRoomPresenceTrackOptions {
  roomId: string | null;
  roomSlug: string | null;
  userId: string | null;
  courseTag: string | null;
  serverClockOffsetMs: number;
  enabled: boolean;
}

/**
 * Tracks the current student's live presence in a study room and synchronizes a
 * single canonical Pomodoro `cycleAnchorMs` across every participant in that room.
 *
 * - First student in an empty room starts a fresh cycle (`now + serverClockOffsetMs`).
 * - Subsequent students adopt the room's existing `cycleAnchorMs` and persist it in
 *   their own presence payload, so even if the first student leaves, the timer never jumps.
 */
export function useRoomPresenceTrack({
  roomId,
  roomSlug,
  userId,
  courseTag,
  serverClockOffsetMs,
  enabled,
}: UseRoomPresenceTrackOptions) {
  const [syncedCycleAnchorMs, setSyncedCycleAnchorMs] = useState<number | null>(null);
  const [liveCount, setLiveCount] = useState<number>(1);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const anchorRef = useRef<number | null>(null);
  const subscribedRef = useRef(false);
  const courseTagRef = useRef(courseTag);
  const clockOffsetRef = useRef(serverClockOffsetMs);

  useEffect(() => {
    courseTagRef.current = courseTag;
  }, [courseTag]);

  useEffect(() => {
    clockOffsetRef.current = serverClockOffsetMs;
  }, [serverClockOffsetMs]);

  // Re-track when courseTag changes while already inside the room
  useEffect(() => {
    if (
      !subscribedRef.current ||
      !channelRef.current ||
      !roomId ||
      !roomSlug ||
      !userId ||
      anchorRef.current === null
    ) {
      return;
    }

    void channelRef.current.track({
      userId,
      roomId,
      roomSlug,
      courseTag: courseTag || null,
      cycleAnchorMs: anchorRef.current,
    } satisfies RoomPresencePayload);
  }, [courseTag, roomId, roomSlug, userId]);

  useEffect(() => {
    if (!enabled || !roomId || !roomSlug || !userId) return;

    anchorRef.current = null;
    subscribedRef.current = false;

    const channel = supabase.channel(GLOBAL_PRESENCE_CHANNEL, {
      config: {
        presence: { key: `${roomId}:${userId}` },
      },
    });
    channelRef.current = channel;

    const syncFromRoom = () => {
      const payloads = extractPayloads(channel.presenceState()).filter(
        (p) => p.roomId === roomId,
      );

      const distinctUsers = new Set(payloads.map((p) => p.userId));
      setLiveCount(Math.max(1, distinctUsers.size));

      // Canonical anchor = earliest cycleAnchorMs among everyone currently in this room
      let earliest: number | null = null;
      for (const p of payloads) {
        if (earliest === null || p.cycleAnchorMs < earliest) {
          earliest = p.cycleAnchorMs;
        }
      }

      if (earliest !== null && earliest !== anchorRef.current) {
        anchorRef.current = earliest;
        setSyncedCycleAnchorMs(earliest);

        // Adopt the canonical anchor in our own presence payload so if the
        // earliest joiner leaves later, the remaining students keep the exact timer.
        if (subscribedRef.current) {
          void channel.track({
            userId,
            roomId,
            roomSlug,
            courseTag: courseTagRef.current || null,
            cycleAnchorMs: earliest,
          } satisfies RoomPresencePayload);
        }
      }
    };

    channel
      .on('presence', { event: 'sync' }, syncFromRoom)
      .on('presence', { event: 'join' }, syncFromRoom)
      .on('presence', { event: 'leave' }, syncFromRoom)
      .subscribe(async (status) => {
        if (status !== 'SUBSCRIBED') return;
        subscribedRef.current = true;

        // Check if someone is already in this room before picking our initial anchor
        const existing = extractPayloads(channel.presenceState()).filter(
          (p) => p.roomId === roomId,
        );
        let initialAnchor = Date.now() + clockOffsetRef.current;
        for (const p of existing) {
          if (p.cycleAnchorMs < initialAnchor) {
            initialAnchor = p.cycleAnchorMs;
          }
        }

        anchorRef.current = initialAnchor;
        setSyncedCycleAnchorMs(initialAnchor);

        await channel.track({
          userId,
          roomId,
          roomSlug,
          courseTag: courseTagRef.current || null,
          cycleAnchorMs: initialAnchor,
        } satisfies RoomPresencePayload);
      });

    return () => {
      subscribedRef.current = false;
      channelRef.current = null;
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, [enabled, roomId, roomSlug, userId]);

  return { syncedCycleAnchorMs, presenceLiveCount: liveCount };
}

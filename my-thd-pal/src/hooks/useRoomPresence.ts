import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export const GLOBAL_PRESENCE_CHANNEL = 'studyroom-global-presence';

export interface RoomPresencePayload {
  userId: string;
  roomId: string;
  roomSlug: string;
  courseTag: string | null;
  cycleAnchorMs: number;
  cycleVersion: number;
  resetRequested: boolean;
}

export interface RoomPresenceStats {
  participantCount: number;
  courseTags: string[];
  cycleAnchorMs: number | null;
}

function extractPayloads(state: Record<string, unknown[]>): RoomPresencePayload[] {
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
          cycleVersion:
            typeof entry.cycleVersion === 'number' && Number.isFinite(entry.cycleVersion)
              ? entry.cycleVersion
              : 0,
          resetRequested: Boolean(entry.resetRequested),
        });
      }
    }
  }
  return result;
}

function resolveCanonicalCycle(payloads: RoomPresencePayload[]): {
  cycleVersion: number;
  cycleAnchorMs: number | null;
} {
  let maxVersion = -1;
  let anchorForMaxVersion: number | null = null;

  for (const p of payloads) {
    if (p.cycleVersion > maxVersion) {
      maxVersion = p.cycleVersion;
      anchorForMaxVersion = p.cycleAnchorMs;
    } else if (
      p.cycleVersion === maxVersion &&
      (anchorForMaxVersion === null || p.cycleAnchorMs < anchorForMaxVersion)
    ) {
      anchorForMaxVersion = p.cycleAnchorMs;
    }
  }

  return {
    cycleVersion: Math.max(0, maxVersion),
    cycleAnchorMs: anchorForMaxVersion,
  };
}

/* ============================================================================
   Single Shared Presence Channel Manager
   ----------------------------------------------------------------------------
   `@supabase/realtime-js` deduplicates `supabase.channel(topic)` by topic name
   and throws if `.on('presence', ...)` is registered on an already-joined
   channel. Keeping one persistent shared channel across LobbyPage, LandingPage,
   RoomInvitePreview, and backgrounded/PiP RoomPage prevents duplicate `.on()`
   crashes and premature `removeChannel()` teardown during route transitions.
   ============================================================================ */

type PresenceSubscriber = (payloads: RoomPresencePayload[], isSubscribed: boolean) => void;

let sharedChannel: ReturnType<typeof supabase.channel> | null = null;
let sharedSubscribed = false;
let latestPayloads: RoomPresencePayload[] = [];
let activeLocalTrack: RoomPresencePayload | null = null;
let pendingUntrackUserId: string | null = null;
const subscribers = new Set<PresenceSubscriber>();

function getEffectivePayloads(): RoomPresencePayload[] {
  let list = latestPayloads;

  // Optimistically hide a local user whose untrack is in-flight
  if (pendingUntrackUserId && !activeLocalTrack) {
    list = list.filter((p) => p.userId !== pendingUntrackUserId);
  }

  // Ensure the active local track is immediately reflected even before server echo
  if (activeLocalTrack) {
    const local = activeLocalTrack;
    const filtered = list.filter((p) => p.userId !== local.userId);
    filtered.push(local);
    return filtered;
  }

  return list;
}

function broadcastToSubscribers() {
  const snapshot = getEffectivePayloads();
  for (const listener of subscribers) {
    listener(snapshot, sharedSubscribed);
  }
}

function ensureSharedPresenceChannel() {
  if (sharedChannel) return sharedChannel;

  const channel = supabase.channel(GLOBAL_PRESENCE_CHANNEL);
  sharedChannel = channel;

  const handlePresenceEvent = () => {
    if (sharedChannel !== channel) return;
    latestPayloads = extractPayloads(channel.presenceState());
    if (
      pendingUntrackUserId &&
      !latestPayloads.some((p) => p.userId === pendingUntrackUserId)
    ) {
      pendingUntrackUserId = null;
    }
    broadcastToSubscribers();
  };

  channel
    .on('presence', { event: 'sync' }, handlePresenceEvent)
    .on('presence', { event: 'join' }, handlePresenceEvent)
    .on('presence', { event: 'leave' }, handlePresenceEvent)
    .subscribe((status) => {
      if (sharedChannel !== channel) return;

      if (status === 'SUBSCRIBED') {
        sharedSubscribed = true;
        latestPayloads = extractPayloads(channel.presenceState());
        if (activeLocalTrack) {
          void channel.track(activeLocalTrack);
        }
        broadcastToSubscribers();
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        sharedSubscribed = false;
        broadcastToSubscribers();
      }
    });

  return channel;
}

function subscribeSharedPresence(listener: PresenceSubscriber): () => void {
  subscribers.add(listener);
  ensureSharedPresenceChannel();
  listener(getEffectivePayloads(), sharedSubscribed);
  return () => {
    subscribers.delete(listener);
  };
}

function setSharedTrackedPresence(payload: RoomPresencePayload) {
  pendingUntrackUserId = null;
  activeLocalTrack = payload;
  const channel = ensureSharedPresenceChannel();
  if (sharedSubscribed) {
    void channel.track(payload);
  }
  broadcastToSubscribers();
}

function clearSharedTrackedPresence(roomId: string, userId: string) {
  if (!activeLocalTrack || activeLocalTrack.roomId !== roomId) return;
  activeLocalTrack = null;
  pendingUntrackUserId = userId;
  broadcastToSubscribers();

  // Defer untrack by one microtask so room-to-room switches overwrite via track()
  // without a trailing untrack() wiping out the new room's presence.
  queueMicrotask(() => {
    if (!activeLocalTrack && sharedChannel && sharedSubscribed) {
      void sharedChannel.untrack();
    }
  });
}

/**
 * Subscribes (read-only) to Supabase Realtime Presence across all study rooms.
 * Safe to mount alongside an active or backgrounded/PiP RoomPage.
 */
export function useLobbyPresence() {
  const [statsByRoomId, setStatsByRoomId] = useState<Map<string, RoomPresenceStats>>(
    () => new Map(),
  );
  const [statsBySlug, setStatsBySlug] = useState<Map<string, RoomPresenceStats>>(
    () => new Map(),
  );
  const [totalOnline, setTotalOnline] = useState(0);

  useEffect(() => {
    return subscribeSharedPresence((payloads) => {
      const allUsers = new Set<string>();
      const byRoom = new Map<
        string,
        { slug: string; users: Set<string>; tags: Map<string, string>; list: RoomPresencePayload[] }
      >();

      for (const p of payloads) {
        allUsers.add(p.userId);
        let bucket = byRoom.get(p.roomId);
        if (!bucket) {
          bucket = { slug: p.roomSlug, users: new Set(), tags: new Map(), list: [] };
          byRoom.set(p.roomId, bucket);
        }
        bucket.users.add(p.userId);
        bucket.list.push(p);

        const tag = p.courseTag?.trim();
        if (tag && !bucket.tags.has(tag.toLowerCase())) {
          bucket.tags.set(tag.toLowerCase(), tag);
        }
      }

      const nextById = new Map<string, RoomPresenceStats>();
      const nextBySlug = new Map<string, RoomPresenceStats>();

      for (const [roomId, bucket] of byRoom.entries()) {
        const { cycleAnchorMs } = resolveCanonicalCycle(bucket.list);
        const stat: RoomPresenceStats = {
          participantCount: bucket.users.size,
          courseTags: Array.from(bucket.tags.values()),
          cycleAnchorMs,
        };
        nextById.set(roomId, stat);
        if (bucket.slug) {
          nextBySlug.set(bucket.slug, stat);
        }
      }

      setStatsByRoomId(nextById);
      setStatsBySlug(nextBySlug);
      setTotalOnline(allUsers.size);
    });
  }, []);

  return { statsByRoomId, statsBySlug, totalOnline };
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
 * Tracks the current student's live presence in a study room, synchronizes a
 * single canonical Pomodoro `cycleAnchorMs` across every participant, and
 * coordinates majority-vote Pomodoro timer resets (strictly > 50% of live users).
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
  const [resetVoteCount, setResetVoteCount] = useState<number>(0);
  const [hasVotedReset, setHasVotedReset] = useState<boolean>(false);
  const [breakoutCountsBySlug, setBreakoutCountsBySlug] = useState<
    Record<string, { count: number; tags: string[] }>
  >({});

  const anchorRef = useRef<number | null>(null);
  const versionRef = useRef<number>(0);
  const votedRef = useRef<boolean>(false);
  const initializedRef = useRef(false);
  const courseTagRef = useRef(courseTag);
  const clockOffsetRef = useRef(serverClockOffsetMs);

  useEffect(() => {
    courseTagRef.current = courseTag;
  }, [courseTag]);

  useEffect(() => {
    clockOffsetRef.current = serverClockOffsetMs;
  }, [serverClockOffsetMs]);

  const trackCurrentState = useCallback(() => {
    if (
      !initializedRef.current ||
      !enabled ||
      !roomId ||
      !roomSlug ||
      !userId ||
      anchorRef.current === null
    ) {
      return;
    }

    setSharedTrackedPresence({
      userId,
      roomId,
      roomSlug,
      courseTag: courseTagRef.current || null,
      cycleAnchorMs: anchorRef.current,
      cycleVersion: versionRef.current,
      resetRequested: votedRef.current,
    });
  }, [enabled, roomId, roomSlug, userId]);

  // Re-track when courseTag changes while already inside the room
  useEffect(() => {
    trackCurrentState();
  }, [courseTag, trackCurrentState]);

  const toggleResetVote = useCallback(() => {
    if (!initializedRef.current || anchorRef.current === null) return;
    const nextVoted = !votedRef.current;
    votedRef.current = nextVoted;
    setHasVotedReset(nextVoted);
    trackCurrentState();
  }, [trackCurrentState]);

  useEffect(() => {
    if (!enabled || !roomId || !roomSlug || !userId) return;

    anchorRef.current = null;
    versionRef.current = 0;
    votedRef.current = false;
    initializedRef.current = false;
    setHasVotedReset(false);
    setResetVoteCount(0);

    const unsubscribe = subscribeSharedPresence((allPayloads, isSubscribed) => {
      // Track live counts for breakout rooms so Pomodoro rooms show live breakout occupancy
      const breakoutMap: Record<string, { users: Set<string>; tags: Set<string> }> = {};
      for (const p of allPayloads) {
        if (p.roomSlug.startsWith('breakout-')) {
          if (!breakoutMap[p.roomSlug]) {
            breakoutMap[p.roomSlug] = { users: new Set(), tags: new Set() };
          }
          breakoutMap[p.roomSlug].users.add(p.userId);
          if (p.courseTag?.trim()) {
            breakoutMap[p.roomSlug].tags.add(p.courseTag.trim());
          }
        }
      }
      const nextBreakouts: Record<string, { count: number; tags: string[] }> = {};
      for (const [slugKey, data] of Object.entries(breakoutMap)) {
        nextBreakouts[slugKey] = {
          count: data.users.size,
          tags: Array.from(data.tags),
        };
      }
      setBreakoutCountsBySlug(nextBreakouts);

      if (!isSubscribed) return;

      // Initialize canonical room cycle on join once the shared channel is SUBSCRIBED
      if (!initializedRef.current) {
        initializedRef.current = true;
        const peersInRoom = allPayloads.filter(
          (p) => p.roomId === roomId && p.userId !== userId,
        );
        const { cycleVersion, cycleAnchorMs } = resolveCanonicalCycle(peersInRoom);
        const initialAnchor = cycleAnchorMs ?? Date.now() + clockOffsetRef.current;

        versionRef.current = cycleVersion;
        anchorRef.current = initialAnchor;
        setSyncedCycleAnchorMs(initialAnchor);

        setSharedTrackedPresence({
          userId,
          roomId,
          roomSlug,
          courseTag: courseTagRef.current || null,
          cycleAnchorMs: initialAnchor,
          cycleVersion,
          resetRequested: false,
        });
        return;
      }

      // Current room payloads
      const roomPayloads = allPayloads.filter((p) => p.roomId === roomId);
      const distinctUsers = new Set(roomPayloads.map((p) => p.userId));
      const totalUsers = Math.max(1, distinctUsers.size);
      setLiveCount(totalUsers);

      // Count distinct users requesting a Pomodoro reset for the current cycle version
      const voters = new Set(
        roomPayloads
          .filter((p) => p.resetRequested && p.cycleVersion === versionRef.current)
          .map((p) => p.userId),
      );
      const voteCount = voters.size;
      const needed = Math.floor(totalUsers / 2) + 1;
      setResetVoteCount(voteCount);

      // Check if another participant already bumped cycleVersion (majority reset executed)
      const { cycleVersion: remoteVersion, cycleAnchorMs: remoteAnchor } =
        resolveCanonicalCycle(roomPayloads);

      if (
        remoteAnchor !== null &&
        (remoteVersion > versionRef.current ||
          (remoteVersion === versionRef.current && remoteAnchor !== anchorRef.current))
      ) {
        const wasResetBump = remoteVersion > versionRef.current;
        versionRef.current = remoteVersion;
        anchorRef.current = remoteAnchor;
        setSyncedCycleAnchorMs(remoteAnchor);

        if (wasResetBump) {
          votedRef.current = false;
          setHasVotedReset(false);
        }

        setSharedTrackedPresence({
          userId,
          roomId,
          roomSlug,
          courseTag: courseTagRef.current || null,
          cycleAnchorMs: remoteAnchor,
          cycleVersion: remoteVersion,
          resetRequested: votedRef.current,
        });
        return;
      }

      // If strict majority (>50%) voted to reset, trigger a synchronized new cycle
      if (voteCount >= needed) {
        const nextVersion = versionRef.current + 1;
        const freshAnchor = Date.now() + clockOffsetRef.current;
        versionRef.current = nextVersion;
        anchorRef.current = freshAnchor;
        votedRef.current = false;
        setHasVotedReset(false);
        setResetVoteCount(0);
        setSyncedCycleAnchorMs(freshAnchor);

        setSharedTrackedPresence({
          userId,
          roomId,
          roomSlug,
          courseTag: courseTagRef.current || null,
          cycleAnchorMs: freshAnchor,
          cycleVersion: nextVersion,
          resetRequested: false,
        });
      }
    });

    return () => {
      initializedRef.current = false;
      unsubscribe();
      clearSharedTrackedPresence(roomId, userId);
    };
  }, [enabled, roomId, roomSlug, userId]);

  const majorityNeeded = Math.floor(liveCount / 2) + 1;

  return {
    syncedCycleAnchorMs,
    presenceLiveCount: liveCount,
    resetVoteCount,
    majorityNeeded,
    hasVotedReset,
    toggleResetVote,
    breakoutCountsBySlug,
  };
}

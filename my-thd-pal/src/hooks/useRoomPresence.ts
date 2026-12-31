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

/**
 * Subscribes (read-only) to Supabase Realtime Presence across all study rooms.
 * Automatically removes disconnected/closed-tab users within seconds so lobby
 * participant counts, active course tags, and Pomodoro timers stay 100% live.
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
    const channel = supabase.channel(GLOBAL_PRESENCE_CHANNEL);

    const recompute = () => {
      const payloads = extractPayloads(channel.presenceState());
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

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const anchorRef = useRef<number | null>(null);
  const versionRef = useRef<number>(0);
  const votedRef = useRef<boolean>(false);
  const subscribedRef = useRef(false);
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
      courseTag: courseTagRef.current || null,
      cycleAnchorMs: anchorRef.current,
      cycleVersion: versionRef.current,
      resetRequested: votedRef.current,
    } satisfies RoomPresencePayload);
  }, [roomId, roomSlug, userId]);

  // Re-track when courseTag changes while already inside the room
  useEffect(() => {
    trackCurrentState();
  }, [courseTag, trackCurrentState]);

  const toggleResetVote = useCallback(() => {
    if (!subscribedRef.current || !channelRef.current || anchorRef.current === null) return;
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
    setHasVotedReset(false);
    setResetVoteCount(0);
    subscribedRef.current = false;

    const channel = supabase.channel(GLOBAL_PRESENCE_CHANNEL, {
      config: {
        presence: { key: `${roomId}:${userId}` },
      },
    });
    channelRef.current = channel;

    const syncFromRoom = () => {
      const allPayloads = extractPayloads(channel.presenceState());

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

      // Current room payloads
      const roomPayloads = allPayloads.filter((p) => p.roomId === roomId);
      const distinctUsers = new Set(roomPayloads.map((p) => p.userId));
      const totalUsers = Math.max(1, distinctUsers.size);
      setLiveCount(totalUsers);

      // Count distinct users requesting a Pomodoro reset
      const voters = new Set(
        roomPayloads.filter((p) => p.resetRequested).map((p) => p.userId),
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

        if (subscribedRef.current) {
          void channel.track({
            userId,
            roomId,
            roomSlug,
            courseTag: courseTagRef.current || null,
            cycleAnchorMs: remoteAnchor,
            cycleVersion: remoteVersion,
            resetRequested: votedRef.current,
          } satisfies RoomPresencePayload);
        }
        return;
      }

      // If strict majority (>50%) voted to reset, trigger a synchronized new cycle!
      if (voteCount >= needed && subscribedRef.current) {
        const nextVersion = versionRef.current + 1;
        const freshAnchor = Date.now() + clockOffsetRef.current;
        versionRef.current = nextVersion;
        anchorRef.current = freshAnchor;
        votedRef.current = false;
        setHasVotedReset(false);
        setResetVoteCount(0);
        setSyncedCycleAnchorMs(freshAnchor);

        void channel.track({
          userId,
          roomId,
          roomSlug,
          courseTag: courseTagRef.current || null,
          cycleAnchorMs: freshAnchor,
          cycleVersion: nextVersion,
          resetRequested: false,
        } satisfies RoomPresencePayload);
      }
    };

    channel
      .on('presence', { event: 'sync' }, syncFromRoom)
      .on('presence', { event: 'join' }, syncFromRoom)
      .on('presence', { event: 'leave' }, syncFromRoom)
      .subscribe(async (status) => {
        if (status !== 'SUBSCRIBED') return;
        subscribedRef.current = true;

        const existing = extractPayloads(channel.presenceState()).filter(
          (p) => p.roomId === roomId,
        );
        const { cycleVersion, cycleAnchorMs } = resolveCanonicalCycle(existing);

        const initialAnchor = cycleAnchorMs ?? Date.now() + clockOffsetRef.current;
        versionRef.current = cycleVersion;
        anchorRef.current = initialAnchor;
        setSyncedCycleAnchorMs(initialAnchor);

        await channel.track({
          userId,
          roomId,
          roomSlug,
          courseTag: courseTagRef.current || null,
          cycleAnchorMs: initialAnchor,
          cycleVersion,
          resetRequested: false,
        } satisfies RoomPresencePayload);
      });

    return () => {
      subscribedRef.current = false;
      channelRef.current = null;
      void channel.untrack();
      void supabase.removeChannel(channel);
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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useParticipants,
  useRoomContext,
  useTracks,
} from '@livekit/components-react';
import {
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RoomOptions,
} from 'livekit-client';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  Check,
  ChevronDown,
  Clock,
  Coffee,
  Loader2,
  LogOut,
  MessageSquare,
  Mic,
  PictureInPicture2,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Room } from '@/types/database';
import { calculatePomodoroState, type PomodoroPhase } from '@/lib/pomodoro';
import { playGentleChime, playParticipantSound } from '@/lib/chime';
import { trackEvent } from '@/lib/analytics';
import { LIVEKIT_VIDEO_CONSTRAINTS, PRIVACY_NOTICE } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { useRoomStore, type PreJoinConfig } from '@/store/useRoomStore';
import { useRoomSessions } from '@/hooks/useRoomSessions';
import { useRoomPresenceTrack } from '@/hooks/useRoomPresence';
import { useStudyPiP } from '@/hooks/useStudyPiP';
import { PreJoinModal } from '@/components/PreJoinModal';
import { VideoGrid } from '@/components/room/VideoGrid';
import { RoomControlBar } from '@/components/room/RoomControlBar';
import { BreakChatDrawer } from '@/components/room/BreakChatDrawer';
import { BreakVibeBanner } from '@/components/room/BreakVibeBanner';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ReportUserModal } from '@/components/room/ReportUserModal';
import { GoalEditModal } from '@/components/room/GoalEditModal';

interface LiveKitTokenResponse {
  token: string;
  url: string;
  room: {
    id: string;
    slug: string;
    name: string;
    mode: 'silent' | 'pomodoro' | 'discussion';
  };
}

const SHARED_BREAKOUT_ROOMS = [
  {
    slug: 'breakout-1',
    name: 'Breakout Room 1',
    description: 'Open mic — talk through exercises, slides, or exam prep.',
  },
  {
    slug: 'breakout-2',
    name: 'Breakout Room 2',
    description: 'Second open-mic table for parallel group discussions.',
  },
] as const;

let roomMetaChannelSeq = 0;

function LiveParticipantCountPill() {
  const participants = useParticipants();
  return (
    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] tabular-nums">
      <Users className="w-3.5 h-3.5 text-[#0D9488]" />
      {participants.length} live
    </span>
  );
}

function RoomParticipantActivityCue({ muted }: { muted: boolean }) {
  const livekitRoom = useRoomContext();
  const [toast, setToast] = useState<{ text: string; type: 'join' | 'leave' } | null>(
    null,
  );
  const mutedRef = useRef(muted);
  const lastSoundMsRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    const showCue = (participant: RemoteParticipant, type: 'join' | 'leave') => {
      const now = Date.now();
      if (!mutedRef.current && now - lastSoundMsRef.current > 1200) {
        lastSoundMsRef.current = now;
        playParticipantSound(type);
      }

      const name = participant.name?.trim() || 'A focus buddy';
      setToast({
        text: type === 'join' ? `${name} joined the room` : `${name} left the room`,
        type,
      });

      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3200);
    };

    const handleConnected = (p: RemoteParticipant) => showCue(p, 'join');
    const handleDisconnected = (p: RemoteParticipant) => showCue(p, 'leave');

    livekitRoom.on(RoomEvent.ParticipantConnected, handleConnected);
    livekitRoom.on(RoomEvent.ParticipantDisconnected, handleDisconnected);

    return () => {
      livekitRoom.off(RoomEvent.ParticipantConnected, handleConnected);
      livekitRoom.off(RoomEvent.ParticipantDisconnected, handleDisconnected);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [livekitRoom]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
    >
      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-lg text-xs font-semibold text-[#0B1221]">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            toast.type === 'join' ? 'bg-[#0D9488]' : 'bg-[#7C8BA1]'
          }`}
        />
        <span>{toast.text}</span>
      </div>
    </div>
  );
}

interface RoomControlBarWithPiPProps {
  room: Room;
  timerText: string | null;
  pomodoroPhase?: PomodoroPhase;
  videoDeviceId?: string;
  localBlurEnabled: boolean;
  isBackgrounded: boolean;
  chatOpen: boolean;
  unreadChatCount: number;
  currentGoal: string;
  goalCompleted: boolean;
  gridContainerRef: React.RefObject<HTMLElement | null>;
  pipControllerRef: React.MutableRefObject<{
    openPiP: () => Promise<boolean>;
    isSupported: boolean;
  } | null>;
  onToggleBlur: () => void;
  onToggleChat: () => void;
  onSelectVideoDevice: (deviceId: string) => void;
  onReturnToRoom: () => void;
  onRequestLeave: () => void;
  onConfirmLeave: () => void;
}

function RoomControlBarWithPiP({
  room,
  timerText,
  pomodoroPhase,
  videoDeviceId,
  localBlurEnabled,
  isBackgrounded,
  chatOpen,
  unreadChatCount,
  currentGoal,
  goalCompleted,
  gridContainerRef,
  pipControllerRef,
  onToggleBlur,
  onToggleChat,
  onSelectVideoDevice,
  onReturnToRoom,
  onRequestLeave,
  onConfirmLeave,
}: RoomControlBarWithPiPProps) {
  const participants = useParticipants();
  const { localParticipant, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const cameraTracks = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const setPiPStatus = useRoomStore((s) => s.setPiPStatus);
  const currentUserId = useAuthStore((s) => s.user?.id ?? null);
  const wasPiPActiveRef = useRef(false);

  const handlePiPToggleCamera = useCallback(async () => {
    try {
      await localParticipant.setCameraEnabled(
        !isCameraEnabled,
        !isCameraEnabled
          ? {
              ...(videoDeviceId ? { deviceId: videoDeviceId } : {}),
              resolution: {
                width: LIVEKIT_VIDEO_CONSTRAINTS.webcam.width,
                height: LIVEKIT_VIDEO_CONSTRAINTS.webcam.height,
                frameRate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.frameRate,
              },
            }
          : undefined,
      );
    } catch (err) {
      console.error('PiP camera toggle error:', err);
    }
  }, [localParticipant, isCameraEnabled, videoDeviceId]);

  const handlePiPToggleScreenShare = useCallback(async () => {
    try {
      await localParticipant.setScreenShareEnabled(
        !isScreenShareEnabled,
        !isScreenShareEnabled
          ? {
              audio: false,
              resolution: {
                width: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.width,
                height: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.height,
                frameRate: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.frameRate,
              },
            }
          : undefined,
      );
    } catch (err) {
      console.error('PiP screen share toggle error:', err);
    }
  }, [localParticipant, isScreenShareEnabled]);

  const { isPiPSupported, isPiPActive, togglePiP, openPiP } = useStudyPiP({
    roomName: room.name,
    timerText,
    isBreakPhase: pomodoroPhase === 'break',
    participantCount: participants.length,
    currentGoal,
    goalCompleted,
    gridContainerRef,
    cameraTracks,
    localIdentity: localParticipant.identity,
    isCameraEnabled,
    isScreenShareEnabled,
    isBackgrounded,
    onToggleCamera: handlePiPToggleCamera,
    onToggleScreenShare: handlePiPToggleScreenShare,
    onReturnToRoom,
    onLeaveRoom: onConfirmLeave,
  });

  useEffect(() => {
    if (isPiPActive && !wasPiPActiveRef.current && currentUserId) {
      trackEvent('pip_opened', {
        userId: currentUserId,
        roomSlug: room.slug,
      });
    }
    wasPiPActiveRef.current = isPiPActive;
  }, [isPiPActive, currentUserId, room.slug]);

  useEffect(() => {
    pipControllerRef.current = { openPiP, isSupported: isPiPSupported };
    setPiPStatus({
      isSupported: isPiPSupported,
      isActive: isPiPActive,
      openPiP,
    });
    return () => {
      pipControllerRef.current = null;
      setPiPStatus({
        isSupported: false,
        isActive: false,
        openPiP: null,
      });
    };
  }, [pipControllerRef, openPiP, isPiPSupported, isPiPActive, setPiPStatus]);

  return (
    <RoomControlBar
      roomSlug={room.slug}
      roomMode={room.mode}
      focusMinutes={room.focus_minutes}
      breakMinutes={room.break_minutes}
      pomodoroPhase={pomodoroPhase}
      videoDeviceId={videoDeviceId}
      localBlurEnabled={localBlurEnabled}
      chatOpen={chatOpen}
      unreadChatCount={unreadChatCount}
      isPiPSupported={isPiPSupported}
      isPiPActive={isPiPActive}
      onToggleBlur={onToggleBlur}
      onToggleChat={onToggleChat}
      onTogglePiP={() => void togglePiP()}
      onSelectVideoDevice={onSelectVideoDevice}
      onLeave={onRequestLeave}
    />
  );
}

interface RoomPageProps {
  roomSlug?: string;
  isBackgrounded?: boolean;
}

export function RoomPage({ roomSlug, isBackgrounded = false }: RoomPageProps = {}) {
  const params = useParams<{ slug: string }>();
  const slug = roomSlug ?? params.slug;
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    preJoinConfig,
    leaveRequestedAt,
    isPiPSupported: storePiPSupported,
    setPreJoinConfig,
    setActiveRoomName,
    clearPreJoinConfig,
  } = useRoomStore();

  const [room, setRoom] = useState<Room | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);

  const [livekitAuth, setLivekitAuth] = useState<{
    token: string;
    url: string;
    roomSlug: string;
  } | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const [localBlurEnabled, setLocalBlurEnabled] = useState(false);
  const [chimeMuted, setChimeMuted] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);

  const [hiddenUserIds, setHiddenUserIds] = useState<Set<string>>(() => new Set());
  const [reportTarget, setReportTarget] = useState<{
    userId: string;
    displayName: string;
  } | null>(null);
  const [editingGoal, setEditingGoal] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [breakoutMenuOpen, setBreakoutMenuOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);

  const activeSessionIdRef = useRef<string | null>(null);
  const connectRequestIdRef = useRef(0);
  const prevPhaseRef = useRef<PomodoroPhase | null>(null);
  const gridContainerRef = useRef<HTMLElement | null>(null);
  const breakoutMenuRef = useRef<HTMLDivElement | null>(null);
  const pipControllerRef = useRef<{
    openPiP: () => Promise<boolean>;
    isSupported: boolean;
  } | null>(null);

  const { sessionsByUserId, refreshSessions } = useRoomSessions(room?.id ?? null);

  const activeConfig =
    preJoinConfig && preJoinConfig.roomSlug === slug ? preJoinConfig : null;

  const localSession = user ? sessionsByUserId[user.id]?.session : undefined;

  const {
    syncedCycleAnchorMs,
    resetVoteCount,
    majorityNeeded,
    hasVotedReset,
    toggleResetVote,
    breakoutCountsBySlug,
  } = useRoomPresenceTrack({
    roomId: room?.slug === slug ? (room?.id ?? null) : null,
    roomSlug: room?.slug === slug ? (room?.slug ?? null) : null,
    userId: user?.id ?? null,
    courseTag: localSession?.course_tag ?? activeConfig?.courseTag ?? null,
    serverClockOffsetMs,
    enabled: Boolean(
      livekitAuth &&
        room &&
        user &&
        room.slug === slug &&
        livekitAuth.roomSlug === room.slug,
    ),
  });

  useEffect(() => {
    if (!breakoutMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (breakoutMenuRef.current && !breakoutMenuRef.current.contains(e.target as Node)) {
        setBreakoutMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBreakoutMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [breakoutMenuOpen]);

  const closeActiveSession = useCallback(
    async (options?: { keepalive?: boolean }) => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;
      activeSessionIdRef.current = null;
      const nowIso = new Date().toISOString();

      if (options?.keepalive) {
        const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
        const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
        const accessToken = useAuthStore.getState().session?.access_token;

        if (supabaseUrl && anonKey && accessToken) {
          try {
            void fetch(
              `${supabaseUrl}/rest/v1/room_sessions?id=eq.${encodeURIComponent(sessionId)}&left_at=is.null`,
              {
                method: 'PATCH',
                keepalive: true,
                headers: {
                  apikey: anonKey,
                  Authorization: `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                  Prefer: 'return=minimal',
                },
                body: JSON.stringify({ left_at: nowIso, last_seen_at: nowIso }),
              },
            ).catch(() => {});
            return;
          } catch {
            // Fall through to standard update
          }
        }
      }

      await supabase
        .from('room_sessions')
        .update({ left_at: nowIso, last_seen_at: nowIso })
        .eq('id', sessionId);
    },
    [],
  );

  useEffect(() => {
    if (activeConfig) {
      setLocalBlurEnabled(activeConfig.backgroundBlur);
    }
  }, [activeConfig]);

  useEffect(() => {
    if (!isBackgrounded) return;
    setLeaveModalOpen(false);
    setBreakoutMenuOpen(false);
    setEditingGoal(false);
    setReportTarget(null);
  }, [isBackgrounded]);

  useEffect(() => {
    if (!slug) {
      setRoomError('Missing room slug.');
      setLoadingRoom(false);
      return;
    }

    const currentPreJoin = useRoomStore.getState().preJoinConfig;
    if (currentPreJoin && currentPreJoin.roomSlug !== slug) {
      clearPreJoinConfig();
    }

    let cancelled = false;
    connectRequestIdRef.current += 1;
    void closeActiveSession();
    setLoadingRoom(true);
    setRoomError(null);
    setRoom(null);
    setLivekitAuth(null);
    setConnectionError(null);
    setChatOpen(false);
    setUnreadChatCount(0);
    setBreakoutMenuOpen(false);
    setLeaveModalOpen(false);
    prevPhaseRef.current = null;

    supabase
      .from('rooms')
      .select('*')
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setRoomError(error.message);
        } else if (!data) {
          setRoomError('Study room not found.');
        } else {
          setRoom(data);
          setActiveRoomName(data.name);
        }
        setLoadingRoom(false);
      });

    const channel = supabase
      .channel(`room-meta-${slug}-${++roomMetaChannelSeq}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `slug=eq.${slug}` },
        (payload) => {
          if (payload.new) {
            setRoom(payload.new as Room);
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [slug]);

  useEffect(() => {
    if (room?.mode !== 'pomodoro') return;
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [room?.mode]);

  const activeCycleAnchorIso = useMemo(() => {
    const activeList = Object.values(sessionsByUserId);
    if (activeList.length === 0) return null;
    let earliest = activeList[0].session.joined_at;
    for (const item of activeList) {
      if (item.session.joined_at < earliest) {
        earliest = item.session.joined_at;
      }
    }
    return earliest;
  }, [sessionsByUserId]);

  const pomodoroState = useMemo(() => {
    if (!room || room.mode !== 'pomodoro') return null;
    const syncedNowMs = nowMs + serverClockOffsetMs;
    const anchorIso =
      syncedCycleAnchorMs !== null
        ? new Date(syncedCycleAnchorMs).toISOString()
        : activeCycleAnchorIso ?? new Date(syncedNowMs).toISOString();
    return calculatePomodoroState(
      anchorIso,
      room.focus_minutes,
      room.break_minutes,
      syncedNowMs,
    );
  }, [room, syncedCycleAnchorMs, activeCycleAnchorIso, nowMs, serverClockOffsetMs]);

  useEffect(() => {
    if (!pomodoroState) return;
    const currentPhase = pomodoroState.phase;
    const prevPhase = prevPhaseRef.current;

    if (prevPhase && prevPhase !== currentPhase) {
      if (!chimeMuted) {
        playGentleChime(currentPhase);
      }
      if (currentPhase === 'focus') {
        setChatOpen(false);
      }
    }

    prevPhaseRef.current = currentPhase;
  }, [pomodoroState, chimeMuted]);

  const connectToRoom = useCallback(async () => {
    if (!room || !activeConfig || !user || !slug) return;
    if (room.slug !== slug || activeConfig.roomSlug !== slug) return;

    const requestId = ++connectRequestIdRef.current;
    const targetRoomId = room.id;
    const targetSlug = room.slug;

    setConnecting(true);
    setConnectionError(null);

    try {
      const { data, error } = await supabase.functions.invoke<LiveKitTokenResponse>(
        'create-livekit-token',
        {
          body: { roomSlug: targetSlug },
        },
      );

      if (connectRequestIdRef.current !== requestId) return;

      if (error || !data?.token || data.room?.slug !== targetSlug) {
        const msg =
          error?.message ||
          'Could not obtain LiveKit room token. Make sure the create-livekit-token Edge Function is deployed with LIVEKIT_API_KEY, LIVEKIT_API_SECRET, and LIVEKIT_URL.';
        setConnectionError(msg);
        setConnecting(false);
        return;
      }

      await supabase
        .from('room_sessions')
        .update({ left_at: new Date().toISOString() })
        .eq('room_id', targetRoomId)
        .eq('user_id', user.id)
        .is('left_at', null);

      if (connectRequestIdRef.current !== requestId) return;

      const clientBeforeInsertMs = Date.now();
      const { data: sessionRow, error: sessionErr } = await supabase
        .from('room_sessions')
        .insert({
          room_id: targetRoomId,
          user_id: user.id,
          current_goal: activeConfig.goal,
          course_tag: activeConfig.courseTag || null,
          goal_completed: false,
        })
        .select('id, joined_at')
        .single();
      const clientAfterInsertMs = Date.now();

      if (connectRequestIdRef.current !== requestId) {
        if (sessionRow) {
          void supabase
            .from('room_sessions')
            .update({ left_at: new Date().toISOString() })
            .eq('id', sessionRow.id);
        }
        return;
      }

      if (sessionErr) {
        console.error('Failed to record room_session:', sessionErr.message);
      } else if (sessionRow) {
        activeSessionIdRef.current = sessionRow.id;
        // Align local clock with Supabase server UTC time to eliminate device clock skew
        const serverJoinedMs = new Date(sessionRow.joined_at).getTime();
        if (Number.isFinite(serverJoinedMs)) {
          const clientMidMs = (clientBeforeInsertMs + clientAfterInsertMs) / 2;
          setServerClockOffsetMs(serverJoinedMs - clientMidMs);
        }
        void refreshSessions();
      }

      setLivekitAuth({
        token: data.token,
        url: data.url || import.meta.env.VITE_LIVEKIT_URL || '',
        roomSlug: targetSlug,
      });

      trackEvent('room_joined', {
        userId: user.id,
        roomSlug: targetSlug,
        meta: {
          mode: room.mode,
          camera_on: activeConfig.cameraEnabled,
          blur_on: activeConfig.backgroundBlur,
          has_tag: Boolean(activeConfig.courseTag?.trim()),
        },
      });
      if (activeConfig.cameraEnabled) {
        trackEvent('camera_enabled', {
          userId: user.id,
          roomSlug: targetSlug,
          meta: { source: 'join' },
        });
      }
      if (activeConfig.cameraEnabled && activeConfig.backgroundBlur) {
        trackEvent('blur_enabled', {
          userId: user.id,
          roomSlug: targetSlug,
          meta: { source: 'join' },
        });
      }
    } catch (err) {
      if (connectRequestIdRef.current !== requestId) return;
      setConnectionError(
        err instanceof Error ? err.message : 'Unexpected error connecting to study room.',
      );
    } finally {
      if (connectRequestIdRef.current === requestId) {
        setConnecting(false);
      }
    }
  }, [room, activeConfig, user, slug, refreshSessions]);

  useEffect(() => {
    if (!room || !activeConfig || !slug) return;
    if (room.slug !== slug || activeConfig.roomSlug !== slug) return;
    if (livekitAuth && livekitAuth.roomSlug === slug) return;
    void connectToRoom();
  }, [room, activeConfig, slug, livekitAuth, connectToRoom]);

  // 60-second heartbeat while connected in a room so unclosed/crashed tabs never inflate study hours
  useEffect(() => {
    if (!livekitAuth) return;

    const sendHeartbeat = () => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;
      void supabase
        .from('room_sessions')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', sessionId)
        .is('left_at', null);
    };

    const firstTimer = window.setTimeout(sendHeartbeat, 30_000);
    const interval = window.setInterval(sendHeartbeat, 60_000);
    return () => {
      window.clearTimeout(firstTimer);
      window.clearInterval(interval);
    };
  }, [livekitAuth]);

  // Guard against accidental tab/window close (Ctrl+W or ×) while live in a study room
  useEffect(() => {
    if (!livekitAuth) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [livekitAuth]);

  useEffect(() => {
    const handlePageHide = () => {
      void closeActiveSession({ keepalive: true });
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      void closeActiveSession({ keepalive: true });
    };
  }, [closeActiveSession]);

  const handleLeaveRoom = useCallback(async () => {
    connectRequestIdRef.current += 1;
    setLeaveModalOpen(false);
    await closeActiveSession();
    clearPreJoinConfig();
    if (!isBackgrounded) {
      navigate('/');
    }
  }, [closeActiveSession, clearPreJoinConfig, isBackgrounded, navigate]);

  useEffect(() => {
    if (!leaveRequestedAt) return;
    void handleLeaveRoom();
  }, [leaveRequestedAt, handleLeaveRoom]);

  const handleOpenPiPFromModal = useCallback(async () => {
    const controller = pipControllerRef.current;
    const openPromise = controller?.isSupported
      ? controller.openPiP()
      : Promise.resolve(false);
    setLeaveModalOpen(false);
    await openPromise;
    (document.activeElement as HTMLElement | null)?.blur?.();
    navigate('/');
  }, [navigate]);

  const handleSwitchRoom = useCallback(
    async (targetSlug: string, options?: { saveReturnToCurrent?: boolean }) => {
      if (!room || !activeConfig) return;
      connectRequestIdRef.current += 1;
      setBreakoutMenuOpen(false);
      setLeaveModalOpen(false);
      await closeActiveSession();

      const nextConfig: PreJoinConfig = {
        roomSlug: targetSlug,
        goal: localSession?.current_goal ?? activeConfig.goal,
        courseTag: localSession?.course_tag ?? activeConfig.courseTag,
        cameraEnabled: activeConfig.cameraEnabled,
        backgroundBlur: localBlurEnabled,
        videoDeviceId: activeConfig.videoDeviceId,
        ...(options?.saveReturnToCurrent
          ? { returnToRoomSlug: room.slug, returnToRoomName: room.name }
          : {}),
      };

      trackEvent('breakout_switched', {
        userId: user?.id ?? null,
        roomSlug: targetSlug,
        meta: { from_room: room.slug },
      });

      setRoom(null);
      setLivekitAuth(null);
      setPreJoinConfig(nextConfig);
      navigate(`/room/${targetSlug}`);
    },
    [
      room,
      activeConfig,
      closeActiveSession,
      localSession?.current_goal,
      localSession?.course_tag,
      localBlurEnabled,
      setPreJoinConfig,
      navigate,
    ],
  );

  const handleSelectVideoDevice = useCallback(
    (deviceId: string) => {
      if (!activeConfig) return;
      setPreJoinConfig({
        ...activeConfig,
        videoDeviceId: deviceId,
      });
    },
    [activeConfig, setPreJoinConfig],
  );

  const handleToggleLocalGoal = useCallback(async () => {
    const sessionId = activeSessionIdRef.current ?? localSession?.id;
    if (!sessionId) return;
    const nextCompleted = !(localSession?.goal_completed ?? false);
    const { error } = await supabase
      .from('room_sessions')
      .update({ goal_completed: nextCompleted })
      .eq('id', sessionId);
    if (!error) {
      if (nextCompleted && user?.id) {
        trackEvent('goal_completed', {
          userId: user.id,
          roomSlug: room?.slug ?? slug ?? null,
        });
      }
      void refreshSessions();
    }
  }, [localSession?.id, localSession?.goal_completed, refreshSessions, user?.id, room?.slug, slug]);

  const handleSaveLocalGoal = useCallback(
    async (goal: string, courseTag: string) => {
      const sessionId = activeSessionIdRef.current ?? localSession?.id;
      if (!sessionId) return;
      const { error } = await supabase
        .from('room_sessions')
        .update({
          current_goal: goal,
          course_tag: courseTag || null,
          goal_completed: false,
        })
        .eq('id', sessionId);
      if (error) {
        throw new Error(error.message);
      }
      if (activeConfig) {
        setPreJoinConfig({
          ...activeConfig,
          goal,
          courseTag,
        });
      }
      void refreshSessions();
    },
    [localSession?.id, activeConfig, setPreJoinConfig, refreshSessions],
  );

  const handleToggleHideUser = useCallback((userId: string) => {
    setHiddenUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  }, []);

  const handleHideUserLocally = useCallback((userId: string) => {
    setHiddenUserIds((prev) => {
      const next = new Set(prev);
      next.add(userId);
      return next;
    });
  }, []);

  const handleToggleChat = useCallback(() => {
    setChatOpen((prev) => {
      const next = !prev;
      if (next) setUnreadChatCount(0);
      return next;
    });
  }, []);

  const handleUnreadIncrement = useCallback(() => {
    setUnreadChatCount((prev) => prev + 1);
  }, []);

  const handleInviteBuddy = useCallback(async () => {
    if (!room) return;
    const tag = localSession?.course_tag?.trim() || activeConfig?.courseTag?.trim();
    const roomUrl = `${window.location.origin}/room/${room.slug}?ref=invite`;
    const inviteText = tag
      ? `I'm studying ${tag} in THD StudyRoom right now (${room.name}) — join the block: ${roomUrl}`
      : `I'm studying in THD StudyRoom right now (${room.name}) — join the block: ${roomUrl}`;

    try {
      if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({
          title: `Join ${room.name} — THD StudyRoom`,
          text: inviteText,
          url: roomUrl,
        });
        trackEvent('invite_clicked', {
          userId: user?.id ?? null,
          roomSlug: room.slug,
          meta: { method: 'native_share', has_tag: Boolean(tag) },
        });
        return;
      }
      await navigator.clipboard.writeText(inviteText);
      trackEvent('invite_clicked', {
        userId: user?.id ?? null,
        roomSlug: room.slug,
        meta: { method: 'clipboard', has_tag: Boolean(tag) },
      });
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2500);
    } catch {
      // Fallback if clipboard API is unavailable or share cancelled
    }
  }, [room, localSession?.course_tag, activeConfig?.courseTag, user?.id]);

  const roomOptions: RoomOptions = useMemo(
    () => ({
      adaptiveStream: true,
      dynacast: true,
      stopLocalTrackOnUnpublish: true,
      videoCaptureDefaults: {
        ...(activeConfig?.videoDeviceId
          ? { deviceId: activeConfig.videoDeviceId }
          : { facingMode: 'user' }),
        resolution: {
          width: LIVEKIT_VIDEO_CONSTRAINTS.webcam.width,
          height: LIVEKIT_VIDEO_CONSTRAINTS.webcam.height,
          frameRate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.frameRate,
        },
      },
      publishDefaults: {
        videoEncoding: {
          maxBitrate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.maxBitrate,
          maxFramerate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.frameRate,
        },
        screenShareEncoding: {
          maxBitrate: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.maxBitrate,
          maxFramerate: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.frameRate,
        },
        screenShareSimulcastLayers: [],
        degradationPreference: 'maintain-resolution',
        simulcast: true,
        stopMicTrackOnMute: true,
      },
    }),
    [activeConfig?.videoDeviceId],
  );

  if (loadingRoom) {
    return (
      <div className="min-h-screen bg-white text-[#0B1221] flex items-center justify-center">
        <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#F4F6F9] text-xs font-semibold text-[#526077]">
          <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
          Loading study room...
        </div>
      </div>
    );
  }

  if (roomError || !room) {
    return (
      <div className="min-h-screen bg-white text-[#0B1221] flex items-center justify-center p-5">
        <div className="bg-[#F4F6F9] rounded-3xl max-w-md w-full p-7 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-[#BE123C] mx-auto" />
          <h1 className="text-xl font-display font-extrabold">Unable to open room</h1>
          <p className="text-sm text-[#526077]">{roomError || 'Room not found.'}</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Lobby
          </Link>
        </div>
      </div>
    );
  }

  if (!activeConfig) {
    const activeTags = Array.from(
      new Set(
        Object.values(sessionsByUserId)
          .map((item) => item.session.course_tag?.trim())
          .filter((tag): tag is string => Boolean(tag)),
      ),
    );

    return (
      <div className="min-h-screen bg-white text-[#0B1221]">
        <PreJoinModal
          room={room}
          activeTags={activeTags}
          onClose={() => navigate('/')}
          onConfirmJoin={(config: PreJoinConfig) => setPreJoinConfig(config)}
        />
      </div>
    );
  }

  if (connectionError) {
    return (
      <div className="min-h-screen bg-white text-[#0B1221] flex items-center justify-center p-5">
        <div className="bg-[#F4F6F9] rounded-3xl max-w-lg w-full p-7 space-y-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-6 h-6 text-[#B45309] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h1 className="text-xl font-display font-extrabold text-[#0B1221]">
                Couldn&apos;t connect to {room.name}
              </h1>
              <p className="text-sm text-[#526077] leading-relaxed">{connectionError}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] text-xs text-[#526077] space-y-1.5">
            <p className="font-semibold text-[#0B1221]">Checklist:</p>
            <p>
              1. Deploy <code className="text-[#0B1221]">create-livekit-token</code> to
              Supabase Edge Functions.
            </p>
            <p>
              2. Set secrets <code className="text-[#0B1221]">LIVEKIT_API_KEY</code>,{' '}
              <code className="text-[#0B1221]">LIVEKIT_API_SECRET</code>, and{' '}
              <code className="text-[#0B1221]">LIVEKIT_URL</code> in Supabase.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold text-[#0B1221] transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Lobby
            </Link>
            <button
              type="button"
              onClick={() => void connectToRoom()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Retry Connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (
    connecting ||
    room.slug !== slug ||
    !livekitAuth ||
    livekitAuth.roomSlug !== room.slug ||
    !livekitAuth.url
  ) {
    return (
      <div className="min-h-screen bg-white text-[#0B1221] flex items-center justify-center">
        <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#F4F6F9] text-sm font-semibold text-[#526077]">
          <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
          Joining {room.name}...
        </div>
      </div>
    );
  }

  const isBreakPhase = pomodoroState?.phase === 'break';
  const totalBreakoutOnline = SHARED_BREAKOUT_ROOMS.reduce(
    (sum, item) => sum + (breakoutCountsBySlug[item.slug]?.count ?? 0),
    0,
  );

  return (
    <LiveKitRoom
      key={livekitAuth.roomSlug}
      token={livekitAuth.token}
      serverUrl={livekitAuth.url}
      connect
      audio={false}
      video={activeConfig.cameraEnabled}
      options={roomOptions}
      onDisconnected={() => {
        void closeActiveSession();
      }}
      onError={(err) => {
        console.error('LiveKit room error:', err);
      }}
      className="min-h-screen bg-white text-[#0B1221] flex flex-col"
    >
      {/* Sticky Minimal White Room Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              title="Leave room or pop out into Picture-in-Picture"
              aria-label="Leave room or pop out into Picture-in-Picture"
              className="w-9 h-9 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display font-extrabold text-base sm:text-lg text-[#0B1221] truncate">
                  {room.name}
                </h1>
                {room.mode === 'silent' && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F0FDFA] text-[#0F766E] shrink-0">
                    <VolumeX className="w-3 h-3" />
                    Silent Mode
                  </span>
                )}
                {room.mode === 'discussion' && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] shrink-0">
                    <Mic className="w-3 h-3" />
                    Open Mic · Breakout
                  </span>
                )}
              </div>
              <p className="hidden md:flex items-center gap-1.5 text-[11px] text-[#526077]">
                <ShieldCheck className="w-3 h-3 text-[#0D9488]" />
                {PRIVACY_NOTICE}
              </p>
            </div>
          </div>

          {/* Right: Synced Pomodoro Timer + Reset Vote + Breakout Switcher + Invite + Live Count */}
          <div className="flex items-center gap-2 shrink-0">
            {pomodoroState && (
              <div className="flex items-center gap-1.5">
                <div
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold tabular-nums ${
                    isBreakPhase
                      ? 'bg-[#F0FDFA] text-[#0F766E]'
                      : 'bg-[#EFF6FF] text-[#1D4ED8]'
                  }`}
                >
                  {isBreakPhase ? (
                    <Coffee className="w-3.5 h-3.5 text-[#0D9488]" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-[#2563EB]" />
                  )}
                  <span>{isBreakPhase ? 'Break' : 'Focus'}</span>
                  <span className="font-display font-bold text-sm">
                    {pomodoroState.formattedTime}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!hasVotedReset && user?.id) {
                      trackEvent('pomodoro_reset_voted', {
                        userId: user.id,
                        roomSlug: room.slug,
                      });
                    }
                    toggleResetVote();
                  }}
                  title={
                    majorityNeeded <= 1
                      ? `Reset Pomodoro to ${room.focus_minutes}:00`
                      : hasVotedReset
                        ? `Cancel your reset vote (${resetVoteCount}/${majorityNeeded} needed)`
                        : `Vote to reset Pomodoro (${resetVoteCount}/${majorityNeeded} majority needed)`
                  }
                  aria-label={
                    hasVotedReset ? 'Cancel Pomodoro reset vote' : 'Vote to reset Pomodoro timer'
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums transition cursor-pointer ${
                    hasVotedReset
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221]'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">
                    {hasVotedReset ? 'Voted' : 'Reset'}
                  </span>
                  {resetVoteCount > 0 && majorityNeeded > 1 && (
                    <span className="font-bold">
                      {resetVoteCount}/{majorityNeeded}
                    </span>
                  )}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setChimeMuted((prev) => !prev)}
              title={
                chimeMuted
                  ? 'Unmute room sounds (join cues & timer chime)'
                  : 'Mute room sounds (join cues & timer chime)'
              }
              aria-label={
                chimeMuted
                  ? 'Unmute room sounds'
                  : 'Mute room sounds'
              }
              className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer"
            >
              {chimeMuted ? (
                <BellOff className="w-3.5 h-3.5 text-[#7C8BA1]" />
              ) : (
                <Bell className="w-3.5 h-3.5 text-[#0D9488]" />
              )}
            </button>

            {/* Direct Breakout Room Switcher inside Pomodoro Rooms */}
            {room.mode === 'pomodoro' && (
              <div ref={breakoutMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setBreakoutMenuOpen((prev) => !prev)}
                  aria-expanded={breakoutMenuOpen}
                  title="Hop into a shared Breakout Room to talk with study buddies"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold tabular-nums transition cursor-pointer ${
                    breakoutMenuOpen
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Breakout</span>
                  {totalBreakoutOnline > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        breakoutMenuOpen
                          ? 'bg-white/20 text-white'
                          : 'bg-[#EFF6FF] text-[#1D4ED8]'
                      }`}
                    >
                      {totalBreakoutOnline}
                    </span>
                  )}
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {breakoutMenuOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl p-3 space-y-2 z-50">
                    <div className="px-2 pt-1 pb-1.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                        Shared Breakout Rooms
                      </p>
                      <p className="text-[11px] text-[#7C8BA1] mt-0.5">
                        Hop in to discuss a problem — come back to {room.name} in 1 click.
                      </p>
                    </div>

                    {SHARED_BREAKOUT_ROOMS.map((br) => {
                      const stats = breakoutCountsBySlug[br.slug];
                      const count = stats?.count ?? 0;
                      const tags = stats?.tags ?? [];
                      return (
                        <button
                          key={br.slug}
                          type="button"
                          onClick={() =>
                            void handleSwitchRoom(br.slug, { saveReturnToCurrent: true })
                          }
                          className="w-full text-left rounded-2xl bg-[#F4F6F9] hover:bg-[#E9EEF5] p-3.5 transition cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-[#0B1221]">
                              <Mic className="w-3.5 h-3.5 text-[#2563EB]" />
                              {br.name}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white text-[#526077] tabular-nums">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  count > 0 ? 'bg-[#0D9488]' : 'bg-[#7C8BA1]/50'
                                }`}
                              />
                              {count} live
                            </span>
                          </div>

                          <p className="text-xs text-[#526077] mt-1 leading-relaxed">
                            {br.description}
                          </p>

                          <div className="flex items-center justify-between gap-2 mt-2.5">
                            <div className="flex items-center gap-1 flex-wrap min-w-0">
                              {tags.slice(0, 2).map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2 py-0.5 rounded-full bg-white text-[10px] font-semibold text-[#526077] truncate max-w-[100px]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] shrink-0 group-hover:translate-x-0.5 transition-transform">
                              Hop In
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 1-Click Return to Pomodoro Room when inside a Breakout Room */}
            {room.mode === 'discussion' && activeConfig.returnToRoomSlug && (
              <button
                type="button"
                onClick={() => void handleSwitchRoom(activeConfig.returnToRoomSlug!)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  Back to {activeConfig.returnToRoomName ?? 'Pomodoro'}
                </span>
                <span className="sm:hidden">Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleInviteBuddy()}
              title="Copy an invite message for a study buddy"
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                inviteCopied
                  ? 'bg-[#F0FDFA] text-[#0F766E]'
                  : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8]'
              }`}
            >
              {inviteCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0D9488]" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Invite</span>
                </>
              )}
            </button>

            <ThemeToggle compact />

            <LiveParticipantCountPill />
          </div>
        </div>
      </header>

      {/* Majority Reset Vote Banner */}
      {room.mode === 'pomodoro' && resetVoteCount > 0 && resetVoteCount < majorityNeeded && (
        <div className="bg-[#FEF3C7] border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#B45309] tabular-nums">
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>
                <strong className="font-semibold">
                  {resetVoteCount} of {majorityNeeded}
                </strong>{' '}
                needed voted to reset the Pomodoro timer to {room.focus_minutes}:00
              </span>
            </div>
            <button
              type="button"
              onClick={toggleResetVote}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                hasVotedReset
                  ? 'bg-white text-[#0B1221] hover:bg-[#F4F6F9]'
                  : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {hasVotedReset ? 'Cancel Vote' : 'Vote Reset'}
            </button>
          </div>
        </div>
      )}

      {/* Synchronized Break Phase Banner */}
      {isBreakPhase && pomodoroState && (
        <BreakVibeBanner
          breakMinutes={room.break_minutes}
          chatOpen={chatOpen}
          onToggleChat={handleToggleChat}
        />
      )}

      <RoomParticipantActivityCue muted={chimeMuted} />

      {/* Main Responsive Video Grid / Spotlight Area */}
      <main
        ref={gridContainerRef}
        className="flex-1 max-w-[1920px] w-full mx-auto px-3 sm:px-5 py-4 pb-24 flex flex-col"
      >
        <VideoGrid
          sessionsByUserId={sessionsByUserId}
          hiddenUserIds={hiddenUserIds}
          onToggleHideUser={handleToggleHideUser}
          onReportUser={(userId, displayName) => setReportTarget({ userId, displayName })}
          onToggleLocalGoal={() => void handleToggleLocalGoal()}
          onEditLocalGoal={() => setEditingGoal(true)}
        />
      </main>

      <RoomAudioRenderer />

      {(room.mode === 'pomodoro' || room.mode === 'discussion') && (
        <BreakChatDrawer
          roomId={room.id}
          roomSlug={room.slug}
          isOpen={chatOpen}
          isBreakPhase={Boolean(isBreakPhase || room.mode === 'discussion')}
          onClose={() => setChatOpen(false)}
          onUnreadIncrement={handleUnreadIncrement}
        />
      )}

      <RoomControlBarWithPiP
        room={room}
        timerText={pomodoroState?.formattedTime ?? null}
        pomodoroPhase={pomodoroState?.phase}
        videoDeviceId={activeConfig.videoDeviceId}
        localBlurEnabled={localBlurEnabled}
        isBackgrounded={isBackgrounded}
        chatOpen={chatOpen}
        unreadChatCount={unreadChatCount}
        currentGoal={localSession?.current_goal ?? activeConfig.goal}
        goalCompleted={localSession?.goal_completed ?? false}
        gridContainerRef={gridContainerRef}
        pipControllerRef={pipControllerRef}
        onToggleBlur={() => {
          setLocalBlurEnabled((prev) => {
            const next = !prev;
            if (next && user?.id) {
              trackEvent('blur_enabled', {
                userId: user.id,
                roomSlug: room.slug,
                meta: { source: 'dock' },
              });
            }
            return next;
          });
        }}
        onToggleChat={handleToggleChat}
        onSelectVideoDevice={handleSelectVideoDevice}
        onReturnToRoom={() => navigate(`/room/${room.slug}`)}
        onRequestLeave={() => setLeaveModalOpen(true)}
        onConfirmLeave={() => void handleLeaveRoom()}
      />

      {editingGoal && (
        <GoalEditModal
          initialGoal={localSession?.current_goal ?? activeConfig.goal}
          initialCourseTag={localSession?.course_tag ?? activeConfig.courseTag}
          onClose={() => setEditingGoal(false)}
          onSave={handleSaveLocalGoal}
        />
      )}

      {reportTarget && (
        <ReportUserModal
          roomId={room.id}
          reportedUserId={reportTarget.userId}
          reportedDisplayName={reportTarget.displayName}
          onClose={() => setReportTarget(null)}
          onHideUserLocally={handleHideUserLocally}
        />
      )}

      {leaveModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLeaveModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-display font-extrabold text-lg text-[#0B1221]">
                  Leave or Pop Out?
                </h2>
                <p className="text-xs text-[#526077] leading-relaxed">
                  Keep {room.name} running in Picture-in-Picture while returning to the lobby, or
                  leave the study room.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                aria-label="Close dialog"
                className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {(storePiPSupported || pipControllerRef.current?.isSupported) && (
                <button
                  type="button"
                  onClick={() => void handleOpenPiPFromModal()}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                  Pop Out &amp; Go to Lobby
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleLeaveRoom()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] text-sm font-semibold transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Leave Call
              </button>

              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-sm font-semibold transition cursor-pointer"
              >
                Stay in Room
              </button>
            </div>
          </div>
        </div>
      )}
    </LiveKitRoom>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Coffee,
  Eye,
  EyeOff,
  Flame,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  PictureInPicture2,
  ShieldCheck,
  Target,
  Users,
  VolumeX,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Room } from '@/types/database';
import { calculatePomodoroState } from '@/lib/pomodoro';
import { formatFocusDuration } from '@/lib/studyStats';
import { FIXED_ROOM_SLUGS, PRIVACY_NOTICE } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { useRoomStore, type PreJoinConfig } from '@/store/useRoomStore';
import { useLobbyPresence } from '@/hooks/useRoomPresence';
import { useMyStudyStats } from '@/hooks/useStudyStats';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { OnboardingModal } from '@/components/OnboardingModal';
import { PreJoinModal } from '@/components/PreJoinModal';

let lobbyChannelSeq = 0;

export function LobbyPage() {
  const navigate = useNavigate();
  const { user, profile, loadingProfile, updateProfile } = useAuthStore();
  const {
    preJoinConfig,
    activeRoomName,
    isPiPSupported,
    isPiPActive,
    openPiPHandler,
    setPreJoinConfig,
    requestLeaveActiveRoom,
  } = useRoomStore();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [togglingBadge, setTogglingBadge] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { statsByRoomId, totalOnline } = useLobbyPresence();
  const { stats: myStats } = useMyStudyStats(user?.id ?? null);
  const showStreakBadge = profile?.show_streak_badge ?? true;

  const handleToggleBadgeVisibility = async () => {
    if (!profile || togglingBadge) return;
    setTogglingBadge(true);
    await updateProfile({
      display_name: profile.display_name ?? '',
      degree_program: profile.degree_program ?? 'AI',
      default_camera_on: profile.default_camera_on,
      show_streak_badge: !showStreakBadge,
    });
    setTogglingBadge(false);
  };

  const fetchRooms = useCallback(async () => {
    setLoadError(null);
    const roomsRes = await supabase
      .from('rooms')
      .select('*')
      .order('slug', { ascending: false });

    if (roomsRes.error) {
      setLoadError(roomsRes.error.message);
      setLoadingRooms(false);
      return;
    }

    const roomOrder: Record<string, number> = {
      [FIXED_ROOM_SLUGS.SILENT_LIBRARY]: 0,
      [FIXED_ROOM_SLUGS.POMODORO_25]: 1,
      [FIXED_ROOM_SLUGS.POMODORO]: 2,
      [FIXED_ROOM_SLUGS.BREAKOUT_1]: 3,
      [FIXED_ROOM_SLUGS.BREAKOUT_2]: 4,
    };

    const sortedRooms = [...(roomsRes.data ?? [])].sort((a, b) => {
      const rankA = roomOrder[a.slug] ?? 99;
      const rankB = roomOrder[b.slug] ?? 99;
      if (rankA !== rankB) return rankA - rankB;
      return a.name.localeCompare(b.name);
    });

    setRooms(sortedRooms);
    setLoadingRooms(false);
  }, []);

  useEffect(() => {
    void fetchRooms();

    const channel = supabase
      .channel(`lobby-rooms-updates-${++lobbyChannelSeq}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms' },
        () => {
          void fetchRooms();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchRooms]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const needsOnboarding = !loadingProfile && (!profile || !profile.display_name?.trim());

  const handleOpenRoomCard = (room: Room) => {
    if (preJoinConfig && preJoinConfig.roomSlug === room.slug) {
      navigate(`/room/${room.slug}`);
      return;
    }
    setSelectedRoom(room);
  };

  const handleConfirmJoin = (config: PreJoinConfig) => {
    setPreJoinConfig(config);
    setSelectedRoom(null);
    navigate(`/room/${config.roomSlug}`);
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex flex-col">
      <Navbar onOpenSettings={() => setShowProfileModal(true)} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 pt-8 sm:pt-12 pb-20 space-y-8">
        {/* Editorial Hero */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
              TH Deggendorf Live Study Rooms
            </p>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-[#0B1221]">
              Pick a room, set one goal, and focus together.
            </h1>
            <p className="text-sm sm:text-base text-[#526077]">
              Study quietly with an accountability partner, or hop into a Breakout Room when you
              want to talk.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] self-start sm:self-auto shrink-0 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
            {totalOnline} {totalOnline === 1 ? 'student' : 'students'} studying now
          </div>
        </section>

        {/* Active Backgrounded / PiP Room Banner */}
        {preJoinConfig && (
          <section className="bg-[#EFF6FF] rounded-3xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white text-[#2563EB] flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(11,18,33,0.06)]">
                <PictureInPicture2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-display font-bold text-[#0B1221] truncate">
                  Live in {activeRoomName ?? 'Study Room'}
                </p>
                <p className="text-xs text-[#1D4ED8]">
                  {isPiPActive
                    ? 'Popped out in Picture-in-Picture — return anytime or join a different room below.'
                    : 'Connected in the background — pop out, return anytime, or join a different room below.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!isPiPActive && isPiPSupported && openPiPHandler && (
                <button
                  type="button"
                  onClick={() => void openPiPHandler()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#F4F6F9] text-[#0B1221] text-xs font-semibold shadow-[0_1px_2px_rgba(11,18,33,0.06)] transition cursor-pointer"
                >
                  <PictureInPicture2 className="w-3.5 h-3.5 text-[#2563EB]" />
                  Pop Out
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate(`/room/${preJoinConfig.roomSlug}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition cursor-pointer"
              >
                Return to Room
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={requestLeaveActiveRoom}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] text-xs font-semibold transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Leave
              </button>
            </div>
          </section>
        )}

        {/* Persistent Privacy Callout */}
        <section className="bg-[#F0FDFA] rounded-3xl px-5 py-4 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0" />
          <p className="text-sm font-medium text-[#0F766E]">{PRIVACY_NOTICE}</p>
        </section>

        {/* Personal Daily Pomodoros & Rest-Day-Friendly Streak Strip */}
        <section className="bg-[#F4F6F9] rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                  Today
                </p>
                <p className="text-sm font-display font-extrabold text-[#0B1221] tabular-nums">
                  {myStats.todayPomodoros}{' '}
                  {myStats.todayPomodoros === 1 ? 'Pomodoro' : 'Pomodoros'}
                  <span className="font-sans font-medium text-xs text-[#526077] ml-1.5">
                    ({formatFocusDuration(myStats.todayFocusMinutes)})
                  </span>
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl px-4 py-3 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                  Study Streak
                </p>
                <p className="text-sm font-display font-extrabold text-[#0B1221] tabular-nums">
                  {myStats.streakDays} {myStats.streakDays === 1 ? 'day' : 'days'}
                  <span className="font-sans font-medium text-xs text-[#526077] ml-1.5">
                    · 1 rest day/wk free
                  </span>
                </p>
              </div>
            </div>
          </div>

          {profile?.display_name && (
            <button
              type="button"
              disabled={togglingBadge}
              onClick={() => void handleToggleBadgeVisibility()}
              title={
                showStreakBadge
                  ? 'Your streak badge is shown subtly on your tile in rooms — click to hide'
                  : 'Your streak badge is hidden in rooms — click to show'
              }
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer self-start sm:self-auto shrink-0 disabled:opacity-50 ${
                showStreakBadge
                  ? 'bg-white hover:bg-[#EBF0F5] text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)]'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#526077]'
              }`}
            >
              {showStreakBadge ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#0D9488]" />
                  Room badge: On
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-[#7C8BA1]" />
                  Room badge: Off
                </>
              )}
            </button>
          )}
        </section>

        {/* Error */}
        {loadError && (
          <div className="rounded-3xl bg-[#FEE2E2] p-5 text-sm font-medium text-[#BE123C]">
            Failed to load study rooms: {loadError}
          </div>
        )}

        {/* Room Cards */}
        {loadingRooms ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="bg-[#F4F6F9] rounded-3xl p-6 h-72 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-10">
            {/* Focus Rooms (Silent Library & Pomodoro) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                  Focus Rooms · Quiet Study
                </h2>
              </div>

              <div
                className={`grid grid-cols-1 gap-5 ${
                  rooms.filter((r) => r.mode !== 'discussion').length >= 3
                    ? 'md:grid-cols-3'
                    : 'md:grid-cols-2'
                }`}
              >
                {rooms
                  .filter((r) => r.mode !== 'discussion')
                  .map((room) => {
                    const stats = statsByRoomId.get(room.id) ?? {
                      participantCount: 0,
                      courseTags: [],
                      cycleAnchorMs: null,
                    };
                    const isPomodoro = room.mode === 'pomodoro';
                    const hasActiveParticipants = stats.participantCount > 0;
                    const pomoState =
                      isPomodoro && hasActiveParticipants && stats.cycleAnchorMs !== null
                        ? calculatePomodoroState(
                            new Date(stats.cycleAnchorMs).toISOString(),
                            room.focus_minutes,
                            room.break_minutes,
                            nowMs,
                          )
                        : null;

                    return (
                      <article
                        key={room.id}
                        className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col justify-between gap-6 transition hover:bg-[#EDF1F7]"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                                isPomodoro
                                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                  : 'bg-[#F0FDFA] text-[#0F766E]'
                              }`}
                            >
                              {isPomodoro ? (
                                <>
                                  <Clock className="w-3.5 h-3.5" />
                                  Synced {room.focus_minutes}/{room.break_minutes}
                                </>
                              ) : (
                                <>
                                  <VolumeX className="w-3.5 h-3.5" />
                                  Quiet Mode
                                </>
                              )}
                            </span>

                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] tabular-nums">
                              <Users className="w-3.5 h-3.5 text-[#0D9488]" />
                              {stats.participantCount} live
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <h3 className="text-2xl font-display font-extrabold text-[#0B1221]">
                              {room.name}
                            </h3>
                            <p className="text-sm text-[#526077] leading-relaxed">
                              {room.description}
                            </p>
                          </div>

                          {isPomodoro ? (
                            pomoState ? (
                              <div className="bg-white rounded-2xl px-4 py-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 text-xs font-semibold">
                                  {pomoState.phase === 'focus' ? (
                                    <>
                                      <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                                      <span className="text-[#0B1221]">Focus Block</span>
                                    </>
                                  ) : (
                                    <>
                                      <Coffee className="w-4 h-4 text-[#0D9488]" />
                                      <span className="text-[#0F766E]">
                                        {room.break_minutes}-min Break
                                      </span>
                                    </>
                                  )}
                                </div>
                                <span className="font-display font-bold text-sm text-[#0B1221] tabular-nums">
                                  {pomoState.formattedTime} left
                                </span>
                              </div>
                            ) : (
                              <div className="bg-white rounded-2xl px-4 py-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 text-xs font-medium text-[#526077]">
                                  <Clock className="w-4 h-4 text-[#7C8BA1] shrink-0" />
                                  <span>Starts when first student joins</span>
                                </div>
                                <span className="font-display font-bold text-sm text-[#526077] tabular-nums">
                                  {String(room.focus_minutes).padStart(2, '0')}:00
                                </span>
                              </div>
                            )
                          ) : (
                            <div className="bg-white rounded-2xl px-4 py-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center gap-2 text-xs font-medium text-[#526077]">
                              <MicOff className="w-4 h-4 text-[#7C8BA1] shrink-0" />
                              <span>Mics stay off — quiet like the campus library.</span>
                            </div>
                          )}

                          <div className="space-y-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7C8BA1]">
                              <BookOpen className="w-3 h-3" />
                              Active Courses
                            </span>
                            {stats.courseTags.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {stats.courseTags.slice(0, 5).map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                                {stats.courseTags.length > 5 && (
                                  <span className="px-3 py-1 rounded-full bg-[#EBF0F5] text-xs font-semibold text-[#526077] tabular-nums">
                                    +{stats.courseTags.length - 5} more
                                  </span>
                                )}
                              </div>
                            ) : (
                              <p className="text-xs text-[#7C8BA1]">
                                No course tags yet — be the first to start a block.
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenRoomCard(room)}
                          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
                        >
                          {preJoinConfig?.roomSlug === room.slug
                            ? `Return to ${room.name}`
                            : `Join ${room.name}`}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </article>
                    );
                  })}
              </div>
            </section>

            {/* Breakout Rooms (Open Mic & Chat) */}
            {rooms.some((r) => r.mode === 'discussion') && (
              <section className="space-y-4">
                <div className="space-y-1">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                    Breakout Rooms · Open Mic &amp; Chat
                  </h2>
                  <p className="text-xs text-[#7C8BA1]">
                    Need to explain a problem, debug code, or quiz each other? Hop into a
                    Breakout Room.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {rooms
                    .filter((r) => r.mode === 'discussion')
                    .map((room) => {
                      const stats = statsByRoomId.get(room.id) ?? {
                        participantCount: 0,
                        courseTags: [],
                        cycleAnchorMs: null,
                      };

                      return (
                        <article
                          key={room.id}
                          className="bg-[#F4F6F9] rounded-3xl p-6 flex flex-col justify-between gap-6 transition hover:bg-[#EDF1F7]"
                        >
                          <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#1D4ED8]">
                                <Mic className="w-3.5 h-3.5" />
                                Open Mic
                              </span>

                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)] tabular-nums">
                                <Users className="w-3.5 h-3.5 text-[#0D9488]" />
                                {stats.participantCount} live
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <h3 className="text-2xl font-display font-extrabold text-[#0B1221]">
                                {room.name}
                              </h3>
                              <p className="text-sm text-[#526077] leading-relaxed">
                                {room.description}
                              </p>
                            </div>

                            <div className="bg-white rounded-2xl px-4 py-3.5 shadow-[0_1px_2px_rgba(11,18,33,0.04)] flex items-center gap-2 text-xs font-medium text-[#526077]">
                              <MessageSquare className="w-4 h-4 text-[#0D9488] shrink-0" />
                              <span>Voice &amp; room chat stay unlocked anytime.</span>
                            </div>

                            <div className="space-y-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7C8BA1]">
                                <BookOpen className="w-3 h-3" />
                                Active Topics
                              </span>
                              {stats.courseTags.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {stats.courseTags.slice(0, 5).map((tag) => (
                                    <span
                                      key={tag}
                                      className="px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-[#7C8BA1]">
                                  Empty right now — start a discussion anytime.
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenRoomCard(room)}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] text-sm font-semibold transition cursor-pointer"
                          >
                            {preJoinConfig?.roomSlug === room.slug
                              ? `Return to ${room.name}`
                              : `Join ${room.name}`}
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </article>
                      );
                    })}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />

      {needsOnboarding && <OnboardingModal isFirstTime />}

      {!needsOnboarding && showProfileModal && (
        <OnboardingModal isFirstTime={false} onClose={() => setShowProfileModal(false)} />
      )}

      {selectedRoom && (
        <PreJoinModal
          room={selectedRoom}
          activeTags={statsByRoomId.get(selectedRoom.id)?.courseTags ?? []}
          onClose={() => setSelectedRoom(null)}
          onConfirmJoin={handleConfirmJoin}
        />
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Coffee,
  MicOff,
  ShieldCheck,
  Users,
  VolumeX,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Room, RoomSession } from '@/types/database';
import { calculatePomodoroState } from '@/lib/pomodoro';
import { FIXED_ROOM_SLUGS, PRIVACY_NOTICE } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { useRoomStore, type PreJoinConfig } from '@/store/useRoomStore';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { OnboardingModal } from '@/components/OnboardingModal';
import { PreJoinModal } from '@/components/PreJoinModal';

interface RoomLiveStats {
  participantCount: number;
  courseTags: string[];
  earliestJoinedAt: string | null;
}

export function LobbyPage() {
  const navigate = useNavigate();
  const { profile, loadingProfile } = useAuthStore();
  const { setPreJoinConfig } = useRoomStore();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeSessions, setActiveSessions] = useState<RoomSession[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const fetchLobbyData = useCallback(async () => {
    setLoadError(null);
    const [roomsRes, sessionsRes] = await Promise.all([
      supabase.from('rooms').select('*').order('slug', { ascending: false }),
      supabase.from('room_sessions').select('*').is('left_at', null),
    ]);

    if (roomsRes.error) {
      setLoadError(roomsRes.error.message);
      setLoadingRooms(false);
      return;
    }

    const roomOrder: Record<string, number> = {
      [FIXED_ROOM_SLUGS.SILENT_LIBRARY]: 0,
      [FIXED_ROOM_SLUGS.POMODORO_25]: 1,
      [FIXED_ROOM_SLUGS.POMODORO]: 2,
    };

    const sortedRooms = [...(roomsRes.data ?? [])].sort((a, b) => {
      const rankA = roomOrder[a.slug] ?? 99;
      const rankB = roomOrder[b.slug] ?? 99;
      if (rankA !== rankB) return rankA - rankB;
      return a.name.localeCompare(b.name);
    });

    setRooms(sortedRooms);
    setActiveSessions(sessionsRes.data ?? []);
    setLoadingRooms(false);
  }, []);

  useEffect(() => {
    void fetchLobbyData();

    const channel = supabase
      .channel('lobby-live-presence')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_sessions' },
        () => {
          void supabase
            .from('room_sessions')
            .select('*')
            .is('left_at', null)
            .then(({ data }) => {
              if (data) setActiveSessions(data);
            });
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rooms' },
        () => {
          void fetchLobbyData();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchLobbyData]);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const statsByRoomId = useMemo(() => {
    const map = new Map<string, RoomLiveStats>();

    for (const room of rooms) {
      const sessions = activeSessions.filter((s) => s.room_id === room.id);
      const uniqueUsers = new Set(sessions.map((s) => s.user_id));
      const tagSet = new Map<string, string>();
      for (const s of sessions) {
        const tag = s.course_tag?.trim();
        if (tag && !tagSet.has(tag.toLowerCase())) {
          tagSet.set(tag.toLowerCase(), tag);
        }
      }

      let earliestJoinedAt: string | null = null;
      for (const s of sessions) {
        if (!earliestJoinedAt || s.joined_at < earliestJoinedAt) {
          earliestJoinedAt = s.joined_at;
        }
      }

      map.set(room.id, {
        participantCount: uniqueUsers.size,
        courseTags: Array.from(tagSet.values()),
        earliestJoinedAt,
      });
    }

    return map;
  }, [rooms, activeSessions]);

  const totalOnline = useMemo(() => {
    return new Set(activeSessions.map((s) => s.user_id)).size;
  }, [activeSessions]);

  const needsOnboarding = !loadingProfile && (!profile || !profile.display_name?.trim());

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
              Pick a room, set 1 goal, and focus together.
            </h1>
            <p className="text-sm sm:text-base text-[#526077]">
              Focused rooms keep campus body-doubling lively and calm.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EBF0F5] text-xs font-semibold text-[#0B1221] self-start sm:self-auto shrink-0 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
            {totalOnline} {totalOnline === 1 ? 'student' : 'students'} studying now
          </div>
        </section>

        {/* Persistent Privacy Callout */}
        <section className="bg-[#F0FDFA] rounded-3xl px-5 py-4 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0" />
          <p className="text-sm font-medium text-[#0F766E]">{PRIVACY_NOTICE}</p>
        </section>

        {/* Error */}
        {loadError && (
          <div className="rounded-3xl bg-[#FEE2E2] p-5 text-sm font-medium text-[#BE123C]">
            Failed to load study rooms: {loadError}
          </div>
        )}

        {/* Room Cards — Borderless Cool-Alabaster Surfaces with Crisp White Inner Rows */}
        {loadingRooms ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[0, 1].map((idx) => (
              <div key={idx} className="bg-[#F4F6F9] rounded-3xl p-6 h-72 animate-pulse" />
            ))}
          </div>
        ) : (
          <section
            className={`grid grid-cols-1 gap-5 ${
              rooms.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {rooms.map((room) => {
              const stats = statsByRoomId.get(room.id) ?? {
                participantCount: 0,
                courseTags: [],
                earliestJoinedAt: null,
              };
              const isPomodoro = room.mode === 'pomodoro';
              const hasActiveParticipants = stats.participantCount > 0;
              const pomoState =
                isPomodoro && hasActiveParticipants
                  ? calculatePomodoroState(
                      stats.earliestJoinedAt ?? room.cycle_anchor_at,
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
                    {/* Top Row: Mode pill + Live count pill */}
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

                    {/* Title & Description */}
                    <div className="space-y-1.5">
                      <h2 className="text-2xl font-display font-extrabold text-[#0B1221]">
                        {room.name}
                      </h2>
                      <p className="text-sm text-[#526077] leading-relaxed">
                        {room.description}
                      </p>
                    </div>

                    {/* Crisp White Inner Row: Pomodoro Preview OR Silent Rule */}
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
                        <span>Microphones stay disabled — pure library calm.</span>
                      </div>
                    )}

                    {/* Active Course Tags */}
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

                  {/* Primary Cobalt Pill CTA */}
                  <button
                    type="button"
                    onClick={() => setSelectedRoom(room)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
                  >
                    Join {room.name}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </article>
              );
            })}
          </section>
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

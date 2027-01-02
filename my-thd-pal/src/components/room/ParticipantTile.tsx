import { useEffect, useRef, useState } from 'react';
import { VideoTrack, type TrackReference } from '@livekit/components-react';
import type { Participant } from 'livekit-client';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Mic,
  MicOff,
  MoreHorizontal,
  Pencil,
  Target,
} from 'lucide-react';
import type { ActiveParticipantSession } from '@/hooks/useRoomSessions';
import { useAuthStore } from '@/store/useAuthStore';

interface ParticipantTileProps {
  participant: Participant;
  cameraTrackRef?: TrackReference;
  sessionInfo?: ActiveParticipantSession;
  isLocal: boolean;
  isHiddenLocally?: boolean;
  compact?: boolean;
  onToggleHideLocally?: (userId: string) => void;
  onReportUser?: (userId: string, displayName: string) => void;
  onToggleLocalGoal?: () => void;
  onEditLocalGoal?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function parseDegreeFromMetadata(metadata: string | undefined): string | null {
  if (!metadata) return null;
  try {
    const parsed = JSON.parse(metadata) as { degreeProgram?: string | null };
    return parsed.degreeProgram ?? null;
  } catch {
    return null;
  }
}

export function ParticipantTile({
  participant,
  cameraTrackRef,
  sessionInfo,
  isLocal,
  isHiddenLocally = false,
  compact = false,
  onToggleHideLocally,
  onReportUser,
  onToggleLocalGoal,
  onEditLocalGoal,
}: ParticipantTileProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const localProfile = useAuthStore((s) => s.profile);
  const displayName =
    sessionInfo?.profile?.display_name ||
    participant.name ||
    participant.identity.slice(0, 8);
  const degreeProgram =
    sessionInfo?.profile?.degree_program || parseDegreeFromMetadata(participant.metadata);

  const showStreakBadge = isLocal
    ? (localProfile?.show_streak_badge ?? sessionInfo?.profile?.show_streak_badge ?? true)
    : (sessionInfo?.profile?.show_streak_badge ?? true);
  const streakDays = sessionInfo?.stats?.streakDays ?? 0;
  const todayPomodoros = sessionInfo?.stats?.todayPomodoros ?? 0;
  const shouldRenderStreak = showStreakBadge && (streakDays >= 2 || todayPomodoros >= 1);

  const goal = sessionInfo?.session.current_goal?.trim() ?? '';
  const goalCompleted = sessionInfo?.session.goal_completed ?? false;
  const courseTag = sessionInfo?.session.course_tag?.trim() ?? '';

  const hasActiveCamera = Boolean(
    !isHiddenLocally &&
      cameraTrackRef &&
      cameraTrackRef.publication &&
      !cameraTrackRef.publication.isMuted &&
      cameraTrackRef.publication.track,
  );

  const isMicEnabled = participant.isMicrophoneEnabled;

  return (
    <div
      className={`relative rounded-3xl overflow-hidden bg-[#F4F6F9] transition flex flex-col justify-between ${
        goalCompleted
          ? 'ring-2 ring-[#0D9488]'
          : participant.isSpeaking
            ? 'ring-2 ring-[#2563EB]'
            : ''
      } ${compact ? 'aspect-video min-h-[152px]' : 'aspect-video'}`}
    >
      {/* Video, Hidden Placeholder, or Camera-Off Calm Avatar */}
      {isHiddenLocally ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#F4F6F9] gap-2.5 p-4 text-center">
          <div className="w-11 h-11 rounded-full bg-white shadow-[0_1px_2px_rgba(11,18,33,0.06)] flex items-center justify-center text-[#7C8BA1]">
            <EyeOff className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-[#526077]">Video hidden locally</p>
          {onToggleHideLocally && (
            <button
              type="button"
              onClick={() => onToggleHideLocally(participant.identity)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#EBF0F5] text-[11px] font-semibold text-[#0B1221] shadow-[0_1px_2px_rgba(11,18,33,0.06)] transition cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              Show video
            </button>
          )}
        </div>
      ) : hasActiveCamera && cameraTrackRef ? (
        <VideoTrack
          trackRef={cameraTrackRef}
          data-pip-role={isLocal ? 'local' : 'remote'}
          className={`w-full h-full object-cover ${isLocal ? 'scale-x-[-1]' : ''}`}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#F4F6F9] gap-2.5 p-4">
          <div
            className={`rounded-full bg-white shadow-[0_1px_3px_rgba(11,18,33,0.06)] flex items-center justify-center font-display font-extrabold text-[#0B1221] ${
              compact ? 'w-11 h-11 text-sm' : 'w-16 h-16 text-lg'
            }`}
          >
            {getInitials(displayName)}
          </div>
          {!compact && (
            <span className="text-xs text-[#7C8BA1] font-medium">Camera off</span>
          )}
        </div>
      )}

      {/* Top Overlay: Name, Degree, Mic Status & Per-Tile Menu */}
      <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md shadow-[0_1px_3px_rgba(11,18,33,0.08)] max-w-[72%] pointer-events-none">
          <span className="text-xs font-semibold text-[#0B1221] truncate">
            {displayName}
            {isLocal ? ' (You)' : ''}
          </span>
          {degreeProgram && (
            <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-semibold shrink-0">
              {degreeProgram}
            </span>
          )}
          {shouldRenderStreak && (
            <span
              title={
                streakDays >= 2
                  ? `${streakDays}-day study streak · ${todayPomodoros} Pomodoro${todayPomodoros === 1 ? '' : 's'} today (rest-day friendly)`
                  : `${todayPomodoros} Pomodoro${todayPomodoros === 1 ? '' : 's'} completed today`
              }
              className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums shrink-0 ${
                streakDays >= 2
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#F0FDFA] text-[#0F766E]'
              }`}
            >
              <Flame className="w-2.5 h-2.5 shrink-0" />
              {streakDays >= 2 ? `${streakDays}d` : `${todayPomodoros} today`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md shadow-[0_1px_3px_rgba(11,18,33,0.08)] pointer-events-none ${
              isMicEnabled
                ? 'bg-[#0D9488] text-white'
                : 'bg-white/90 text-[#526077]'
            }`}
            title={isMicEnabled ? 'Mic on' : 'Mic muted'}
          >
            {isMicEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          </span>

          {/* Per-Tile Safety Menu (Remote Participants Only) */}
          {!isLocal && (onToggleHideLocally || onReportUser) && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label={`Options for ${displayName}`}
                className="w-7 h-7 rounded-full bg-white/90 hover:bg-white backdrop-blur-md shadow-[0_1px_3px_rgba(11,18,33,0.08)] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl p-1.5 z-20 space-y-1">
                  {onToggleHideLocally && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleHideLocally(participant.identity);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0B1221] hover:bg-[#F4F6F9] transition cursor-pointer text-left"
                    >
                      {isHiddenLocally ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#0D9488]" />
                          Show video
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-[#526077]" />
                          Hide video locally
                        </>
                      )}
                    </button>
                  )}

                  {onReportUser && (
                    <button
                      type="button"
                      onClick={() => {
                        onReportUser(participant.identity, displayName);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#BE123C] hover:bg-[#FEE2E2] transition cursor-pointer text-left"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report user
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Micro-Goal & Course Tag Overlay */}
      {(goal || courseTag || isLocal) && (
        <div className="absolute bottom-2.5 inset-x-2.5">
          <div
            className={`rounded-2xl px-3 py-2 backdrop-blur-md shadow-[0_1px_4px_rgba(11,18,33,0.08)] flex items-center justify-between gap-2 transition ${
              goalCompleted
                ? 'bg-[#F0FDFA]/95'
                : 'bg-white/92'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {isLocal && onToggleLocalGoal ? (
                <button
                  type="button"
                  onClick={onToggleLocalGoal}
                  aria-label={
                    goalCompleted ? 'Mark micro-goal as incomplete' : 'Mark micro-goal as completed'
                  }
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition cursor-pointer ${
                    goalCompleted
                      ? 'bg-[#0D9488] border-[#0D9488] text-white'
                      : 'bg-white border-[#CBD5E1] hover:border-[#0D9488] text-transparent'
                  }`}
                >
                  <Check className="w-3 h-3" strokeWidth={3} />
                </button>
              ) : goalCompleted ? (
                <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
              ) : (
                <Target className="w-3.5 h-3.5 text-[#7C8BA1] shrink-0" />
              )}

              <p
                className={`text-xs truncate font-medium ${
                  goalCompleted ? 'text-[#0F766E] line-through' : 'text-[#0B1221]'
                }`}
                title={goal}
              >
                {goal || 'Set a study goal...'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {courseTag && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[10px] font-semibold text-[#1D4ED8] max-w-[110px] truncate">
                  <BookOpen className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{courseTag}</span>
                </span>
              )}

              {isLocal && onEditLocalGoal && (
                <button
                  type="button"
                  onClick={onEditLocalGoal}
                  aria-label="Edit your micro-goal"
                  title="Edit goal for next block"
                  className="w-6 h-6 rounded-full bg-[#EBF0F5] hover:bg-[#2563EB] text-[#526077] hover:text-white flex items-center justify-center transition cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

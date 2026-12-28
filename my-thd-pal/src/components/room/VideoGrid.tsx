import { useEffect, useMemo, useState } from 'react';
import {
  useLocalParticipant,
  useParticipants,
  useTracks,
  type TrackReference,
} from '@livekit/components-react';
import { Track } from 'livekit-client';
import type { ActiveParticipantSession } from '@/hooks/useRoomSessions';
import { ParticipantTile } from '@/components/room/ParticipantTile';
import { ScreenShareTile } from '@/components/room/ScreenShareTile';

interface VideoGridProps {
  sessionsByUserId: Record<string, ActiveParticipantSession>;
  localBlurEnabled: boolean;
  hiddenUserIds: Set<string>;
  onToggleHideUser: (userId: string) => void;
  onReportUser: (userId: string, displayName: string) => void;
  onToggleLocalGoal: () => void;
  onEditLocalGoal: () => void;
}

export function VideoGrid({
  sessionsByUserId,
  localBlurEnabled,
  hiddenUserIds,
  onToggleHideUser,
  onReportUser,
  onToggleLocalGoal,
  onEditLocalGoal,
}: VideoGridProps) {
  const participants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const [spotlightIdentity, setSpotlightIdentity] = useState<string | null>(null);

  const cameraTracks = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const screenTracks = useTracks([Track.Source.ScreenShare], { onlySubscribed: false });

  const cameraByIdentity = useMemo(() => {
    const map = new Map<string, TrackReference>();
    for (const ref of cameraTracks) {
      if (ref.publication) {
        map.set(ref.participant.identity, ref as TrackReference);
      }
    }
    return map;
  }, [cameraTracks]);

  // Filter out screen shares from users hidden locally
  const activeScreenTracks = useMemo(() => {
    return screenTracks.filter(
      (ref): ref is TrackReference =>
        Boolean(
          ref.publication &&
            !ref.publication.isMuted &&
            ref.publication.track &&
            !hiddenUserIds.has(ref.participant.identity),
        ),
    );
  }, [screenTracks, hiddenUserIds]);

  // Clear spotlight automatically if the spotlighted screen share stops or is hidden
  useEffect(() => {
    if (!spotlightIdentity) return;
    const stillActive = activeScreenTracks.some(
      (ref) => ref.participant.identity === spotlightIdentity,
    );
    if (!stillActive) {
      setSpotlightIdentity(null);
    }
  }, [activeScreenTracks, spotlightIdentity]);

  const spotlightTrack = spotlightIdentity
    ? activeScreenTracks.find((ref) => ref.participant.identity === spotlightIdentity) ?? null
    : null;

  const orderedParticipants = useMemo(() => {
    return [...participants].sort((a, b) => {
      if (a.identity === localParticipant.identity) return -1;
      if (b.identity === localParticipant.identity) return 1;
      return (a.name || a.identity).localeCompare(b.name || b.identity);
    });
  }, [participants, localParticipant.identity]);

  if (spotlightTrack) {
    const presenterSession = sessionsByUserId[spotlightTrack.participant.identity];
    const presenterName =
      presenterSession?.profile?.display_name ||
      spotlightTrack.participant.name ||
      'Student';

    return (
      <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
        <div className="flex-1 min-w-0 flex flex-col">
          <ScreenShareTile
            trackRef={spotlightTrack}
            presenterName={presenterName}
            isSpotlighted
            onToggleSpotlight={() => setSpotlightIdentity(null)}
          />
        </div>

        <aside className="lg:w-72 xl:w-80 shrink-0 flex lg:flex-col gap-3 overflow-x-auto lg:overflow-y-auto pb-1 lg:pb-0 lg:max-h-[calc(100vh-11rem)]">
          {activeScreenTracks
            .filter((ref) => ref.participant.identity !== spotlightTrack.participant.identity)
            .map((ref) => {
              const name =
                sessionsByUserId[ref.participant.identity]?.profile?.display_name ||
                ref.participant.name ||
                'Student';
              return (
                <div
                  key={`screen-${ref.participant.identity}`}
                  className="w-64 lg:w-full shrink-0"
                >
                  <ScreenShareTile
                    trackRef={ref}
                    presenterName={name}
                    isSpotlighted={false}
                    onToggleSpotlight={() => setSpotlightIdentity(ref.participant.identity)}
                  />
                </div>
              );
            })}

          {orderedParticipants.map((participant) => {
            const isLocal = participant.identity === localParticipant.identity;
            return (
              <div key={participant.identity} className="w-64 lg:w-full shrink-0">
                <ParticipantTile
                  participant={participant}
                  cameraTrackRef={cameraByIdentity.get(participant.identity)}
                  sessionInfo={sessionsByUserId[participant.identity]}
                  isLocal={isLocal}
                  localBlurEnabled={localBlurEnabled}
                  isHiddenLocally={!isLocal && hiddenUserIds.has(participant.identity)}
                  compact
                  onToggleHideLocally={onToggleHideUser}
                  onReportUser={onReportUser}
                  onToggleLocalGoal={isLocal ? onToggleLocalGoal : undefined}
                  onEditLocalGoal={isLocal ? onEditLocalGoal : undefined}
                />
              </div>
            );
          })}
        </aside>
      </div>
    );
  }

  const totalTiles = orderedParticipants.length + activeScreenTracks.length;
  const gridColsClass =
    totalTiles <= 1
      ? 'grid-cols-1 max-w-2xl mx-auto w-full'
      : totalTiles === 2
        ? 'grid-cols-1 md:grid-cols-2 max-w-5xl mx-auto w-full'
        : totalTiles <= 4
          ? 'grid-cols-1 sm:grid-cols-2'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

  return (
    <div className={`grid gap-4 items-start ${gridColsClass}`}>
      {activeScreenTracks.map((ref) => {
        const presenterName =
          sessionsByUserId[ref.participant.identity]?.profile?.display_name ||
          ref.participant.name ||
          'Student';
        return (
          <ScreenShareTile
            key={`screen-${ref.participant.identity}`}
            trackRef={ref}
            presenterName={presenterName}
            isSpotlighted={false}
            onToggleSpotlight={() => setSpotlightIdentity(ref.participant.identity)}
          />
        );
      })}

      {orderedParticipants.map((participant) => {
        const isLocal = participant.identity === localParticipant.identity;
        return (
          <ParticipantTile
            key={participant.identity}
            participant={participant}
            cameraTrackRef={cameraByIdentity.get(participant.identity)}
            sessionInfo={sessionsByUserId[participant.identity]}
            isLocal={isLocal}
            localBlurEnabled={localBlurEnabled}
            isHiddenLocally={!isLocal && hiddenUserIds.has(participant.identity)}
            onToggleHideLocally={onToggleHideUser}
            onReportUser={onReportUser}
            onToggleLocalGoal={isLocal ? onToggleLocalGoal : undefined}
            onEditLocalGoal={isLocal ? onEditLocalGoal : undefined}
          />
        );
      })}
    </div>
  );
}

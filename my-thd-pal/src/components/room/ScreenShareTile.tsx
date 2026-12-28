import { VideoTrack, type TrackReference } from '@livekit/components-react';
import { Maximize2, Minimize2, Monitor } from 'lucide-react';

interface ScreenShareTileProps {
  trackRef: TrackReference;
  presenterName: string;
  isSpotlighted: boolean;
  onToggleSpotlight: () => void;
}

export function ScreenShareTile({
  trackRef,
  presenterName,
  isSpotlighted,
  onToggleSpotlight,
}: ScreenShareTileProps) {
  return (
    <div
      onClick={onToggleSpotlight}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleSpotlight();
        }
      }}
      aria-label={
        isSpotlighted
          ? `Exit spotlight for ${presenterName}'s screen`
          : `Expand ${presenterName}'s shared screen into spotlight`
      }
      className={`relative group rounded-3xl overflow-hidden bg-[#0B1221] ring-2 ring-[#2563EB]/30 hover:ring-[#2563EB] transition cursor-pointer ${
        isSpotlighted ? 'w-full h-full min-h-[55vh]' : 'aspect-video'
      }`}
    >
      <VideoTrack
        trackRef={trackRef}
        className="w-full h-full object-contain bg-[#0B1221]"
      />

      <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-sm shadow-sm text-xs font-semibold text-[#0B1221]">
          <Monitor className="w-3.5 h-3.5 text-[#2563EB]" />
          {presenterName}&apos;s Screen
        </span>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-sm shadow-sm text-xs font-semibold text-[#0B1221] group-hover:bg-[#2563EB] group-hover:text-white transition">
          {isSpotlighted ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              Exit Spotlight
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              Spotlight
            </>
          )}
        </span>
      </div>
    </div>
  );
}

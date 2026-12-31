import { useEffect, useRef, useState } from 'react';
import { VideoTrack, type TrackReference } from '@livekit/components-react';
import {
  Expand,
  Maximize2,
  Minimize2,
  Monitor,
  PanelRightClose,
  PanelRightOpen,
  Shrink,
} from 'lucide-react';

interface ScreenShareTileProps {
  trackRef: TrackReference;
  presenterName: string;
  isSpotlighted: boolean;
  sidebarVisible?: boolean;
  onToggleSidebar?: () => void;
  onToggleSpotlight: () => void;
}

export function ScreenShareTile({
  trackRef,
  presenterName,
  isSpotlighted,
  sidebarVisible = true,
  onToggleSidebar,
  onToggleSpotlight,
}: ScreenShareTileProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!containerRef.current) return;
    try {
      if (document.fullscreenElement === containerRef.current) {
        await document.exitFullscreen();
      } else {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection silently
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={isFullscreen ? undefined : onToggleSpotlight}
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
      className={`relative group overflow-hidden bg-[#070709] ring-2 ring-[#2563EB]/30 hover:ring-[#2563EB] transition ${
        isFullscreen
          ? 'w-screen h-screen rounded-none'
          : isSpotlighted
            ? 'w-full h-[calc(100vh-10.5rem)] rounded-3xl cursor-pointer'
            : 'aspect-video rounded-3xl cursor-pointer'
      }`}
    >
      <VideoTrack
        trackRef={trackRef}
        className="w-full h-full object-contain bg-[#070709]"
      />

      <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 backdrop-blur-sm shadow-sm text-xs font-semibold text-[#0B1221]">
          <Monitor className="w-3.5 h-3.5 text-[#2563EB]" />
          {presenterName}&apos;s Screen
        </span>

        <div className="flex items-center gap-1.5">
          {isSpotlighted && !isFullscreen && onToggleSidebar && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSidebar();
              }}
              title={sidebarVisible ? 'Hide participant strip for wider view' : 'Show participant strip'}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 hover:bg-[#EBF0F5] backdrop-blur-sm shadow-sm text-xs font-semibold text-[#0B1221] transition cursor-pointer"
            >
              {sidebarVisible ? (
                <>
                  <PanelRightClose className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Expand</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">People</span>
                </>
              )}
            </button>
          )}

          {isSpotlighted && (
            <button
              type="button"
              onClick={(e) => void handleToggleFullscreen(e)}
              title={isFullscreen ? 'Exit fullscreen' : 'View full screen'}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 hover:bg-[#EBF0F5] backdrop-blur-sm shadow-sm text-xs font-semibold text-[#0B1221] transition cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Shrink className="w-3.5 h-3.5" />
                  <span>Exit Fullscreen</span>
                </>
              ) : (
                <>
                  <Expand className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Fullscreen</span>
                </>
              )}
            </button>
          )}

          {!isFullscreen && (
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
          )}
        </div>
      </div>
    </div>
  );
}

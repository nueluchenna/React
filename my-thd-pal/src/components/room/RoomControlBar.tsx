import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalParticipant, useRoomContext } from '@livekit/components-react';
import { Track, type LocalVideoTrack } from 'livekit-client';
import {
  supportsBackgroundProcessors,
  type BackgroundProcessorWrapper,
} from '@livekit/track-processors';
import {
  createStudioBlurProcessor,
  STUDIO_BLUR_RADIUS,
} from '@/lib/backgroundBlur';
import {
  Camera,
  CameraOff,
  Check,
  ChevronUp,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PictureInPicture2,
  Sparkles,
  SwitchCamera,
} from 'lucide-react';
import type { RoomMode } from '@/types/database';
import type { PomodoroPhase } from '@/lib/pomodoro';
import { trackEvent } from '@/lib/analytics';
import { LIVEKIT_VIDEO_CONSTRAINTS } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { ScreenShareConfirmModal } from '@/components/room/ScreenShareConfirmModal';

interface RoomControlBarProps {
  roomSlug?: string;
  roomMode: RoomMode;
  focusMinutes?: number;
  breakMinutes?: number;
  pomodoroPhase?: PomodoroPhase;
  videoDeviceId?: string;
  localBlurEnabled: boolean;
  chatOpen: boolean;
  unreadChatCount: number;
  isPiPSupported?: boolean;
  isPiPActive?: boolean;
  onToggleBlur: () => void;
  onToggleChat: () => void;
  onTogglePiP?: () => void;
  onSelectVideoDevice?: (deviceId: string) => void;
  onLeave: () => void;
}

export function RoomControlBar({
  roomSlug,
  roomMode,
  focusMinutes = 50,
  breakMinutes = 10,
  pomodoroPhase,
  videoDeviceId,
  localBlurEnabled,
  chatOpen,
  unreadChatCount,
  isPiPSupported = false,
  isPiPActive = false,
  onToggleBlur,
  onToggleChat,
  onTogglePiP,
  onSelectVideoDevice,
  onLeave,
}: RoomControlBarProps) {
  const livekitRoom = useRoomContext();
  const currentUserId = useAuthStore((s) => s.user?.id ?? null);
  const {
    localParticipant,
    cameraTrack: cameraPublication,
    isCameraEnabled,
    isMicrophoneEnabled,
    isScreenShareEnabled,
  } = useLocalParticipant();

  const [busyControl, setBusyControl] = useState<'camera' | 'mic' | 'screen' | null>(null);
  const [blurLoading, setBlurLoading] = useState(false);
  const [showScreenConfirm, setShowScreenConfirm] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);

  const blurProcessorRef = useRef<BackgroundProcessorWrapper | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const cameraMenuRef = useRef<HTMLDivElement | null>(null);
  const blurSupported = supportsBackgroundProcessors();
  const isScreenShareSupported =
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function';

  const refreshVideoDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(devices.filter((d) => d.kind === 'videoinput' && d.deviceId));
    } catch {
      // Ignore enumeration failures
    }
  }, []);

  useEffect(() => {
    void refreshVideoDevices();
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.addEventListener) return;
    const handleDeviceChange = () => {
      void refreshVideoDevices();
    };
    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [refreshVideoDevices, isCameraEnabled]);

  useEffect(() => {
    if (!cameraMenuOpen) return;
    void refreshVideoDevices();
    const handlePointerDown = (e: MouseEvent) => {
      if (cameraMenuRef.current && !cameraMenuRef.current.contains(e.target as Node)) {
        setCameraMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCameraMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [cameraMenuOpen, refreshVideoDevices]);

  const activeTrackDeviceId =
    (cameraPublication?.track as LocalVideoTrack | undefined)?.mediaStreamTrack?.getSettings?.()
      .deviceId ??
    videoDeviceId ??
    videoDevices[0]?.deviceId;

  const isSilentRoom = roomMode === 'silent';
  const isDiscussionRoom = roomMode === 'discussion';
  const isPomodoroFocus = roomMode === 'pomodoro' && pomodoroPhase === 'focus';
  const isPomodoroBreak = roomMode === 'pomodoro' && pomodoroPhase === 'break';
  const micLocked = isSilentRoom || isPomodoroFocus;
  const canChat = isDiscussionRoom || isPomodoroBreak;

  const showNotice = (message: string) => {
    setMediaError(null);
    setNotice(message);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (micLocked && isMicrophoneEnabled) {
      void localParticipant.setMicrophoneEnabled(false);
    }
  }, [micLocked, isMicrophoneEnabled, localParticipant]);

  // Apply real WebRTC Background Blur processor to the outgoing LocalVideoTrack
  // so BOTH local preview and remote participants see a blurred background.
  useEffect(() => {
    const videoTrack =
      (cameraPublication?.track as LocalVideoTrack | undefined) ??
      (localParticipant.getTrackPublication(Track.Source.Camera)?.track as
        | LocalVideoTrack
        | undefined);

    if (!videoTrack || !isCameraEnabled) {
      return;
    }

    let cancelled = false;

    const syncBlurProcessor = async () => {
      if (localBlurEnabled) {
        if (!blurSupported) {
          setMediaError('Background blur is not supported in this browser.');
          return;
        }
        if (videoTrack.getProcessor() === blurProcessorRef.current && blurProcessorRef.current) {
          if (blurProcessorRef.current.mode !== 'background-blur') {
            setBlurLoading(true);
            try {
              await blurProcessorRef.current.switchTo({
                mode: 'background-blur',
                blurRadius: STUDIO_BLUR_RADIUS,
              });
            } finally {
              if (!cancelled) setBlurLoading(false);
            }
          }
          return;
        }
        setBlurLoading(true);
        setMediaError(null);
        try {
          const processor = createStudioBlurProcessor();
          await videoTrack.setProcessor(processor);
          if (cancelled) {
            await videoTrack.stopProcessor();
            return;
          }
          blurProcessorRef.current = processor;
        } catch (err) {
          console.error('Background blur error:', err);
          if (!cancelled) {
            setMediaError('Could not enable background blur on this device.');
          }
        } finally {
          if (!cancelled) setBlurLoading(false);
        }
      } else if (blurProcessorRef.current && videoTrack.getProcessor() === blurProcessorRef.current) {
        setBlurLoading(true);
        try {
          await blurProcessorRef.current.switchTo({ mode: 'disabled' });
        } catch (err) {
          console.error('Disable background blur error:', err);
          await videoTrack.stopProcessor().catch(() => {});
          blurProcessorRef.current = null;
        } finally {
          if (!cancelled) setBlurLoading(false);
        }
      } else if (videoTrack.getProcessor()) {
        setBlurLoading(true);
        try {
          await videoTrack.stopProcessor();
          blurProcessorRef.current = null;
        } catch (err) {
          console.error('Stop background blur error:', err);
        } finally {
          if (!cancelled) setBlurLoading(false);
        }
      }
    };

    void syncBlurProcessor();

    return () => {
      cancelled = true;
    };
  }, [localBlurEnabled, isCameraEnabled, cameraPublication, localParticipant, blurSupported]);

  const handleToggleCamera = async () => {
    if (busyControl) return;
    setMediaError(null);
    setBusyControl('camera');
    try {
      const enabling = !isCameraEnabled;
      await localParticipant.setCameraEnabled(
        enabling,
        {
          ...(videoDeviceId ? { deviceId: videoDeviceId } : { facingMode: 'user' }),
          resolution: {
            width: LIVEKIT_VIDEO_CONSTRAINTS.webcam.width,
            height: LIVEKIT_VIDEO_CONSTRAINTS.webcam.height,
            frameRate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.frameRate,
          },
        },
        {
          videoEncoding: {
            maxBitrate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.maxBitrate,
            maxFramerate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.frameRate,
          },
          simulcast: true,
        },
      );
      if (enabling && currentUserId) {
        trackEvent('camera_enabled', {
          userId: currentUserId,
          roomSlug: roomSlug ?? null,
          meta: { source: 'dock' },
        });
      }
    } catch (err) {
      console.error('Camera toggle error:', err);
      setMediaError('Could not toggle camera. Check browser camera permissions.');
    } finally {
      setBusyControl(null);
    }
  };

  const handleSelectCamera = async (device: MediaDeviceInfo, index: number) => {
    setCameraMenuOpen(false);
    setMediaError(null);
    const label = device.label?.trim() || `Camera ${index + 1}`;
    onSelectVideoDevice?.(device.deviceId);

    if (!isCameraEnabled) {
      showNotice(`Camera set to ${label} — turn on Cam to use it.`);
      return;
    }

    setBusyControl('camera');
    try {
      await livekitRoom.switchActiveDevice('videoinput', device.deviceId);
      showNotice(`Switched camera to ${label}.`);
    } catch (err) {
      console.error('Switch camera error:', err);
      setMediaError('Could not switch camera on this device.');
    } finally {
      setBusyControl(null);
    }
  };

  const handleToggleMic = async () => {
    if (busyControl) return;
    if (isSilentRoom) {
      showNotice('Microphones stay muted in Silent Library for quiet study.');
      return;
    }
    if (isPomodoroFocus) {
      showNotice(
        `Mics stay muted during the ${focusMinutes}-min focus block — they unlock automatically on the ${breakMinutes}-min break.`,
      );
      return;
    }
    setMediaError(null);
    setNotice(null);
    setBusyControl('mic');
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch (err) {
      console.error('Mic toggle error:', err);
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setMediaError('Microphone permission denied. Allow mic access in your browser address bar.');
      } else if (err instanceof DOMException && err.name === 'NotFoundError') {
        setMediaError('No microphone detected on this device.');
      } else {
        setMediaError('Could not toggle microphone. Check browser mic permissions.');
      }
    } finally {
      setBusyControl(null);
    }
  };

  const handleScreenShareClick = async () => {
    if (busyControl) return;
    setMediaError(null);

    if (!isScreenShareSupported) {
      showNotice(
        'Screen sharing is only supported on desktop browsers. On a tablet, mirror to your laptop to share.',
      );
      return;
    }

    if (isScreenShareEnabled) {
      setBusyControl('screen');
      try {
        await localParticipant.setScreenShareEnabled(false);
      } finally {
        setBusyControl(null);
      }
      return;
    }

    setShowScreenConfirm(true);
  };

  const handleConfirmScreenShare = async () => {
    setShowScreenConfirm(false);
    setMediaError(null);
    setBusyControl('screen');
    try {
      await localParticipant.setScreenShareEnabled(
        true,
        {
          audio: false,
          resolution: {
            width: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.width,
            height: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.height,
            frameRate: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.frameRate,
          },
          contentHint: 'detail',
        },
        {
          simulcast: false,
          degradationPreference: 'maintain-resolution',
          screenShareEncoding: {
            maxBitrate: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.maxBitrate,
            maxFramerate: LIVEKIT_VIDEO_CONSTRAINTS.screenShare.frameRate,
          },
        },
      );
      if (currentUserId) {
        trackEvent('screen_share_started', {
          userId: currentUserId,
          roomSlug: roomSlug ?? null,
        });
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'NotAllowedError')) {
        console.error('Screen share error:', err);
        setMediaError('Could not start screen sharing.');
      }
    } finally {
      setBusyControl(null);
    }
  };

  return (
    <>
      <div className="sticky bottom-4 z-30 flex flex-col items-center gap-2 pointer-events-none px-4">
        {notice && (
          <div
            role="status"
            className="pointer-events-auto rounded-full bg-[#0B1221] text-white px-4 py-2 text-xs font-medium shadow-xl max-w-md text-center"
          >
            {notice}
          </div>
        )}

        {mediaError && (
          <div className="pointer-events-auto rounded-full bg-[#FEE2E2] px-4 py-1.5 text-xs font-semibold text-[#BE123C] shadow-md">
            {mediaError}
          </div>
        )}

        <div className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-2 px-3 py-2.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-2xl">
          {/* Camera Toggle + In-Call Camera Switcher */}
          <div ref={cameraMenuRef} className="relative inline-flex items-center gap-1">
            <button
              type="button"
              disabled={busyControl !== null}
              onClick={() => void handleToggleCamera()}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                isCameraEnabled
                  ? 'bg-[#0D9488] hover:bg-[#0F766E] text-white'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              {isCameraEnabled ? (
                <>
                  <Camera className="w-4 h-4" />
                  <span className="hidden sm:inline">Cam On</span>
                </>
              ) : (
                <>
                  <CameraOff className="w-4 h-4 text-[#526077]" />
                  <span className="hidden sm:inline">Cam Off</span>
                </>
              )}
            </button>

            {videoDevices.length > 1 && (
              <button
                type="button"
                disabled={busyControl !== null}
                onClick={() => setCameraMenuOpen((prev) => !prev)}
                aria-expanded={cameraMenuOpen}
                aria-label="Switch camera"
                title="Switch camera"
                className={`inline-flex items-center justify-center gap-0.5 px-2.5 py-2.5 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                  cameraMenuOpen
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
                }`}
              >
                <SwitchCamera className="w-4 h-4" />
                <ChevronUp
                  className={`w-3 h-3 transition-transform ${
                    cameraMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}

            {cameraMenuOpen && videoDevices.length > 1 && (
              <div className="absolute bottom-full left-0 mb-3 w-64 rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl p-2.5 space-y-1 z-50">
                <p className="px-2.5 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#526077]">
                  Switch Camera
                </p>
                {videoDevices.map((device, idx) => {
                  const isActive = device.deviceId === activeTrackDeviceId;
                  const label = device.label?.trim() || `Camera ${idx + 1}`;
                  return (
                    <button
                      key={device.deviceId}
                      type="button"
                      onClick={() => void handleSelectCamera(device, idx)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl text-left text-xs font-semibold transition cursor-pointer ${
                        isActive
                          ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#0B1221]'
                      }`}
                    >
                      <span className="truncate">{label}</span>
                      {isActive && <Check className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Real WebRTC Background Blur Toggle */}
          {isCameraEnabled && blurSupported && (
            <button
              type="button"
              disabled={blurLoading}
              onClick={onToggleBlur}
              title="Toggle live background blur (visible to everyone)"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-60 ${
                localBlurEnabled
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              {blurLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span className="hidden md:inline">
                {blurLoading ? 'Blurring...' : localBlurEnabled ? 'Blur On' : 'Blur'}
              </span>
            </button>
          )}

          {/* Mic Toggle (clickable even when locked so students get a clear notification) */}
          {micLocked ? (
            <button
              type="button"
              onClick={() => void handleToggleMic()}
              title={
                isSilentRoom
                  ? 'Microphones are disabled in Silent Library'
                  : 'Microphones unlock during the 10-minute break'
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-xs sm:text-sm font-semibold text-[#526077] transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[#7C8BA1]" />
              <span className="hidden sm:inline">
                {isSilentRoom ? 'Mic Locked' : 'Focus Mute'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busyControl !== null}
              onClick={() => void handleToggleMic()}
              title={isMicrophoneEnabled ? 'Mute microphone' : 'Unmute microphone (Break)'}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
                isMicrophoneEnabled
                  ? 'bg-[#0D9488] hover:bg-[#0F766E] text-white'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              {isMicrophoneEnabled ? (
                <>
                  <Mic className="w-4 h-4" />
                  <span className="hidden sm:inline">Mic On</span>
                </>
              ) : (
                <>
                  <MicOff className="w-4 h-4 text-[#526077]" />
                  <span className="hidden sm:inline">Muted</span>
                </>
              )}
            </button>
          )}

          {/* Screen Share Toggle */}
          <button
            type="button"
            disabled={busyControl !== null}
            onClick={() => void handleScreenShareClick()}
            title={
              isScreenShareSupported
                ? isScreenShareEnabled
                  ? 'Stop sharing screen'
                  : 'Share your screen (1080p)'
                : 'Screen sharing is available on desktop browsers only'
            }
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
              !isScreenShareSupported
                ? 'bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#7C8BA1]'
                : isScreenShareEnabled
                  ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
            }`}
          >
            {isScreenShareEnabled ? (
              <>
                <MonitorOff className="w-4 h-4" />
                <span className="hidden sm:inline">Stop Share</span>
              </>
            ) : (
              <>
                <MonitorUp
                  className={`w-4 h-4 ${
                    isScreenShareSupported ? 'text-[#526077]' : 'text-[#7C8BA1]'
                  }`}
                />
                <span className="hidden sm:inline">
                  {isScreenShareSupported ? 'Share Screen' : 'Desktop Only'}
                </span>
              </>
            )}
          </button>

          {/* Picture-in-Picture Mini Window Toggle */}
          {isPiPSupported && onTogglePiP && (
            <button
              type="button"
              onClick={onTogglePiP}
              title={
                isPiPActive
                  ? 'Close Picture-in-Picture mini window'
                  : 'Pop out into a floating Picture-in-Picture window'
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
                isPiPActive
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              <PictureInPicture2 className="w-4 h-4" />
              <span className="hidden md:inline">{isPiPActive ? 'In PiP' : 'Pop Out'}</span>
            </button>
          )}

          {/* Room / Break Chat Toggle */}
          {(roomMode === 'pomodoro' || roomMode === 'discussion') && (
            <button
              type="button"
              onClick={() => {
                if (!canChat) {
                  showNotice(
                    `Break chat unlocks automatically during the ${breakMinutes}-min break.`,
                  );
                  return;
                }
                onToggleChat();
              }}
              title={
                isDiscussionRoom
                  ? 'Open room chat'
                  : isPomodoroBreak
                    ? 'Open break text chat'
                    : `Break chat unlocks during the ${breakMinutes}-minute break`
              }
              className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
                !canChat
                  ? 'bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077]'
                  : chatOpen
                    ? 'bg-[#0D9488] hover:bg-[#0F766E] text-white'
                    : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">
                {isDiscussionRoom ? 'Room Chat' : isPomodoroBreak ? 'Break Chat' : 'Chat Quiet'}
              </span>
              {canChat && unreadChatCount > 0 && !chatOpen && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-bold tabular-nums">
                  {unreadChatCount}
                </span>
              )}
            </button>
          )}

          <div className="w-px h-6 bg-[#E2E8F0] mx-0.5 hidden sm:block" />

          {/* Leave Room Danger Pill */}
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Leave</span>
          </button>
        </div>
      </div>

      {showScreenConfirm && (
        <ScreenShareConfirmModal
          onCancel={() => setShowScreenConfirm(false)}
          onConfirm={() => void handleConfirmScreenShare()}
        />
      )}
    </>
  );
}

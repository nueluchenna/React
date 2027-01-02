import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  CameraOff,
  MicOff,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  supportsBackgroundProcessors,
  type BackgroundProcessorWrapper,
} from '@livekit/track-processors';
import { createLocalVideoTrack, type LocalVideoTrack } from 'livekit-client';
import type { Room } from '@/types/database';
import {
  createStudioBlurProcessor,
  STUDIO_BLUR_RADIUS,
} from '@/lib/backgroundBlur';
import { LIVEKIT_VIDEO_CONSTRAINTS, PRIVACY_NOTICE } from '@/lib/constants';
import { useAuthStore } from '@/store/useAuthStore';
import type { PreJoinConfig } from '@/store/useRoomStore';

interface PreJoinModalProps {
  room: Room;
  activeTags: string[];
  onClose: () => void;
  onConfirmJoin: (config: PreJoinConfig) => void;
}

export function PreJoinModal({
  room,
  activeTags,
  onClose,
  onConfirmJoin,
}: PreJoinModalProps) {
  const { profile } = useAuthStore();

  const [cameraEnabled, setCameraEnabled] = useState(profile?.default_camera_on ?? false);
  const [backgroundBlur, setBackgroundBlur] = useState(false);
  const [blurLoading, setBlurLoading] = useState(false);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [goal, setGoal] = useState('');
  const [courseTag, setCourseTag] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackRef = useRef<LocalVideoTrack | null>(null);
  const processorRef = useRef<BackgroundProcessorWrapper | null>(null);

  const supportsCanvasBlur =
    typeof window !== 'undefined' && supportsBackgroundProcessors();
  const isBreakoutRoom = room.mode === 'discussion';

  // Enumerate available cameras
  const refreshVideoDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(cams);
    } catch {
      // Ignore enumerateDevices errors
    }
  };

  useEffect(() => {
    void refreshVideoDevices();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const stopTrack = () => {
      const track = trackRef.current;
      trackRef.current = null;
      processorRef.current = null;
      if (track) {
        void track.stopProcessor().catch(() => {});
        if (videoRef.current) {
          track.detach(videoRef.current);
        }
        track.stop();
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (!cameraEnabled) {
      stopTrack();
      setCameraError(null);
      return stopTrack;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera preview is not supported in this browser.');
      setCameraEnabled(false);
      return stopTrack;
    }

    setCameraError(null);

    createLocalVideoTrack({
      ...(selectedDeviceId ? { deviceId: selectedDeviceId } : {}),
      resolution: {
        width: LIVEKIT_VIDEO_CONSTRAINTS.webcam.width,
        height: LIVEKIT_VIDEO_CONSTRAINTS.webcam.height,
        frameRate: LIVEKIT_VIDEO_CONSTRAINTS.webcam.frameRate,
      },
    })
      .then((track) => {
        if (cancelled) {
          track.stop();
          return;
        }
        trackRef.current = track;
        if (videoRef.current) {
          track.attach(videoRef.current);
        }
        const activeTrackDeviceId = track.mediaStreamTrack.getSettings().deviceId;
        if (activeTrackDeviceId && !selectedDeviceId) {
          setSelectedDeviceId(activeTrackDeviceId);
        }
        void refreshVideoDevices();
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'Camera permission denied. You can still join with camera off.'
            : 'Could not access the selected webcam. Try switching cameras or join with camera off.';
        setCameraError(message);
        setCameraEnabled(false);
      });

    return () => {
      cancelled = true;
      stopTrack();
    };
  }, [cameraEnabled, selectedDeviceId]);

  // Apply real studio background blur directly to the pre-join preview track
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !cameraEnabled || !supportsCanvasBlur) return;

    let cancelled = false;

    const syncPreviewBlur = async () => {
      if (backgroundBlur) {
        setBlurLoading(true);
        try {
          if (processorRef.current && track.getProcessor() === processorRef.current) {
            await processorRef.current.switchTo({
              mode: 'background-blur',
              blurRadius: STUDIO_BLUR_RADIUS,
            });
          } else {
            const processor = createStudioBlurProcessor();
            await track.setProcessor(processor);
            if (cancelled) {
              await track.stopProcessor().catch(() => {});
              return;
            }
            processorRef.current = processor;
          }
        } catch (err) {
          console.error('Pre-join blur error:', err);
        } finally {
          if (!cancelled) setBlurLoading(false);
        }
      } else if (processorRef.current && track.getProcessor() === processorRef.current) {
        setBlurLoading(true);
        try {
          await processorRef.current.switchTo({ mode: 'disabled' });
        } catch {
          await track.stopProcessor().catch(() => {});
          processorRef.current = null;
        } finally {
          if (!cancelled) setBlurLoading(false);
        }
      }
    };

    void syncPreviewBlur();
    return () => {
      cancelled = true;
    };
  }, [backgroundBlur, cameraEnabled, supportsCanvasBlur, selectedDeviceId]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedGoal = goal.trim();
    if (!isBreakoutRoom && trimmedGoal.length < 3) {
      setFormError('Write one short study goal for this session (at least 3 characters).');
      return;
    }

    if (trackRef.current) {
      void trackRef.current.stopProcessor().catch(() => {});
      trackRef.current.stop();
      trackRef.current = null;
      processorRef.current = null;
    }

    onConfirmJoin({
      roomSlug: room.slug,
      goal: isBreakoutRoom ? '' : trimmedGoal,
      courseTag: isBreakoutRoom ? '' : courseTag.trim(),
      cameraEnabled,
      backgroundBlur: cameraEnabled && backgroundBlur,
      videoDeviceId: selectedDeviceId || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prejoin-title"
    >
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl space-y-5 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#1D4ED8]">
              Pre-Join Check
            </span>
            <h2
              id="prejoin-title"
              className="text-2xl font-display font-extrabold text-[#0B1221]"
            >
              Join {room.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pre-join modal"
            className="w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Preview */}
        <div className="space-y-3">
          <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-[#F4F6F9] flex items-center justify-center">
            {cameraEnabled ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-[#526077] px-4 text-center">
                <div className="w-12 h-12 rounded-full bg-white shadow-[0_1px_2px_rgba(11,18,33,0.06)] flex items-center justify-center text-[#7C8BA1]">
                  <CameraOff className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-[#0B1221]">Camera is off</p>
                <p className="text-xs text-[#526077]">
                  Turn it on to study live with your focus buddies (optional).
                </p>
              </div>
            )}

            {/* Mic Policy Badge */}
            <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-sm text-xs font-semibold text-[#0B1221] shadow-sm">
              <MicOff className="w-3.5 h-3.5 text-[#526077]" />
              {room.mode === 'silent'
                ? 'Mic locked (Silent Room)'
                : room.mode === 'discussion'
                  ? 'Open mic room (muted on join)'
                  : 'Mic muted on join'}
            </div>

            {cameraEnabled && backgroundBlur && (
              <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#2563EB] text-white text-[11px] font-semibold">
                <Sparkles className="w-3 h-3" />
                Background Blur (Live)
              </div>
            )}
          </div>

          {/* Camera, Blur & Device Selector Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCameraEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                cameraEnabled
                  ? 'bg-[#0D9488] hover:bg-[#0F766E] text-white'
                  : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
              }`}
            >
              {cameraEnabled ? (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  Camera On
                </>
              ) : (
                <>
                  <CameraOff className="w-3.5 h-3.5" />
                  Turn Camera On
                </>
              )}
            </button>

            {supportsCanvasBlur && (
              <button
                type="button"
                disabled={!cameraEnabled || blurLoading}
                onClick={() => setBackgroundBlur((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  backgroundBlur && cameraEnabled
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {blurLoading
                  ? 'Updating Blur...'
                  : backgroundBlur
                    ? 'Background Blur: On'
                    : 'Background Blur: Off'}
              </button>
            )}

            {videoDevices.length > 1 && (
              <select
                aria-label="Select camera device"
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="flex-1 min-w-[160px] bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-full px-3.5 py-2 text-xs font-medium text-[#0B1221] focus:outline-none transition"
              >
                {videoDevices.map((device, idx) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>

          {cameraError && (
            <p className="text-xs font-medium text-[#B45309] bg-[#FEF3C7] rounded-2xl px-3.5 py-2.5">
              {cameraError}
            </p>
          )}
        </div>

        {/* Goal & Course Tag Form (hidden for Breakout Rooms for instant 1-click entry) */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isBreakoutRoom && (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="micro-goal"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#526077]"
                  >
                    <Target className="w-3.5 h-3.5 text-[#0D9488]" />
                    1 Study Goal for this session
                  </label>
                  <span className="text-[11px] text-[#7C8BA1] tabular-nums">{goal.length}/140</span>
                </div>
                <input
                  id="micro-goal"
                  type="text"
                  value={goal}
                  onChange={(e) => {
                    setGoal(e.target.value.slice(0, 140));
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. Finish Control Engineering Sheet 4"
                  required
                  autoFocus
                  className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="course-tag"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#526077]"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#2563EB]" />
                  Course / Exam Tag <span className="text-[#7C8BA1] normal-case">(optional)</span>
                </label>
                <input
                  id="course-tag"
                  type="text"
                  value={courseTag}
                  onChange={(e) => setCourseTag(e.target.value.slice(0, 40))}
                  placeholder="e.g. Mathe 2, Thermodynamik, Algorithmen"
                  className="w-full bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
                />

                {activeTags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-[#7C8BA1] mr-1">Active in room:</span>
                    {activeTags.slice(0, 5).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setCourseTag(tag)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                          courseTag.trim().toLowerCase() === tag.toLowerCase()
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221]'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {formError && (
            <div className="rounded-2xl bg-[#FEE2E2] px-4 py-2.5 text-xs font-medium text-[#BE123C]">
              {formError}
            </div>
          )}

          {/* Persistent Privacy Notice */}
          <div className="rounded-2xl bg-[#F0FDFA] px-4 py-3 flex items-start gap-2.5 text-xs font-medium text-[#0F766E]">
            <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
            <span>{PRIVACY_NOTICE}</span>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-sm font-semibold text-[#0B1221] transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
            >
              {isBreakoutRoom ? 'Enter Breakout Room' : 'Enter Study Room'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

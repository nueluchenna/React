import { useCallback, useEffect, useRef, useState } from 'react';
import type { TrackReferenceOrPlaceholder } from '@livekit/components-react';
import type { Track } from 'livekit-client';

interface DocumentPiP {
  window: Window | null;
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
}

interface UseStudyPiPOptions {
  roomName: string;
  timerText: string | null;
  isBreakPhase: boolean;
  participantCount: number;
  currentGoal: string;
  goalCompleted: boolean;
  gridContainerRef: React.RefObject<HTMLElement | null>;
  cameraTracks: TrackReferenceOrPlaceholder[];
  localIdentity: string;
  isCameraEnabled: boolean;
  isScreenShareEnabled: boolean;
  isBackgrounded?: boolean;
  onToggleCamera: () => void | Promise<void>;
  onToggleScreenShare: () => void | Promise<void>;
  onReturnToRoom?: () => void;
  onLeaveRoom: () => void | Promise<void>;
}

function drawCoverVideo(
  ctx: CanvasRenderingContext2D,
  vid: HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  mirror: boolean,
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const vAspect = vid.videoWidth / vid.videoHeight;
  const cAspect = w / h;
  let sx = 0;
  let sy = 0;
  let sw = vid.videoWidth;
  let sh = vid.videoHeight;

  if (vAspect > cAspect) {
    sw = vid.videoHeight * cAspect;
    sx = (vid.videoWidth - sw) / 2;
  } else {
    sh = vid.videoWidth / cAspect;
    sy = (vid.videoHeight - sh) / 2;
  }

  if (mirror) {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(vid, sx, sy, sw, sh, 0, 0, w, h);
  } else {
    ctx.drawImage(vid, sx, sy, sw, sh, x, y, w, h);
  }
  ctx.restore();
}

function getDocumentPiP(): DocumentPiP | null {
  if (typeof window === 'undefined') return null;
  const api = (window as unknown as { documentPictureInPicture?: DocumentPiP })
    .documentPictureInPicture;
  return api ?? null;
}

const ICON_CAMERA = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>`;
const ICON_CAMERA_OFF = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/></svg>`;
const ICON_SCREEN_SHARE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 10 3-3 3 3"/><path d="M12 13V7"/><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>`;
const ICON_SCREEN_OFF = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 17H4a2 2 0 0 1-2-2V5c0-1.5 1-2 1-2"/><path d="M22 15V5a2 2 0 0 0-2-2H9"/><path d="M8 21h8"/><path d="M12 17v4"/><path d="m2 2 20 20"/></svg>`;
const ICON_RETURN_TAB = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>`;
const ICON_LEAVE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`;

interface AttachedEntry {
  track: Track;
  el: HTMLVideoElement;
}

/**
 * Floating always-on-top study pop-out window:
 * - Uses Document Picture-in-Picture (Chrome/Edge) with LiveKit video tracks attached
 *   directly to real <video> elements inside the always-visible PiP window, so remote
 *   participants NEVER freeze when you switch away from the main browser tab.
 * - Falls back to Canvas Video Picture-in-Picture on browsers without Document PiP.
 */
export function useStudyPiP({
  roomName,
  timerText,
  isBreakPhase,
  participantCount,
  currentGoal,
  goalCompleted,
  gridContainerRef,
  cameraTracks,
  localIdentity,
  isCameraEnabled,
  isScreenShareEnabled,
  isBackgrounded = false,
  onToggleCamera,
  onToggleScreenShare,
  onReturnToRoom,
  onLeaveRoom,
}: UseStudyPiPOptions) {
  const [isPiPActive, setIsPiPActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const intervalRef = useRef<number | null>(null);
  const attachedTracksRef = useRef<AttachedEntry[]>([]);
  const openedAutomaticallyRef = useRef(false);
  const isBackgroundedRef = useRef(isBackgrounded);

  useEffect(() => {
    isBackgroundedRef.current = isBackgrounded;
  }, [isBackgrounded]);

  const domRefs = useRef<{
    stage: HTMLDivElement | null;
    videoLayer: HTMLDivElement | null;
    topPill: HTMLDivElement | null;
    topDot: HTMLSpanElement | null;
    topText: HTMLSpanElement | null;
    goalPill: HTMLDivElement | null;
    camBtn: HTMLButtonElement | null;
    screenBtn: HTMLButtonElement | null;
  }>({
    stage: null,
    videoLayer: null,
    topPill: null,
    topDot: null,
    topText: null,
    goalPill: null,
    camBtn: null,
    screenBtn: null,
  });

  const latestStateRef = useRef({
    roomName,
    timerText,
    isBreakPhase,
    participantCount,
    currentGoal,
    goalCompleted,
    isCameraEnabled,
    isScreenShareEnabled,
  });

  const handlersRef = useRef({
    onToggleCamera,
    onToggleScreenShare,
    onReturnToRoom,
    onLeaveRoom,
  });

  useEffect(() => {
    handlersRef.current = {
      onToggleCamera,
      onToggleScreenShare,
      onReturnToRoom,
      onLeaveRoom,
    };
  }, [onToggleCamera, onToggleScreenShare, onReturnToRoom, onLeaveRoom]);

  const detachAllPiPTracks = useCallback(() => {
    for (const { track, el } of attachedTracksRef.current) {
      try {
        track.detach(el);
      } catch {
        // Ignore if track already ended
      }
    }
    attachedTracksRef.current = [];
  }, []);

  const syncPiPOverlays = useCallback(() => {
    const { topDot, topText, goalPill, camBtn, screenBtn } = domRefs.current;
    const state = latestStateRef.current;

    if (topDot && topText) {
      topDot.style.background = state.isBreakPhase ? '#34D399' : '#60A5FA';
      topText.textContent = state.timerText
        ? `${state.isBreakPhase ? 'Break' : 'Focus'} ${state.timerText}  ·  ${state.participantCount} live`
        : `${state.roomName}  ·  ${state.participantCount} live`;
    }

    if (goalPill) {
      if (state.currentGoal) {
        goalPill.style.display = 'inline-flex';
        goalPill.textContent = `${state.goalCompleted ? '✓ ' : '◎ '}${state.currentGoal}`;
        goalPill.dataset.completed = state.goalCompleted ? 'true' : 'false';
      } else {
        goalPill.style.display = 'none';
      }
    }

    if (camBtn) {
      camBtn.innerHTML = state.isCameraEnabled ? ICON_CAMERA : ICON_CAMERA_OFF;
      camBtn.title = state.isCameraEnabled ? 'Turn camera off' : 'Turn camera on';
      camBtn.setAttribute(
        'aria-label',
        state.isCameraEnabled ? 'Turn camera off' : 'Turn camera on',
      );
      camBtn.dataset.active = state.isCameraEnabled ? 'true' : 'false';
    }

    if (screenBtn) {
      screenBtn.innerHTML = state.isScreenShareEnabled
        ? ICON_SCREEN_OFF
        : ICON_SCREEN_SHARE;
      screenBtn.title = state.isScreenShareEnabled ? 'Stop screen share' : 'Share screen';
      screenBtn.setAttribute(
        'aria-label',
        state.isScreenShareEnabled ? 'Stop screen share' : 'Share screen',
      );
      screenBtn.dataset.active = state.isScreenShareEnabled ? 'true' : 'false';
    }
  }, []);

  // Keep Document PiP live <video> elements synced with active LiveKit camera tracks
  const syncPiPVideos = useCallback(() => {
    const pipWin = pipWindowRef.current;
    const videoLayer = domRefs.current.videoLayer;
    if (!pipWin || pipWin.closed || !videoLayer) return;

    const doc = pipWin.document;
    detachAllPiPTracks();
    videoLayer.innerHTML = '';

    const activeRefs = cameraTracks.filter(
      (ref) => ref.publication && !ref.publication.isMuted && ref.publication.track,
    );

    const localRef =
      activeRefs.find((ref) => ref.participant.identity === localIdentity) ?? null;
    const remoteRefs = activeRefs.filter(
      (ref) => ref.participant.identity !== localIdentity,
    );

    const mountVideo = (
      parent: HTMLElement,
      track: Track,
      className: string,
      mirror: boolean,
    ): HTMLVideoElement => {
      const el = doc.createElement('video');
      el.autoplay = true;
      el.playsInline = true;
      el.muted = true;
      el.className = className + (mirror ? ' mirrored' : '');
      // Append into live PiP DOM before attach() so LiveKit's isElementInPiP() sees
      // non-zero viewport dimensions immediately when adaptiveStream is active.
      parent.appendChild(el);
      track.attach(el);
      void el.play().catch(() => {});
      attachedTracksRef.current.push({ track, el });
      return el;
    };

    const state = latestStateRef.current;

    if (remoteRefs.length === 0 && !localRef) {
      const card = doc.createElement('div');
      card.className = 'empty-card';
      const big = doc.createElement('div');
      big.className = 'empty-timer';
      big.textContent = state.timerText || 'Quiet Focus';
      const sub = doc.createElement('div');
      sub.className = 'empty-sub';
      sub.textContent = `${state.participantCount} ${
        state.participantCount === 1 ? 'student' : 'students'
      } in ${state.roomName}`;
      card.append(big, sub);
      videoLayer.appendChild(card);
      return;
    }

    if (remoteRefs.length === 0 && localRef?.publication?.track) {
      // Solo with camera on: centered full-bleed self-view
      mountVideo(videoLayer, localRef.publication.track, 'main-video', true);
      return;
    }

    // 1 or 2+ remote study buddies: full-bleed centered stage (1-up or 2-up split)
    const stageGrid = doc.createElement('div');
    stageGrid.className = remoteRefs.length === 1 ? 'remote-single' : 'remote-split';
    videoLayer.appendChild(stageGrid);
    remoteRefs.slice(0, 2).forEach((ref) => {
      const track = ref.publication?.track;
      if (!track) return;
      mountVideo(stageGrid, track, 'main-video', false);
    });

    // Floating Google Meet–style self-view overlay in bottom-right corner
    if (localRef?.publication?.track) {
      const selfWrap = doc.createElement('div');
      selfWrap.className = 'self-overlay';
      videoLayer.appendChild(selfWrap);
      mountVideo(selfWrap, localRef.publication.track, 'self-video', true);
    }
  }, [cameraTracks, localIdentity, detachAllPiPTracks]);

  useEffect(() => {
    latestStateRef.current = {
      roomName,
      timerText,
      isBreakPhase,
      participantCount,
      currentGoal,
      goalCompleted,
      isCameraEnabled,
      isScreenShareEnabled,
    };
    syncPiPOverlays();
    // Update calm empty-card timer if no cameras are on in Document PiP
    if (pipWindowRef.current && !pipWindowRef.current.closed && attachedTracksRef.current.length === 0) {
      const timerEl = pipWindowRef.current.document.querySelector('.empty-timer');
      if (timerEl) {
        timerEl.textContent = timerText || 'Quiet Focus';
      }
      const subEl = pipWindowRef.current.document.querySelector('.empty-sub');
      if (subEl) {
        subEl.textContent = `${participantCount} ${
          participantCount === 1 ? 'student' : 'students'
        } in ${roomName}`;
      }
    }
  }, [
    roomName,
    timerText,
    isBreakPhase,
    participantCount,
    currentGoal,
    goalCompleted,
    isCameraEnabled,
    isScreenShareEnabled,
    syncPiPOverlays,
  ]);

  // Re-sync live attached video tracks whenever anyone joins/leaves/toggles camera while PiP is open
  useEffect(() => {
    if (isPiPActive && pipWindowRef.current && !pipWindowRef.current.closed) {
      syncPiPVideos();
    }
  }, [isPiPActive, cameraTracks, syncPiPVideos]);

  const isDocPiPSupported = Boolean(getDocumentPiP());
  const isVideoPiPSupported =
    typeof document !== 'undefined' &&
    'pictureInPictureEnabled' in document &&
    Boolean(document.pictureInPictureEnabled);
  const isSupported = isDocPiPSupported || isVideoPiPSupported;

  const stopLoop = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    detachAllPiPTracks();
    if (videoRef.current) {
      const stream = videoRef.current.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    pipWindowRef.current = null;
    openedAutomaticallyRef.current = false;
    domRefs.current = {
      stage: null,
      videoLayer: null,
      topPill: null,
      topDot: null,
      topText: null,
      goalPill: null,
      camBtn: null,
      screenBtn: null,
    };
    setIsPiPActive(false);
  }, [detachAllPiPTracks]);

  // Legacy Canvas fallback for browsers without Document PiP (Safari / Firefox)
  const drawLegacyCanvasFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    const state = latestStateRef.current;

    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, width, height);

    const container = gridContainerRef.current;
    const allLiveVideos = container
      ? Array.from(container.querySelectorAll('video')).filter(
          (v) => v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0,
        )
      : [];

    const localVideo = allLiveVideos.find((v) => v.dataset.pipRole === 'local') ?? null;
    const remoteVideos = allLiveVideos.filter((v) => v !== localVideo);

    if (remoteVideos.length === 0 && !localVideo) {
      ctx.fillStyle = '#121216';
      ctx.beginPath();
      ctx.roundRect(14, 14, width - 28, height - 28, 22);
      ctx.fill();

      ctx.fillStyle = '#F4F4F5';
      ctx.font = '800 54px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.textBaseline = 'middle';
      const bigText = state.timerText || 'Quiet Focus';
      const bigW = ctx.measureText(bigText).width;
      ctx.fillText(bigText, width / 2 - bigW / 2, height / 2 - 12);

      ctx.fillStyle = '#A1A1AA';
      ctx.font = '600 15px Inter, sans-serif';
      const subText = `${state.participantCount} ${
        state.participantCount === 1 ? 'student' : 'students'
      } in ${state.roomName}`;
      const subW = ctx.measureText(subText).width;
      ctx.fillText(subText, width / 2 - subW / 2, height / 2 + 32);
    } else if (remoteVideos.length === 0 && localVideo) {
      drawCoverVideo(ctx, localVideo, 0, 0, width, height, 0, true);
    } else {
      const visibleRemotes = remoteVideos.slice(0, 2);
      const gap = visibleRemotes.length === 2 ? 6 : 0;
      const tileW = (width - gap) / visibleRemotes.length;
      visibleRemotes.forEach((vid, idx) => {
        drawCoverVideo(ctx, vid, idx * (tileW + gap), 0, tileW, height, 0, false);
      });
      if (localVideo) {
        const pipW = 152;
        const pipH = 88;
        const pipX = width - pipW - 14;
        const pipY = height - pipH - 14;
        drawCoverVideo(ctx, localVideo, pipX, pipY, pipW, pipH, 12, true);
      }
    }
  }, [gridContainerRef]);

  const togglePiP = useCallback(async () => {
    if (!isSupported) return;

    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
      stopLoop();
      return;
    }

    if (document.pictureInPictureElement) {
      try {
        await document.exitPictureInPicture();
      } finally {
        stopLoop();
      }
      return;
    }

    const docPiP = getDocumentPiP();

    // --- Preferred: Freeze-proof Interactive Document Picture-in-Picture (Chrome / Edge) ---
    if (docPiP) {
      try {
        const pipWin = await docPiP.requestWindow({ width: 420, height: 292 });
        pipWindowRef.current = pipWin;

        const doc = pipWin.document;
        doc.title = `${latestStateRef.current.roomName} · Study Pop-Out`;

        const style = doc.createElement('style');
        style.textContent = `
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            background: #070709;
            color: #F4F4F5;
            font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif;
            height: 100vh;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            user-select: none;
          }
          .stage {
            flex: 1;
            min-height: 0;
            position: relative;
            background: #070709;
            overflow: hidden;
          }
          .video-layer {
            width: 100%;
            height: 100%;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .remote-single {
            width: 100%;
            height: 100%;
          }
          .remote-split {
            width: 100%;
            height: 100%;
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 4px;
            background: #070709;
          }
          .main-video {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
            background: #0E0E12;
          }
          .mirrored {
            transform: scaleX(-1);
          }
          .self-overlay {
            position: absolute;
            right: 12px;
            bottom: 12px;
            width: 112px;
            height: 66px;
            border-radius: 12px;
            overflow: hidden;
            border: 1.5px solid rgba(255, 255, 255, 0.72);
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55);
            background: #121216;
            z-index: 5;
          }
          .self-video {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
          }
          .empty-card {
            width: calc(100% - 24px);
            height: calc(100% - 24px);
            border-radius: 20px;
            background: #121216;
            border: 1px solid rgba(255, 255, 255, 0.08);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 6px;
            text-align: center;
            padding: 16px;
          }
          .empty-timer {
            font-size: 36px;
            font-weight: 800;
            letter-spacing: -0.03em;
            font-variant-numeric: tabular-nums;
            color: #F4F4F5;
          }
          .empty-sub {
            font-size: 12px;
            font-weight: 600;
            color: #A1A1AA;
          }
          .top-pill {
            position: absolute;
            top: 10px;
            left: 10px;
            z-index: 10;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 6px 11px;
            border-radius: 999px;
            background: rgba(10, 10, 13, 0.78);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.08);
            font-size: 11.5px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            color: #F4F4F5;
          }
          .top-dot {
            width: 7px;
            height: 7px;
            border-radius: 999px;
            flex-shrink: 0;
          }
          .goal-pill {
            position: absolute;
            left: 10px;
            bottom: 10px;
            z-index: 10;
            max-width: calc(100% - 140px);
            padding: 5px 11px;
            border-radius: 999px;
            background: rgba(10, 10, 13, 0.78);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.08);
            font-size: 11px;
            font-weight: 600;
            color: #FFFFFF;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .goal-pill[data-completed="true"] {
            background: rgba(13, 148, 136, 0.9);
            border-color: transparent;
          }
          .controls {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 12px;
            padding: 10px 12px;
            background: #0E0E12;
            border-top: 1px solid rgba(255, 255, 255, 0.08);
          }
          button {
            appearance: none;
            width: 40px;
            height: 40px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border: 1px solid rgba(255, 255, 255, 0.09);
            background: #18181E;
            color: #F4F4F5;
            border-radius: 999px;
            cursor: pointer;
            transition: background 0.15s ease, color 0.15s ease, transform 0.12s ease;
          }
          button:hover { background: #24242C; }
          button:active { transform: scale(0.95); }
          button[data-active="true"] {
            background: #F4F4F5;
            color: #09090B;
            border-color: transparent;
          }
          button.leave {
            background: rgba(244, 63, 94, 0.16);
            color: #FB7185;
            border-color: rgba(244, 63, 94, 0.24);
          }
          button.leave:hover {
            background: rgba(244, 63, 94, 0.28);
          }
        `;
        doc.head.appendChild(style);

        const stage = doc.createElement('div');
        stage.className = 'stage';

        const videoLayer = doc.createElement('div');
        videoLayer.className = 'video-layer';

        const topPill = doc.createElement('div');
        topPill.className = 'top-pill';
        const topDot = doc.createElement('span');
        topDot.className = 'top-dot';
        const topText = doc.createElement('span');
        topPill.append(topDot, topText);

        const goalPill = doc.createElement('div');
        goalPill.className = 'goal-pill';

        stage.append(videoLayer, topPill, goalPill);

        const controls = doc.createElement('div');
        controls.className = 'controls';

        const camBtn = doc.createElement('button');
        camBtn.type = 'button';
        camBtn.addEventListener('click', () => {
          void handlersRef.current.onToggleCamera();
        });

        const screenBtn = doc.createElement('button');
        screenBtn.type = 'button';
        screenBtn.addEventListener('click', () => {
          void handlersRef.current.onToggleScreenShare();
        });

        const returnBtn = doc.createElement('button');
        returnBtn.type = 'button';
        returnBtn.innerHTML = ICON_RETURN_TAB;
        returnBtn.title = 'Back to full study room';
        returnBtn.setAttribute('aria-label', 'Back to full study room');
        returnBtn.addEventListener('click', () => {
          pipWin.close();
          window.focus();
          handlersRef.current.onReturnToRoom?.();
        });

        const leaveBtn = doc.createElement('button');
        leaveBtn.type = 'button';
        leaveBtn.className = 'leave';
        leaveBtn.innerHTML = ICON_LEAVE;
        leaveBtn.title = 'Leave study room';
        leaveBtn.setAttribute('aria-label', 'Leave study room');
        leaveBtn.addEventListener('click', () => {
          pipWin.close();
          void handlersRef.current.onLeaveRoom();
        });

        controls.append(camBtn, screenBtn, returnBtn, leaveBtn);
        doc.body.append(stage, controls);

        domRefs.current = {
          stage,
          videoLayer,
          topPill,
          topDot,
          topText,
          goalPill,
          camBtn,
          screenBtn,
        };

        syncPiPOverlays();
        syncPiPVideos();

        pipWin.addEventListener('pagehide', stopLoop);
        setIsPiPActive(true);
        return;
      } catch (err) {
        console.error('Document PiP error, falling back to Video PiP:', err);
        stopLoop();
      }
    }

    // --- Fallback: Legacy Video Picture-in-Picture ---
    if (!isVideoPiPSupported) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      canvasRef.current = canvas;

      if (!videoRef.current) {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.addEventListener('leavepictureinpicture', stopLoop);
        videoRef.current = video;
      }

      drawLegacyCanvasFrame();
      const stream = canvasRef.current.captureStream(15);
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      intervalRef.current = window.setInterval(drawLegacyCanvasFrame, 66);
      await videoRef.current.requestPictureInPicture();
      setIsPiPActive(true);
    } catch (err) {
      console.error('PiP error:', err);
      stopLoop();
    }
  }, [
    isSupported,
    isVideoPiPSupported,
    drawLegacyCanvasFrame,
    stopLoop,
    syncPiPOverlays,
    syncPiPVideos,
  ]);

  const openPiP = useCallback(
    async (options?: { auto?: boolean }) => {
      if (!isSupported) return false;
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        if (!options?.auto) {
          openedAutomaticallyRef.current = false;
          pipWindowRef.current.focus();
        }
        return true;
      }
      if (document.pictureInPictureElement) {
        if (!options?.auto) {
          openedAutomaticallyRef.current = false;
        }
        return true;
      }
      openedAutomaticallyRef.current = Boolean(options?.auto);
      await togglePiP();
      return true;
    },
    [isSupported, togglePiP],
  );

  // Keep OS / Browser MediaSession metadata synced with room name & Pomodoro timer
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof MediaMetadata === 'undefined') return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: timerText
          ? `${isBreakPhase ? 'Break' : 'Focus'} ${timerText} · ${roomName}`
          : roomName,
        artist: 'THD StudyRoom',
      });
    } catch {
      // Ignore MediaMetadata errors on unsupported browsers
    }
  }, [roomName, timerText, isBreakPhase]);

  // 1) Official Chromium Automatic Picture-in-Picture (Google Meet style on tab switch / occlusion
  //    whenever camera or microphone capture is active via getUserMedia).
  useEffect(() => {
    if (!isSupported || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }
    const action = 'enterpictureinpicture' as MediaSessionAction;
    try {
      navigator.mediaSession.setActionHandler(action, () => {
        void openPiP({ auto: true });
      });
      return () => {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          // Ignore cleanup errors
        }
      };
    } catch {
      // Browser does not support 'enterpictureinpicture' MediaSession action
      return;
    }
  }, [isSupported, openPiP]);

  // 2) Window minimize / tab-hide fallback when transient user activation is active,
  //    plus auto-docking when returning to the visible StudyRoom tab.
  useEffect(() => {
    if (!isSupported || typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const alreadyOpen =
          Boolean(pipWindowRef.current && !pipWindowRef.current.closed) ||
          Boolean(document.pictureInPictureElement);
        if (alreadyOpen) return;

        // If user clicked in the room recently (transient user activation still valid),
        // we can pop out PiP immediately on window minimize even when camera & mic are off.
        const ua = (
          navigator as Navigator & { userActivation?: { isActive: boolean } }
        ).userActivation;
        if (ua?.isActive) {
          void openPiP({ auto: true });
        }
      } else if (document.visibilityState === 'visible') {
        // Auto-dock back into the full room when returning, unless backgrounded in the Lobby
        // or manually popped out by the user.
        if (openedAutomaticallyRef.current && !isBackgroundedRef.current) {
          if (pipWindowRef.current && !pipWindowRef.current.closed) {
            pipWindowRef.current.close();
          } else if (
            document.pictureInPictureElement &&
            document.pictureInPictureElement === videoRef.current
          ) {
            void document.exitPictureInPicture().catch(() => {});
          }
          stopLoop();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isSupported, openPiP, stopLoop]);

  useEffect(() => {
    return () => {
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.close();
      }
      if (
        document.pictureInPictureElement &&
        document.pictureInPictureElement === videoRef.current
      ) {
        void document.exitPictureInPicture();
      }
      stopLoop();
    };
  }, [stopLoop]);

  return { isPiPSupported: isSupported, isPiPActive, togglePiP, openPiP };
}

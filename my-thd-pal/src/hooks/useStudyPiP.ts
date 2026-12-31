import { useCallback, useEffect, useRef, useState } from 'react';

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
  isCameraEnabled: boolean;
  isScreenShareEnabled: boolean;
  onToggleCamera: () => void | Promise<void>;
  onToggleScreenShare: () => void | Promise<void>;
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
const ICON_LEAVE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`;

/**
 * Floating always-on-top study pop-out window:
 * - Uses Document Picture-in-Picture (Chrome/Edge) for real interactive controls:
 *   Camera On/Off, Share Screen, and Leave Room right inside the pop-out.
 * - Gracefully falls back to standard Video Picture-in-Picture on other browsers.
 */
export function useStudyPiP({
  roomName,
  timerText,
  isBreakPhase,
  participantCount,
  currentGoal,
  goalCompleted,
  gridContainerRef,
  isCameraEnabled,
  isScreenShareEnabled,
  onToggleCamera,
  onToggleScreenShare,
  onLeaveRoom,
}: UseStudyPiPOptions) {
  const [isPiPActive, setIsPiPActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const intervalRef = useRef<number | null>(null);
  const controlsRef = useRef<{
    camBtn: HTMLButtonElement | null;
    screenBtn: HTMLButtonElement | null;
  }>({ camBtn: null, screenBtn: null });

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
    onLeaveRoom,
  });

  useEffect(() => {
    handlersRef.current = { onToggleCamera, onToggleScreenShare, onLeaveRoom };
  }, [onToggleCamera, onToggleScreenShare, onLeaveRoom]);

  const syncControlButtons = useCallback(() => {
    const { camBtn, screenBtn } = controlsRef.current;
    const { isCameraEnabled: camOn, isScreenShareEnabled: screenOn } = latestStateRef.current;

    if (camBtn) {
      camBtn.innerHTML = camOn ? ICON_CAMERA : ICON_CAMERA_OFF;
      camBtn.title = camOn ? 'Turn camera off' : 'Turn camera on';
      camBtn.setAttribute('aria-label', camOn ? 'Turn camera off' : 'Turn camera on');
      camBtn.dataset.active = camOn ? 'true' : 'false';
    }
    if (screenBtn) {
      screenBtn.innerHTML = screenOn ? ICON_SCREEN_OFF : ICON_SCREEN_SHARE;
      screenBtn.title = screenOn ? 'Stop screen share' : 'Share screen';
      screenBtn.setAttribute('aria-label', screenOn ? 'Stop screen share' : 'Share screen');
      screenBtn.dataset.active = screenOn ? 'true' : 'false';
    }
  }, []);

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
    syncControlButtons();
  }, [
    roomName,
    timerText,
    isBreakPhase,
    participantCount,
    currentGoal,
    goalCompleted,
    isCameraEnabled,
    isScreenShareEnabled,
    syncControlButtons,
  ]);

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
    if (videoRef.current) {
      const stream = videoRef.current.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    pipWindowRef.current = null;
    controlsRef.current = { camBtn: null, screenBtn: null };
    setIsPiPActive(false);
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    const state = latestStateRef.current;

    // Minimal obsidian canvas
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
      ctx.roundRect(14, 14, width - 28, height - 28, 20);
      ctx.fill();

      ctx.fillStyle = '#F4F4F5';
      ctx.font = '800 52px "Plus Jakarta Sans", Inter, sans-serif';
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
      ctx.fillText(subText, width / 2 - subW / 2, height / 2 + 30);
    } else if (remoteVideos.length === 0 && localVideo) {
      drawCoverVideo(ctx, localVideo, 0, 0, width, height, 0, true);
    } else if (remoteVideos.length === 1) {
      drawCoverVideo(ctx, remoteVideos[0], 0, 0, width, height, 0, false);

      if (localVideo) {
        const pipW = 156;
        const pipH = 90;
        const pipX = width - pipW - 14;
        const pipY = height - pipH - 14;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#070709';
        ctx.beginPath();
        ctx.roundRect(pipX, pipY, pipW, pipH, 12);
        ctx.fill();
        ctx.restore();

        drawCoverVideo(ctx, localVideo, pipX, pipY, pipW, pipH, 12, true);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(pipX, pipY, pipW, pipH, 12);
        ctx.stroke();
      }
    } else {
      const visibleRemotes = remoteVideos.slice(0, 2);
      const gap = 6;
      const tileW = (width - gap) / 2;
      visibleRemotes.forEach((vid, idx) => {
        drawCoverVideo(ctx, vid, idx * (tileW + gap), 0, tileW, height, 0, false);
      });

      if (localVideo) {
        const pipW = 140;
        const pipH = 82;
        const pipX = width - pipW - 14;
        const pipY = height - pipH - 14;

        drawCoverVideo(ctx, localVideo, pipX, pipY, pipW, pipH, 12, true);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(pipX, pipY, pipW, pipH, 12);
        ctx.stroke();
      }
    }

    // Top Floating Smoked-Glass Timer Pill
    const pillH = 32;
    const pillY = 12;
    const topLabel = state.timerText
      ? `${state.isBreakPhase ? 'Break' : 'Focus'} ${state.timerText}  ·  ${state.participantCount} live`
      : `${state.roomName}  ·  ${state.participantCount} live`;

    ctx.font = '600 13px Inter, sans-serif';
    ctx.textBaseline = 'middle';
    const topTextW = ctx.measureText(topLabel).width;
    const topPillW = topTextW + 36;
    const topPillX = 12;

    ctx.fillStyle = 'rgba(10, 10, 13, 0.8)';
    ctx.beginPath();
    ctx.roundRect(topPillX, pillY, topPillW, pillH, 999);
    ctx.fill();

    ctx.fillStyle = state.isBreakPhase ? '#34D399' : '#60A5FA';
    ctx.beginPath();
    ctx.arc(topPillX + 15, pillY + pillH / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F4F4F5';
    ctx.fillText(topLabel, topPillX + 26, pillY + pillH / 2);

    // Bottom-Left Floating Micro-Goal Pill
    if (state.currentGoal) {
      const hasCornerSelfView = remoteVideos.length >= 1 && Boolean(localVideo);
      const maxGoalPillW = hasCornerSelfView ? width - 190 : width - 24;
      const prefix = state.goalCompleted ? '✓ ' : '◎ ';
      let goalStr = `${prefix}${state.currentGoal}`;

      ctx.font = '600 12px Inter, sans-serif';
      while (ctx.measureText(goalStr).width > maxGoalPillW - 24 && goalStr.length > 8) {
        goalStr = `${goalStr.slice(0, -2)}…`;
      }

      const goalPillW = Math.min(maxGoalPillW, ctx.measureText(goalStr).width + 24);
      const goalPillH = 30;
      const goalPillX = 12;
      const goalPillY = height - goalPillH - 12;

      ctx.fillStyle = state.goalCompleted
        ? 'rgba(16, 185, 129, 0.88)'
        : 'rgba(10, 10, 13, 0.8)';
      ctx.beginPath();
      ctx.roundRect(goalPillX, goalPillY, goalPillW, goalPillH, 999);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(goalStr, goalPillX + 12, goalPillY + goalPillH / 2);
    }
  }, [gridContainerRef]);

  const togglePiP = useCallback(async () => {
    if (!isSupported) return;

    // Close if already open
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

    // --- Preferred: Interactive Document Picture-in-Picture (Chrome / Edge) ---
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
            display: flex;
            align-items: center;
            justify-content: center;
          }
          canvas {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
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

        const canvas = doc.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        canvasRef.current = canvas;
        stage.appendChild(canvas);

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

        controls.append(camBtn, screenBtn, leaveBtn);
        doc.body.append(stage, controls);

        controlsRef.current = { camBtn, screenBtn };
        syncControlButtons();

        pipWin.addEventListener('pagehide', stopLoop);

        drawFrame();
        intervalRef.current = window.setInterval(drawFrame, 66);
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

      drawFrame();
      const stream = canvasRef.current.captureStream(15);
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      intervalRef.current = window.setInterval(drawFrame, 66);
      await videoRef.current.requestPictureInPicture();
      setIsPiPActive(true);
    } catch (err) {
      console.error('PiP error:', err);
      stopLoop();
    }
  }, [isSupported, isVideoPiPSupported, drawFrame, stopLoop, syncControlButtons]);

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

  return { isPiPSupported: isSupported, isPiPActive, togglePiP };
}

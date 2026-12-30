import { useCallback, useEffect, useRef, useState } from 'react';

interface UseStudyPiPOptions {
  roomName: string;
  timerText: string | null;
  isBreakPhase: boolean;
  participantCount: number;
  currentGoal: string;
  goalCompleted: boolean;
  gridContainerRef: React.RefObject<HTMLElement | null>;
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

/**
 * Google Meet–style floating always-on-top Picture-in-Picture window:
 * - Centered full-bleed stage (remote study buddy when with others, or your own camera when solo)
 * - Sleek rounded self-view overlay in the bottom-right corner when studying with others
 * - Floating translucent glass timer pill (top) and micro-goal pill (bottom-left)
 */
export function useStudyPiP({
  roomName,
  timerText,
  isBreakPhase,
  participantCount,
  currentGoal,
  goalCompleted,
  gridContainerRef,
}: UseStudyPiPOptions) {
  const [isPiPActive, setIsPiPActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const intervalRef = useRef<number | null>(null);
  const latestStateRef = useRef({
    roomName,
    timerText,
    isBreakPhase,
    participantCount,
    currentGoal,
    goalCompleted,
  });

  useEffect(() => {
    latestStateRef.current = {
      roomName,
      timerText,
      isBreakPhase,
      participantCount,
      currentGoal,
      goalCompleted,
    };
  }, [roomName, timerText, isBreakPhase, participantCount, currentGoal, goalCompleted]);

  const isSupported =
    typeof document !== 'undefined' &&
    'pictureInPictureEnabled' in document &&
    Boolean(document.pictureInPictureEnabled);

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
    setIsPiPActive(false);
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    const state = latestStateRef.current;

    // Clean deep obsidian base
    ctx.fillStyle = '#0B1221';
    ctx.fillRect(0, 0, width, height);

    const container = gridContainerRef.current;
    const allLiveVideos = container
      ? Array.from(container.querySelectorAll('video')).filter(
          (v) => v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0,
        )
      : [];

    const localVideo = allLiveVideos.find((v) => v.dataset.pipRole === 'local') ?? null;
    const remoteVideos = allLiveVideos.filter((v) => v !== localVideo);

    // --- 1. Main Full-Bleed Centered Stage (Google Meet layout) ---
    if (remoteVideos.length === 0 && !localVideo) {
      // Calm centered timer card when all cameras are off
      ctx.fillStyle = '#131C31';
      ctx.beginPath();
      ctx.roundRect(14, 14, width - 28, height - 28, 22);
      ctx.fill();

      ctx.fillStyle = '#F4F6F9';
      ctx.font = '800 54px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.textBaseline = 'middle';
      const bigText = state.timerText || 'Quiet Focus';
      const bigW = ctx.measureText(bigText).width;
      ctx.fillText(bigText, width / 2 - bigW / 2, height / 2 - 12);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 15px Inter, sans-serif';
      const subText = `${state.participantCount} ${
        state.participantCount === 1 ? 'student' : 'students'
      } in ${state.roomName}`;
      const subW = ctx.measureText(subText).width;
      ctx.fillText(subText, width / 2 - subW / 2, height / 2 + 32);
    } else if (remoteVideos.length === 0 && localVideo) {
      // Solo with camera on: your own video centered full-bleed
      drawCoverVideo(ctx, localVideo, 0, 0, width, height, 0, true);
    } else if (remoteVideos.length === 1) {
      // 1 remote buddy: buddy centered full-bleed + your self-view floating in bottom-right corner
      drawCoverVideo(ctx, remoteVideos[0], 0, 0, width, height, 0, false);

      if (localVideo) {
        const pipW = 164;
        const pipH = 96;
        const pipX = width - pipW - 14;
        const pipY = height - pipH - 14;

        // Subtle drop shadow behind floating self-view
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#0B1221';
        ctx.beginPath();
        ctx.roundRect(pipX, pipY, pipW, pipH, 14);
        ctx.fill();
        ctx.restore();

        drawCoverVideo(ctx, localVideo, pipX, pipY, pipW, pipH, 14, true);

        // Crisp subtle border around floating self-view
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pipX, pipY, pipW, pipH, 14);
        ctx.stroke();
      }
    } else {
      // 2+ remote buddies: neat 2-up centered split + floating self-view overlay in bottom-right
      const visibleRemotes = remoteVideos.slice(0, 2);
      const gap = 6;
      const tileW = (width - gap) / 2;
      visibleRemotes.forEach((vid, idx) => {
        drawCoverVideo(ctx, vid, idx * (tileW + gap), 0, tileW, height, 0, false);
      });

      if (localVideo) {
        const pipW = 148;
        const pipH = 86;
        const pipX = width - pipW - 14;
        const pipY = height - pipH - 14;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#0B1221';
        ctx.beginPath();
        ctx.roundRect(pipX, pipY, pipW, pipH, 14);
        ctx.fill();
        ctx.restore();

        drawCoverVideo(ctx, localVideo, pipX, pipY, pipW, pipH, 14, true);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(pipX, pipY, pipW, pipH, 14);
        ctx.stroke();
      }
    }

    // --- 2. Top Floating Glass Timer & Live Pill (Overlay) ---
    const pillH = 34;
    const pillY = 14;
    const topLabel = state.timerText
      ? `${state.isBreakPhase ? 'Break' : 'Focus'} ${state.timerText}  ·  ${state.participantCount} live`
      : `${state.roomName}  ·  ${state.participantCount} live`;

    ctx.font = '700 13px Inter, sans-serif';
    ctx.textBaseline = 'middle';
    const topTextW = ctx.measureText(topLabel).width;
    const topPillW = topTextW + 38;
    const topPillX = 14;

    ctx.fillStyle = 'rgba(11, 18, 33, 0.78)';
    ctx.beginPath();
    ctx.roundRect(topPillX, pillY, topPillW, pillH, 999);
    ctx.fill();

    // Live dot
    ctx.fillStyle = state.isBreakPhase ? '#0D9488' : '#2563EB';
    ctx.beginPath();
    ctx.arc(topPillX + 16, pillY + pillH / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(topLabel, topPillX + 27, pillY + pillH / 2);

    // --- 3. Bottom-Left Floating Micro-Goal Pill (Overlay) ---
    if (state.currentGoal) {
      const hasCornerSelfView = remoteVideos.length >= 1 && Boolean(localVideo);
      const maxGoalPillW = hasCornerSelfView ? width - 200 : width - 28;
      const prefix = state.goalCompleted ? '✓ ' : '◎ ';
      let goalStr = `${prefix}${state.currentGoal}`;

      ctx.font = '600 12px Inter, sans-serif';
      while (ctx.measureText(goalStr).width > maxGoalPillW - 26 && goalStr.length > 8) {
        goalStr = `${goalStr.slice(0, -2)}…`;
      }

      const goalPillW = Math.min(maxGoalPillW, ctx.measureText(goalStr).width + 26);
      const goalPillH = 32;
      const goalPillX = 14;
      const goalPillY = height - goalPillH - 14;

      ctx.fillStyle = state.goalCompleted
        ? 'rgba(13, 148, 136, 0.92)'
        : 'rgba(11, 18, 33, 0.78)';
      ctx.beginPath();
      ctx.roundRect(goalPillX, goalPillY, goalPillW, goalPillH, 999);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(goalStr, goalPillX + 13, goalPillY + goalPillH / 2);
    }
  }, [gridContainerRef]);

  const togglePiP = useCallback(async () => {
    if (!isSupported) return;

    if (document.pictureInPictureElement) {
      try {
        await document.exitPictureInPicture();
      } finally {
        stopLoop();
      }
      return;
    }

    try {
      if (!canvasRef.current) {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 360;
        canvasRef.current = canvas;
      }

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
  }, [isSupported, drawFrame, stopLoop]);

  useEffect(() => {
    return () => {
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

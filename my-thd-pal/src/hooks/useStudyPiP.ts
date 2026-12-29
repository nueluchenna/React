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

/**
 * Provides a floating always-on-top Picture-in-Picture window showing the
 * synced Pomodoro timer, live study-buddy camera tiles, and current micro-goal
 * while the student works in other apps (VS Code, PDFs, Overleaf, etc.).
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

    // Background canvas (clean deep navy for high contrast in small PiP window)
    ctx.fillStyle = '#0B1221';
    ctx.fillRect(0, 0, width, height);

    // Top bar (46px)
    const headerH = 46;
    const footerH = 42;
    ctx.fillStyle = '#131C31';
    ctx.fillRect(0, 0, width, headerH);

    // Room name + live dot
    ctx.fillStyle = '#0D9488';
    ctx.beginPath();
    ctx.arc(20, headerH / 2, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F4F6F9';
    ctx.font = '700 15px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.roomName, 34, headerH / 2);

    // Timer & live count on right
    const rightText = state.timerText
      ? `${state.isBreakPhase ? 'Break' : 'Focus'} ${state.timerText}  ·  ${state.participantCount} live`
      : `${state.participantCount} live`;
    ctx.fillStyle = state.isBreakPhase ? '#5EEAD4' : '#93C5FD';
    ctx.font = '700 14px Inter, sans-serif';
    const textWidth = ctx.measureText(rightText).width;
    ctx.fillText(rightText, width - textWidth - 16, headerH / 2);

    // Collect active video elements from the study room grid (up to 4 tiles)
    const container = gridContainerRef.current;
    const liveVideos = container
      ? Array.from(container.querySelectorAll('video')).filter(
          (v) => v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0,
        )
      : [];

    const pad = 10;
    const areaX = pad;
    const areaY = headerH + pad;
    const areaW = width - pad * 2;
    const areaH = height - headerH - footerH - pad * 2;

    if (liveVideos.length === 0) {
      // Calm focus card when everyone has cameras off
      ctx.fillStyle = '#131C31';
      ctx.beginPath();
      ctx.roundRect(areaX, areaY, areaW, areaH, 16);
      ctx.fill();

      ctx.fillStyle = '#F4F6F9';
      ctx.font = '800 44px "Plus Jakarta Sans", Inter, sans-serif';
      const bigText = state.timerText || 'Quiet Focus';
      const bigW = ctx.measureText(bigText).width;
      ctx.fillText(bigText, width / 2 - bigW / 2, areaY + areaH / 2 - 8);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 14px Inter, sans-serif';
      const subText = `${state.participantCount} ${
        state.participantCount === 1 ? 'student' : 'students'
      } studying together`;
      const subW = ctx.measureText(subText).width;
      ctx.fillText(subText, width / 2 - subW / 2, areaY + areaH / 2 + 28);
    } else {
      const tiles = liveVideos.slice(0, 4);
      const cols = tiles.length === 1 ? 1 : 2;
      const rows = tiles.length <= 2 ? 1 : 2;
      const gap = 8;
      const cellW = (areaW - gap * (cols - 1)) / cols;
      const cellH = (areaH - gap * (rows - 1)) / rows;

      tiles.forEach((vid, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = areaX + col * (cellW + gap);
        const y = areaY + row * (cellH + gap);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, cellW, cellH, 12);
        ctx.clip();

        // Cover-crop video cleanly into cell
        const vAspect = vid.videoWidth / vid.videoHeight;
        const cAspect = cellW / cellH;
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

        ctx.drawImage(vid, sx, sy, sw, sh, x, y, cellW, cellH);
        ctx.restore();
      });
    }

    // Bottom Goal Bar
    const footerY = height - footerH;
    ctx.fillStyle = state.goalCompleted ? '#0D9488' : '#131C31';
    ctx.fillRect(0, footerY, width, footerH);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 13px Inter, sans-serif';
    const prefix = state.goalCompleted ? '✓ ' : '◎ ';
    const goalText = `${prefix}${state.currentGoal || 'Focusing...'}`;
    ctx.fillText(goalText.slice(0, 68), 16, footerY + footerH / 2);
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
      const stream = canvasRef.current.captureStream(10);
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      intervalRef.current = window.setInterval(drawFrame, 100);
      await videoRef.current.requestPictureInPicture();
      setIsPiPActive(true);
    } catch (err) {
      console.error('PiP error:', err);
      stopLoop();
    }
  }, [isSupported, drawFrame, stopLoop]);

  useEffect(() => {
    return () => {
      if (document.pictureInPictureElement && document.pictureInPictureElement === videoRef.current) {
        void document.exitPictureInPicture();
      }
      stopLoop();
    };
  }, [stopLoop]);

  return { isPiPSupported: isSupported, isPiPActive, togglePiP };
}

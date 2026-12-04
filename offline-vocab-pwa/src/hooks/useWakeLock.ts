import { useEffect, useRef, useState } from 'react';

/**
 * Keeps the device screen awake using the Screen Wake Lock API
 * whenever live transcription, room watching, or translation is active.
 * Automatically re-acquires the lock if the user switches tabs and returns.
 */
export function useWakeLock(shouldKeepAwake: boolean) {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    const releaseLock = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // Ignore release errors if already released
        }
        wakeLockRef.current = null;
      }
      if (!isCancelled) {
        setIsWakeLockActive(false);
      }
    };

    const requestLock = async () => {
      if (
        !shouldKeepAwake ||
        typeof navigator === 'undefined' ||
        !('wakeLock' in navigator) ||
        document.visibilityState !== 'visible'
      ) {
        return;
      }

      try {
        // Avoid requesting duplicate locks
        if (wakeLockRef.current && !wakeLockRef.current.released) {
          setIsWakeLockActive(true);
          return;
        }
        const sentinel = await navigator.wakeLock.request('screen');
        if (isCancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setIsWakeLockActive(true);

        sentinel.addEventListener('release', () => {
          if (!isCancelled) {
            setIsWakeLockActive(false);
          }
        });
      } catch {
        if (!isCancelled) {
          setIsWakeLockActive(false);
        }
      }
    };

    if (shouldKeepAwake) {
      void requestLock();
    } else {
      void releaseLock();
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && shouldKeepAwake) {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseLock();
    };
  }, [shouldKeepAwake]);

  return isWakeLockActive;
}

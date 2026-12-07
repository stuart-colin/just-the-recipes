import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Screen wake lock bound to a boolean intent.
 * Releases immediately if intent flips off while a request is in flight.
 */
export function useWakeLock(enabled: boolean) {
  const [supported, setSupported] = useState(false);
  const intentRef = useRef(enabled);
  const lockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    intentRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    setSupported(typeof navigator !== 'undefined' && Boolean(navigator.wakeLock));
  }, []);

  const releaseLock = useCallback(async () => {
    if (!lockRef.current) return;
    try {
      await lockRef.current.release();
    } catch {
      // ignore release errors
    }
    lockRef.current = null;
  }, []);

  useEffect(() => {
    if (!supported) return;

    const acquireLock = async () => {
      if (!intentRef.current || document.visibilityState !== 'visible' || lockRef.current) {
        return;
      }
      try {
        const newLock = await navigator.wakeLock!.request('screen');
        if (!intentRef.current) {
          await newLock.release().catch(() => {});
          return;
        }
        newLock.addEventListener('release', () => {
          lockRef.current = null;
        });
        lockRef.current = newLock;
      } catch {
        lockRef.current = null;
      }
    };

    if (enabled && document.visibilityState === 'visible') {
      void acquireLock();
    } else if (!enabled) {
      void releaseLock();
    }

    const handleVisibilityChange = () => {
      if (intentRef.current && document.visibilityState === 'visible' && !lockRef.current) {
        void acquireLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseLock();
    };
  }, [enabled, supported, releaseLock]);

  return { supported };
}

import { useCallback, useEffect, useRef, useState } from 'react';

const CLEAR_MS = 3000;

export function useCopyLink() {
  const [message, setMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const showMessage = useCallback((next: string) => {
    clearTimer();
    setMessage(next);
    timerRef.current = setTimeout(() => {
      setMessage(null);
      timerRef.current = null;
    }, CLEAR_MS);
  }, []);

  const copyLink = useCallback(
    async (url: string, successMessage = 'Link copied') => {
      try {
        await navigator.clipboard.writeText(url);
        showMessage(successMessage);
        return true;
      } catch {
        showMessage(`Share link: ${url}`);
        return false;
      }
    },
    [showMessage]
  );

  return { message, copyLink, showMessage, setMessage };
}

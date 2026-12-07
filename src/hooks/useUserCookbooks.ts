import { useEffect, useState } from 'react';
import { listenToUserCookbooks } from '@/lib/cookbookService';
import type { Cookbook } from '@/types';

export function useUserCookbooks(uid: string | undefined) {
  const [cookbooks, setCookbooks] = useState<Cookbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) {
      setCookbooks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = listenToUserCookbooks(uid, (next, err) => {
      if (err) {
        setError(err.message);
        setCookbooks([]);
      } else {
        setCookbooks(next);
        setError(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [uid]);

  return { cookbooks, loading, error };
}

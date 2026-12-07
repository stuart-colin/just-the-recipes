import { useEffect, useState } from 'react';
import { listenToToMakeList } from '@/lib/toMakeService';
import type { ToMakeRecipeItem } from '@/types';

export function useToMakeListener(uid: string | undefined) {
  const [items, setItems] = useState<ToMakeRecipeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = listenToToMakeList(uid, (next, err) => {
      if (err) {
        setError(err.message);
        setItems([]);
      } else {
        setItems(next);
        setError(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [uid]);

  return { items, loading, error };
}

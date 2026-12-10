import { useEffect, useState } from 'react';
import { listenToOwnedRecipeCounts } from '@/lib/recipeService';

export function useOwnedRecipeCounts(ownerId: string | undefined) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ownerId) {
      setCounts({});
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = listenToOwnedRecipeCounts(ownerId, (next) => {
      setCounts(next);
      setLoading(false);
    });
    return () => unsub();
  }, [ownerId]);

  return { counts, loading };
}

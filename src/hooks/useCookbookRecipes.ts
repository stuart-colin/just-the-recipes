import { useEffect, useState } from 'react';
import { listenToCookbookRecipes } from '@/lib/recipeService';
import type { RecipeSummary } from '@/types';

export function useCookbookRecipes(ownerId: string | undefined, cookbookId: string | undefined) {
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cookbookId) {
      setRecipes([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const unsub = listenToCookbookRecipes(ownerId ?? '', cookbookId, (next, err) => {
      if (err) {
        setError(err.message);
        setRecipes([]);
      } else {
        setRecipes(next);
        setError(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [ownerId, cookbookId]);

  return { recipes, loading, error };
}

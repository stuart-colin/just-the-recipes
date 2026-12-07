import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCookbookByShareId } from '@/lib/cookbookService';
import { getRecipeBySlug } from '@/lib/recipeService';
import type { Recipe } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import { Button } from '@/components/ui/button';

export default function ShareRecipePage() {
  const { shareId = '', slug = '' } = useParams();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const book = await getCookbookByShareId(shareId);
        if (!book) throw new Error('This shared cookbook is unavailable or private.');
        const found = await getRecipeBySlug(book.id, slug);
        if (!found) throw new Error('Recipe not found.');
        if (!cancelled) setRecipe(found);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load recipe');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareId, slug]);

  if (loading) {
    return <p className="text-center py-10 text-muted-foreground">Loading recipe…</p>;
  }

  if (error || !recipe) {
    return (
      <div className="text-center py-10 space-y-4">
        <h1 className="text-2xl font-bold">Unavailable</h1>
        <p>{error}</p>
        <Button asChild variant="outline">
          <Link to={`/s/${shareId}`}>Back to cookbook</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <Button variant="outline" asChild>
        <Link to={`/s/${shareId}`}>← Shared cookbook</Link>
      </Button>
      <RecipeDetail selectedRecipe={recipe} readOnly />
    </div>
  );
}

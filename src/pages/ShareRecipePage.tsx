import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getCookbookByShareId } from '@/lib/cookbookService';
import { getRecipeBySlug } from '@/lib/recipeService';
import type { Recipe } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { ErrorState } from '@/components/states/ErrorState';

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
    return <LoadingState label="Loading recipe…" />;
  }

  if (error || !recipe) {
    return (
      <ErrorState
        title="Unavailable"
        message={error || 'Recipe not found.'}
        backTo={`/s/${shareId}`}
        backLabel="Shared cookbook"
      />
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <PageHeader backTo={`/s/${shareId}`} backLabel="Shared cookbook" />
      <RecipeDetail selectedRecipe={recipe} readOnly />
    </div>
  );
}

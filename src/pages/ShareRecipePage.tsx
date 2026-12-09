import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getCookbookByShareCode } from '@/lib/cookbookService';
import { getRecipeBySlug } from '@/lib/recipeService';
import { cookbookSharePath, recipeSharePath, shareNameSegment } from '@/lib/shareLinks';
import type { Cookbook, Recipe } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { ErrorState } from '@/components/states/ErrorState';

export default function ShareRecipePage() {
  const { name = '', code = '', slug = '' } = useParams();
  const navigate = useNavigate();
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const book = await getCookbookByShareCode(code);
        if (!book) throw new Error('This shared cookbook is unavailable or private.');
        if (!cancelled) setCookbook(book);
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
  }, [code, slug]);

  useEffect(() => {
    if (cookbook && recipe && name !== shareNameSegment(cookbook.title)) {
      navigate(recipeSharePath(cookbook, slug), { replace: true });
    }
  }, [cookbook, recipe, name, slug, navigate]);

  const backTo = cookbook ? cookbookSharePath(cookbook) : `/s/${name}/${code}`;

  if (loading) {
    return <LoadingState label="Loading recipe…" />;
  }

  if (error || !recipe) {
    return (
      <ErrorState
        title="Unavailable"
        message={error || 'Recipe not found.'}
        backTo={backTo}
        backLabel="Shared cookbook"
      />
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <PageHeader backTo={backTo} backLabel="Shared cookbook" />
      <RecipeDetail selectedRecipe={recipe} readOnly />
    </div>
  );
}

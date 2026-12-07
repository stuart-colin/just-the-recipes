import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/auth/AuthProvider';
import { useCopyLink } from '@/hooks/useCopyLink';
import { getCookbookById } from '@/lib/cookbookService';
import { getRecipeBySlug } from '@/lib/recipeService';
import type { Cookbook, Recipe } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { ErrorState } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';

export default function RecipePage() {
  const { cookbookId = '', slug = '' } = useParams();
  const { user } = useAuth();
  const { copyLink } = useCopyLink();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const book = await getCookbookById(cookbookId);
        if (!book) {
          throw new Error('Cookbook not found.');
        }
        if (user && book.ownerId !== user.uid) {
          throw new Error('You do not own this cookbook.');
        }
        const found = await getRecipeBySlug(cookbookId, slug);
        if (!found) {
          throw new Error('Recipe not found.');
        }
        if (!cancelled) {
          setCookbook(book);
          setRecipe(found);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load recipe');
          setRecipe(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cookbookId, slug, user]);

  const copyRecipeShareLink = async () => {
    if (!cookbook || !recipe) return;
    if (cookbook.visibility !== 'unlisted') {
      toast.message('Make the cookbook unlisted first to share recipe links.');
      return;
    }
    const url = `${window.location.origin}/s/${cookbook.shareId}/r/${recipe.slug}`;
    const ok = await copyLink(url);
    if (ok) toast.success('Link copied');
  };

  if (loading) {
    return <LoadingState label="Loading recipe…" />;
  }

  if (error || !recipe) {
    return (
      <ErrorState
        title="Recipe not found"
        message={error || "Sorry, we couldn't find that recipe."}
        backTo={cookbookId ? `/book/${cookbookId}` : '/'}
        backLabel={cookbook?.title || 'Cookbook'}
      />
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <PageHeader
        backTo={`/book/${cookbookId}`}
        backLabel={cookbook?.title || 'Cookbook'}
        actions={
          <Button variant="outline" size="sm" onClick={() => void copyRecipeShareLink()}>
            Copy recipe link
          </Button>
        }
      />
      <RecipeDetail
        selectedRecipe={recipe}
        onRecipeMetaChange={(patch) => setRecipe((prev) => (prev ? { ...prev, ...patch } : prev))}
      />
    </div>
  );
}

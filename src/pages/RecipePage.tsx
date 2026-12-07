import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { getCookbookById } from '@/lib/cookbookService';
import { getRecipeBySlug } from '@/lib/recipeService';
import type { Cookbook, Recipe } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import { Button } from '@/components/ui/button';

export default function RecipePage() {
  const { cookbookId = '', slug = '' } = useParams();
  const { user } = useAuth();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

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
      setShareMessage('Make the cookbook unlisted first to share recipe links.');
      return;
    }
    const url = `${window.location.origin}/s/${cookbook.shareId}/r/${recipe.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareMessage('Link copied');
    } catch {
      setShareMessage(`Share link: ${url}`);
    }
  };

  if (loading) {
    return <p className="text-center py-10 text-muted-foreground">Loading recipe…</p>;
  }

  if (error || !recipe) {
    return (
      <div className="text-center py-10 space-y-4">
        <h2 className="text-2xl font-semibold">Recipe not found</h2>
        <p className="text-muted-foreground">{error || "Sorry, we couldn't find that recipe."}</p>
        <Button asChild variant="ghost" size="sm">
          <Link to={cookbookId ? `/book/${cookbookId}` : '/'}>
            ← {cookbook?.title || 'Cookbook'}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to={`/book/${cookbookId}`}>← {cookbook?.title || 'Cookbook'}</Link>
        </Button>
        <Button variant="outline" size="sm" onClick={() => void copyRecipeShareLink()}>
          Copy recipe link
        </Button>
      </div>
      {shareMessage && <p className="text-sm text-muted-foreground">{shareMessage}</p>}
      <RecipeDetail
        selectedRecipe={recipe}
        onRecipeMetaChange={(patch) => setRecipe((prev) => (prev ? { ...prev, ...patch } : prev))}
      />
    </div>
  );
}

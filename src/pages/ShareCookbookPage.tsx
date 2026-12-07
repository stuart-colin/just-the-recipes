import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getCookbookByShareId } from '@/lib/cookbookService';
import { useCookbookRecipes } from '@/hooks/useCookbookRecipes';
import type { Cookbook, Recipe } from '@/types';
import SearchBar from '@/components/SearchBar';
import RecipeList from '@/components/RecipeList';

export default function ShareCookbookPage() {
  const { shareId = '' } = useParams();
  const navigate = useNavigate();
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const { recipes, loading, error } = useCookbookRecipes(cookbook?.id);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const book = await getCookbookByShareId(shareId);
        if (!book) {
          throw new Error('This shared cookbook is unavailable or private.');
        }
        if (!cancelled) setCookbook(book);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load shared cookbook');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  const filtered = useMemo(() => {
    if (!searchTerm) return recipes;
    const term = searchTerm.toLowerCase();
    return recipes.filter((r) => r.title?.toLowerCase().includes(term) || r.author?.toLowerCase().includes(term));
  }, [recipes, searchTerm]);

  const onSelect = (recipe: Recipe) => {
    navigate(`/s/${shareId}/r/${recipe.slug}`);
  };

  if (loadError) {
    return (
      <div className="text-center mt-10 space-y-4">
        <p className="text-destructive">{loadError}</p>
        <Link to="/login" className="text-primary underline">
          Sign in
        </Link>
      </div>
    );
  }

  if (!cookbook) {
    return <p className="text-center py-10 text-muted-foreground">Loading shared cookbook…</p>;
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="text-center">
        <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Shared cookbook</p>
        <h2 className="text-2xl font-semibold">{cookbook.title}</h2>
        {cookbook.description && <p className="text-muted-foreground mt-1">{cookbook.description}</p>}
      </div>
      <div className="max-w-xl mx-auto">
        <SearchBar searchTerm={searchTerm} onSearchChange={setSearchTerm} />
      </div>
      {loading && <p className="text-center">Loading recipes…</p>}
      {error && <p className="text-center text-destructive">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <p className="text-center text-muted-foreground">No recipes in this cookbook.</p>
      )}
      {!loading && !error && filtered.length > 0 && (
        <RecipeList recipes={filtered} onRecipeSelect={onSelect} />
      )}
    </div>
  );
}

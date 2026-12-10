import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getCookbookByShareCode } from '@/lib/cookbookService';
import { cookbookSharePath, recipeSharePath, shareNameSegment } from '@/lib/shareLinks';
import { useCookbookRecipes } from '@/hooks/useCookbookRecipes';
import { filterRecipes } from '@/lib/recipeSearch';
import type { Cookbook } from '@/types';
import SearchBar from '@/components/SearchBar';
import RecipeList from '@/components/RecipeList';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { EmptyState } from '@/components/states/EmptyState';
import { ErrorState } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';
import { CookbookIcon } from '@/components/CookbookIcon';

export default function ShareCookbookPage() {
  const { name = '', code = '' } = useParams();
  const navigate = useNavigate();
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const { recipes, loading, error } = useCookbookRecipes(cookbook?.ownerId, cookbook?.id);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const book = await getCookbookByShareCode(code);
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
  }, [code]);

  useEffect(() => {
    if (cookbook && name !== shareNameSegment(cookbook.title)) {
      navigate(cookbookSharePath(cookbook), { replace: true });
    }
  }, [cookbook, name, navigate]);

  const filtered = useMemo(() => filterRecipes(recipes, searchTerm), [recipes, searchTerm]);

  if (loadError) {
    return (
      <ErrorState
        title="Shared cookbook unavailable"
        message={loadError}
        action={
          <Button asChild variant="link">
            <Link to="/login">Sign in</Link>
          </Button>
        }
      />
    );
  }

  if (!cookbook) {
    return <LoadingState label="Loading shared cookbook…" />;
  }

  return (
    <div className="mt-6 space-y-6">
      <PageHeader
        centered
        eyebrow="Shared cookbook"
        title={
          <h2 className="flex items-center justify-center gap-2 text-2xl font-semibold">
            <CookbookIcon name={cookbook.icon} />
            {cookbook.title}
          </h2>
        }
        subtitle={
          cookbook.description ? (
            <span className="whitespace-pre-wrap">{cookbook.description}</span>
          ) : undefined
        }
      />
      <div className="max-w-xl mx-auto">
        <SearchBar searchTerm={searchTerm} onSearchChange={setSearchTerm} />
      </div>
      {loading && <LoadingState label="Loading recipes…" />}
      {error && <p className="text-center text-destructive">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <EmptyState title="No recipes in this cookbook." />
      )}
      {!loading && !error && filtered.length > 0 && (
        <RecipeList
          recipes={filtered}
          recipeHref={(recipe) => recipeSharePath(cookbook, recipe.slug)}
          showCookMeta={false}
        />
      )}
    </div>
  );
}

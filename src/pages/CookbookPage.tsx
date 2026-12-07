import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ClipboardList, Link2, Plus } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useCookbookRecipes } from '@/hooks/useCookbookRecipes';
import { useToMakeListener } from '@/hooks/useToMakeListener';
import { getCookbookById, updateCookbookVisibility } from '@/lib/cookbookService';
import { addToMakeItem, removeToMakeItem } from '@/lib/toMakeService';
import type { Cookbook } from '@/types';
import { filterRecipes } from '@/lib/recipeSearch';
import {
  RECIPE_FILTER_OPTIONS,
  RECIPE_SORT_OPTIONS,
  applyRecipeFilters,
  sortRecipes,
  type RecipeFilterKey,
  type RecipeSortKey,
} from '@/lib/recipeBrowse';
import SearchBar from '@/components/SearchBar';
import RecipeList from '@/components/RecipeList';
import AddRecipeToMakeForm from '@/components/AddRecipeToMakeForm';
import RecipesToMakeList from '@/components/RecipesToMakeList';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const AddRecipeDialogContent = lazy(() => import('@/components/AddRecipeDialogContent'));

export default function CookbookPage() {
  const { cookbookId = '' } = useParams();
  const { user } = useAuth();
  const { recipes, loading, error } = useCookbookRecipes(cookbookId);
  const { items: recipesToMake, loading: loadingToMake, error: toMakeError } = useToMakeListener(user?.uid);

  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [cookbookError, setCookbookError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<RecipeSortKey>('title');
  const [activeFilters, setActiveFilters] = useState<Set<RecipeFilterKey>>(new Set());
  const [showAddRecipeModal, setShowAddRecipeModal] = useState(false);
  const [showToMakeModal, setShowToMakeModal] = useState(false);
  const [isProcessingToMake, setIsProcessingToMake] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const book = await getCookbookById(cookbookId);
        if (cancelled) return;
        if (!book) {
          setCookbookError('Cookbook not found.');
          return;
        }
        if (user && book.ownerId !== user.uid) {
          setCookbookError('You do not own this cookbook.');
          return;
        }
        setCookbook(book);
      } catch (err) {
        if (!cancelled) {
          setCookbookError(err instanceof Error ? err.message : 'Failed to load cookbook');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cookbookId, user]);

  const filteredRecipes = useMemo(() => {
    const searched = filterRecipes(recipes, searchTerm);
    const filtered = applyRecipeFilters(searched, activeFilters);
    return sortRecipes(filtered, sortKey);
  }, [recipes, searchTerm, activeFilters, sortKey]);

  const toggleFilter = (key: RecipeFilterKey) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleAddToMake = async (recipeData: { title: string; source: string }) => {
    if (!user) return;
    setIsProcessingToMake(true);
    try {
      await addToMakeItem(user.uid, recipeData, recipesToMake);
    } finally {
      setIsProcessingToMake(false);
    }
  };

  const handleRemoveToMake = async (id: string) => {
    if (!user) return;
    try {
      await removeToMakeItem(user.uid, id);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleShare = async () => {
    if (!cookbook) return;
    const next = cookbook.visibility === 'unlisted' ? 'private' : 'unlisted';
    await updateCookbookVisibility(cookbook.id, next);
    setCookbook({ ...cookbook, visibility: next });
    if (next === 'unlisted') {
      const url = `${window.location.origin}/s/${cookbook.shareId}`;
      try {
        await navigator.clipboard.writeText(url);
        setShareMessage('Share link copied to clipboard.');
      } catch {
        setShareMessage(`Share link: ${url}`);
      }
    } else {
      setShareMessage('Cookbook is private again.');
    }
  };

  const copyShareLink = async () => {
    if (!cookbook) return;
    const url = `${window.location.origin}/s/${cookbook.shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareMessage('Share link copied to clipboard.');
    } catch {
      setShareMessage(`Share link: ${url}`);
    }
  };

  if (cookbookError) {
    return (
      <div className="text-center mt-10 space-y-4">
        <p className="text-destructive">{cookbookError}</p>
        <Button asChild variant="ghost" size="sm">
          <Link to="/">← All cookbooks</Link>
        </Button>
      </div>
    );
  }

  if (!cookbook) {
    return <p className="text-center py-10 text-muted-foreground">Loading cookbook…</p>;
  }

  return (
    <div className="flex flex-col space-y-8 mt-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-1 -ml-2">
            <Link to="/">← All cookbooks</Link>
          </Button>
          <h2 className="text-2xl font-semibold">{cookbook.title}</h2>
          <p className="text-sm text-muted-foreground">
            {cookbook.visibility === 'unlisted' ? 'Unlisted — anyone with the link can view' : 'Private'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => void handleToggleShare()}>
            {cookbook.visibility === 'unlisted' ? 'Make private' : 'Share cookbook'}
          </Button>
          {cookbook.visibility === 'unlisted' && (
            <Button variant="outline" size="sm" onClick={() => void copyShareLink()}>
              <Link2 />
              Copy link
            </Button>
          )}
        </div>
      </div>
      {shareMessage && <p className="text-sm text-muted-foreground">{shareMessage}</p>}

      <div className="flex flex-col gap-3 w-full max-w-3xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-center gap-4 w-full">
          <section className="w-full md:flex-grow">
            <SearchBar searchTerm={searchTerm} onSearchChange={setSearchTerm} />
          </section>
          <div className="flex gap-2 items-center">
            <label className="sr-only" htmlFor="recipe-sort">
              Sort recipes
            </label>
            <select
              id="recipe-sort"
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as RecipeSortKey)}
            >
              {RECIPE_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
            <Dialog open={showToMakeModal} onOpenChange={setShowToMakeModal}>
              <DialogTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Open Recipes to Make list">
                  <ClipboardList className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Recipes to Make</DialogTitle>
                </DialogHeader>
                <AddRecipeToMakeForm onAddRecipe={handleAddToMake} isProcessing={isProcessingToMake} />
                {loadingToMake && <p className="text-center py-4">Loading list…</p>}
                {toMakeError && <p className="text-center text-destructive py-4">{toMakeError}</p>}
                {!loadingToMake && !toMakeError && recipesToMake.length === 0 && (
                  <p className="text-center text-muted-foreground py-4">Your &quot;Recipes to Make&quot; list is empty.</p>
                )}
                {!loadingToMake && !toMakeError && recipesToMake.length > 0 && (
                  <RecipesToMakeList recipesToMake={recipesToMake} onRemoveRecipe={handleRemoveToMake} />
                )}
              </DialogContent>
            </Dialog>

            <Dialog open={showAddRecipeModal} onOpenChange={setShowAddRecipeModal}>
              <DialogTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Add new recipe">
                  <Plus className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg md:max-w-xl lg:max-w-7xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Recipe</DialogTitle>
                </DialogHeader>
                <Suspense fallback={<p>Loading form…</p>}>
                  <AddRecipeDialogContent
                    cookbookId={cookbookId}
                    onClose={() => setShowAddRecipeModal(false)}
                  />
                </Suspense>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 justify-center">
          {RECIPE_FILTER_OPTIONS.map((opt) => {
            const active = activeFilters.has(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggleFilter(opt.value)}
                className={cn(
                  'rounded-md border px-2.5 py-1 text-xs transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground hover:text-foreground'
                )}
                aria-pressed={active}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="text-center py-10">
          <p>Loading your delicious recipes…</p>
        </div>
      )}

      {!loading && error && (
        <div
          className="border border-destructive/30 bg-destructive/10 text-destructive px-4 py-3 rounded text-center"
          role="alert"
        >
          <strong className="font-bold">Oops! Something went wrong.</strong>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && (
        filteredRecipes.length > 0 ? (
          <RecipeList
            recipes={filteredRecipes}
            recipeHref={(recipe) => `/book/${cookbookId}/r/${recipe.slug}`}
          />
        ) : (
          <div className="text-center py-10 text-muted-foreground">
            {searchTerm || activeFilters.size > 0
              ? 'No recipes match your search or filters.'
              : 'No recipes yet. Why not add one?'}
          </div>
        )
      )}
    </div>
  );
}

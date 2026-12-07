import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ClipboardList, Link2, Plus } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useCookbookRecipes } from '@/hooks/useCookbookRecipes';
import { useToMakeListener } from '@/hooks/useToMakeListener';
import { useCopyLink } from '@/hooks/useCopyLink';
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
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { EmptyState } from '@/components/states/EmptyState';
import { ErrorState, InlineError } from '@/components/states/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn, selectControlClassName } from '@/lib/utils';

const AddRecipeDialogContent = lazy(() => import('@/components/AddRecipeDialogContent'));

export default function CookbookPage() {
  const { cookbookId = '' } = useParams();
  const { user } = useAuth();
  const { recipes, loading, error } = useCookbookRecipes(cookbookId);
  const { items: recipesToMake, loading: loadingToMake, error: toMakeError } = useToMakeListener(user?.uid);
  const { message: shareMessage, copyLink, showMessage } = useCopyLink();

  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [cookbookError, setCookbookError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<RecipeSortKey>('title');
  const [activeFilters, setActiveFilters] = useState<Set<RecipeFilterKey>>(new Set());
  const [showAddRecipeModal, setShowAddRecipeModal] = useState(false);
  const [showToMakeModal, setShowToMakeModal] = useState(false);
  const [isProcessingToMake, setIsProcessingToMake] = useState(false);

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

  const shareUrl = cookbook ? `${window.location.origin}/s/${cookbook.shareId}` : '';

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
      const ok = await copyLink(url);
      if (ok) toast.success('Link copied');
    } else {
      showMessage('Cookbook is private again.');
      toast.message('Cookbook is private again.');
    }
  };

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    const ok = await copyLink(shareUrl);
    if (ok) toast.success('Link copied');
  };

  if (cookbookError) {
    return <ErrorState title="Cookbook unavailable" message={cookbookError} backTo="/" backLabel="All cookbooks" />;
  }

  if (!cookbook) {
    return <LoadingState label="Loading cookbook…" />;
  }

  return (
    <div className="mt-6 space-y-6">
      <PageHeader
        title={cookbook.title}
        backTo="/"
        backLabel="All cookbooks"
        subtitle={
          cookbook.visibility === 'unlisted'
            ? 'Unlisted — anyone with the link can view'
            : 'Private'
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void handleToggleShare()}>
              {cookbook.visibility === 'unlisted' ? 'Make private' : 'Share cookbook'}
            </Button>
            {cookbook.visibility === 'unlisted' && (
              <Button variant="outline" size="sm" onClick={() => void handleCopyShareLink()}>
                <Link2 />
                Copy link
              </Button>
            )}
          </>
        }
      />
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
              className={cn(selectControlClassName, 'w-auto')}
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
                  <ClipboardList />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Recipes to Make</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <AddRecipeToMakeForm onAddRecipe={handleAddToMake} isProcessing={isProcessingToMake} />
                  {loadingToMake && <LoadingState label="Loading list…" />}
                  {toMakeError && <p className="text-center text-destructive text-sm">{toMakeError}</p>}
                  {!loadingToMake && !toMakeError && recipesToMake.length === 0 && (
                    <EmptyState title='Your "Recipes to Make" list is empty.' />
                  )}
                  {!loadingToMake && !toMakeError && recipesToMake.length > 0 && (
                    <RecipesToMakeList recipesToMake={recipesToMake} onRemoveRecipe={handleRemoveToMake} />
                  )}
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={showAddRecipeModal} onOpenChange={setShowAddRecipeModal}>
              <DialogTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Add new recipe">
                  <Plus />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg md:max-w-xl max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Recipe</DialogTitle>
                </DialogHeader>
                <Suspense fallback={<LoadingState label="Loading form…" />}>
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
                className="rounded-sm"
                aria-pressed={active}
              >
                <Badge variant={active ? 'default' : 'outline'}>{opt.label}</Badge>
              </button>
            );
          })}
        </div>
      </div>

      {loading && <LoadingState label="Loading your delicious recipes…" />}

      {!loading && error && <InlineError message={error} />}

      {!loading && !error && (
        filteredRecipes.length > 0 ? (
          <RecipeList
            recipes={filteredRecipes}
            recipeHref={(recipe) => `/book/${cookbookId}/r/${recipe.slug}`}
          />
        ) : (
          <EmptyState
            title={
              searchTerm || activeFilters.size > 0
                ? 'No recipes match your search or filters.'
                : 'No recipes yet. Why not add one?'
            }
          />
        )
      )}
    </div>
  );
}

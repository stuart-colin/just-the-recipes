import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ClipboardList, FolderInput, FolderPlus, ListChecks, ListX, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useCookbookRecipes } from '@/hooks/useCookbookRecipes';
import { useToMakeListener } from '@/hooks/useToMakeListener';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { createCookbook, getCookbookById, updateCookbookDetails } from '@/lib/cookbookService';
import { CookbookIcon } from '@/components/CookbookIcon';
import { CookbookShareActions } from '@/components/CookbookShareActions';
import { recipeCookbookIds } from '@/lib/recipeMembership';
import {
  linkRecipeToCookbook,
  migrateCookbookRecipes,
  moveRecipeToCookbook,
} from '@/lib/recipeService';
import { addToMakeItem, removeToMakeItem } from '@/lib/toMakeService';
import type { Cookbook } from '@/types';
import { filterRecipes } from '@/lib/recipeSearch';
import {
  applyRecipeFilters,
  sortRecipes,
  type RecipeFilterKey,
  type RecipeSortKey,
  type SortDirection,
} from '@/lib/recipeBrowse';
import RecipeBrowseMenu from '@/components/RecipeBrowseMenu';
import SearchBar from '@/components/SearchBar';
import RecipeList from '@/components/RecipeList';
import AddRecipeToMakeForm from '@/components/AddRecipeToMakeForm';
import RecipesToMakeList from '@/components/RecipesToMakeList';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { EmptyState } from '@/components/states/EmptyState';
import { ErrorState, InlineError } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { CookbookDeleteDialog } from '@/components/CookbookDeleteDialog';
import { CookbookEditorDialog } from '@/components/CookbookEditorDialog';
import { CookbookPickerDialog } from '@/components/CookbookPickerDialog';

const AddRecipeDialogContent = lazy(() => import('@/components/AddRecipeDialogContent'));

export default function CookbookPage() {
  const { cookbookId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cookbooks } = useUserCookbooks(user?.uid);
  const { recipes, loading, error } = useCookbookRecipes(user?.uid, cookbookId || undefined);
  const { items: recipesToMake, loading: loadingToMake, error: toMakeError } = useToMakeListener(user?.uid);

  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [cookbookError, setCookbookError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<RecipeSortKey>('title');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [activeFilters, setActiveFilters] = useState<Set<RecipeFilterKey>>(new Set());
  const [showAddRecipeModal, setShowAddRecipeModal] = useState(false);
  const [showToMakeModal, setShowToMakeModal] = useState(false);
  const [isProcessingToMake, setIsProcessingToMake] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [placement, setPlacement] = useState<'link' | 'move' | null>(null);
  const [placing, setPlacing] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [deletingCookbook, setDeletingCookbook] = useState(false);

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

  useEffect(() => {
    if (!user || !cookbookId) return;
    setSelecting(false);
    setSelectedIds(new Set());
    void migrateCookbookRecipes(user.uid, cookbookId).catch((err) => {
      console.error('Failed to migrate cookbook recipes', err);
    });
  }, [cookbookId, user]);

  const filteredRecipes = useMemo(() => {
    const searched = filterRecipes(recipes, searchTerm);
    const filtered = applyRecipeFilters(searched, activeFilters);
    return sortRecipes(filtered, sortKey, sortDirection);
  }, [recipes, searchTerm, activeFilters, sortKey, sortDirection]);

  const allVisibleSelected =
    filteredRecipes.length > 0 && filteredRecipes.every((recipe) => selectedIds.has(recipe.id));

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

  const toggleSelected = (recipeId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(recipeId)) next.delete(recipeId);
      else next.add(recipeId);
      return next;
    });
  };

  const handlePlace = async (destCookbookId: string, destTitle?: string) => {
    if (!user || !cookbook || !placement || selectedIds.size === 0) return;
    const dest = cookbooks.find((book) => book.id === destCookbookId);
    const destName = dest?.title || destTitle;
    setPlacing(true);
    let done = 0;
    try {
      for (const recipeId of selectedIds) {
        const recipe = recipes.find((item) => item.id === recipeId);
        const memberOf = recipe ? recipeCookbookIds(recipe) : [];
        if (placement === 'link') {
          if (memberOf.includes(destCookbookId)) continue;
          await linkRecipeToCookbook(user.uid, cookbook.id, recipeId, destCookbookId);
        } else {
          await moveRecipeToCookbook(user.uid, cookbook.id, recipeId, destCookbookId);
        }
        done += 1;
      }
      const name = destName || 'that cookbook';
      if (done === 0) {
        toast.message(`Already in ${name}.`);
      } else {
        toast.success(
          placement === 'link'
            ? `Added ${done} ${done === 1 ? 'recipe' : 'recipes'} to ${name}`
            : `Moved ${done} ${done === 1 ? 'recipe' : 'recipes'} to ${name}`
        );
      }
      setPlacement(null);
      setSelecting(false);
      setSelectedIds(new Set());
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Could not update those recipes.');
    } finally {
      setPlacing(false);
    }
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
        title={
          <div className="flex min-w-0 items-start gap-3">
            <CookbookIcon name={cookbook.icon} className="text-2xl" />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
              <h2 className="text-2xl font-semibold">{cookbook.title}</h2>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Edit cookbook"
                title="Edit cookbook"
                onClick={() => setEditingDetails(true)}
              >
                <Pencil />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Delete cookbook"
                title="Delete cookbook"
                onClick={() => setDeletingCookbook(true)}
              >
                <Trash2 />
              </Button>
              </div>
              {cookbook.description && (
                <p className="mt-1 text-base font-normal whitespace-pre-wrap text-muted-foreground">
                  {cookbook.description}
                </p>
              )}
            </div>
          </div>
        }
        backTo="/"
        backLabel="All cookbooks"
      />

      <div className="flex flex-col gap-3 w-full max-w-3xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-center gap-4 w-full">
          <section className="w-full md:flex-grow">
            <SearchBar searchTerm={searchTerm} onSearchChange={setSearchTerm} />
          </section>
          <div className="flex gap-2 items-center">
            <RecipeBrowseMenu
              sortKey={sortKey}
              sortDirection={sortDirection}
              activeFilters={activeFilters}
              onSortChange={(key, direction) => {
                setSortKey(key);
                setSortDirection(direction);
              }}
              onToggleFilter={toggleFilter}
            />
            <Dialog open={showToMakeModal} onOpenChange={setShowToMakeModal}>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Open Recipes to Make list"
                  title="Recipes to make"
                >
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

            <CookbookShareActions cookbook={cookbook} onUpdated={setCookbook} />

            <Button
              variant={selecting ? 'default' : 'outline'}
              size="icon"
              aria-label="Select recipes"
              aria-pressed={selecting}
              title="Select recipes"
              onClick={() => {
                if (selecting) {
                  setSelecting(false);
                  setSelectedIds(new Set());
                } else {
                  setSelecting(true);
                }
              }}
            >
              <ListChecks />
            </Button>

            <Dialog open={showAddRecipeModal} onOpenChange={setShowAddRecipeModal}>
              <DialogTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Add new recipe" title="Add recipe">
                  <Plus />
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Recipe</DialogTitle>
                </DialogHeader>
                <Suspense fallback={<LoadingState label="Loading form…" />}>
                  <AddRecipeDialogContent
                    cookbookId={cookbookId}
                    ownerId={user?.uid || cookbook.ownerId}
                    onClose={() => setShowAddRecipeModal(false)}
                  />
                </Suspense>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {selecting && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-muted-foreground">{selectedIds.size} selected</p>
          <Button
            variant="outline"
            size="icon"
            disabled={selectedIds.size === 0}
            aria-label="Add to another cookbook"
            title="Add to another cookbook"
            onClick={() => setPlacement('link')}
          >
            <FolderPlus />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={selectedIds.size === 0}
            aria-label="Move to another cookbook"
            title="Move to another cookbook"
            onClick={() => setPlacement('move')}
          >
            <FolderInput />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={allVisibleSelected ? 'Select none' : 'Select all'}
            title={allVisibleSelected ? 'Select none' : 'Select all'}
            disabled={filteredRecipes.length === 0}
            onClick={() =>
              setSelectedIds(
                allVisibleSelected ? new Set() : new Set(filteredRecipes.map((recipe) => recipe.id))
              )
            }
          >
            {allVisibleSelected ? <ListX /> : <ListChecks />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Cancel selection"
            title="Cancel"
            onClick={() => {
              setSelecting(false);
              setSelectedIds(new Set());
            }}
          >
            <X />
          </Button>
        </div>
      )}

      {loading && <LoadingState label="Loading your delicious recipes…" />}

      {!loading && error && <InlineError message={error} />}

      {!loading && !error && (
        filteredRecipes.length > 0 ? (
          <>
            <RecipeList
              recipes={filteredRecipes}
              recipeHref={(recipe) => `/book/${cookbookId}/r/${encodeURIComponent(recipe.slug)}`}
              selectedIds={selecting ? selectedIds : undefined}
              onToggleSelect={selecting ? toggleSelected : undefined}
            />
          </>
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

      <CookbookDeleteDialog
        cookbook={cookbook}
        ownerId={user?.uid}
        otherCookbooks={cookbooks}
        open={deletingCookbook}
        onOpenChange={setDeletingCookbook}
        onCreate={async ({ title, description, icon }) => {
          if (!user) throw new Error('Sign in to create a cookbook.');
          return createCookbook(user.uid, title, description, icon);
        }}
        onDeleted={() => navigate('/')}
      />

      <CookbookEditorDialog
        open={editingDetails}
        mode="edit"
        initialTitle={cookbook.title}
        initialDescription={cookbook.description ?? ''}
        initialIcon={cookbook.icon}
        onOpenChange={setEditingDetails}
        onSubmit={async ({ title, description, icon }) => {
          const updated = await updateCookbookDetails(cookbook.id, { title, description, icon });
          setCookbook({ ...cookbook, title: updated.title, description: updated.description, icon: updated.icon });
        }}
      />

      <CookbookPickerDialog
        open={placement !== null}
        onOpenChange={(open) => !open && setPlacement(null)}
        title={placement === 'move' ? 'Move to cookbook' : 'Add to cookbook'}
        description={
          placement === 'move'
            ? 'They leave this cookbook. It is still the same recipe, with the same cook history.'
            : 'The same recipe shows up there too. Edits and cook history stay in sync.'
        }
        cookbooks={cookbooks.filter((book) => book.id !== cookbook.id)}
        busy={placing}
        onSelect={(id, title) => handlePlace(id, title)}
        onCreate={async ({ title, description, icon }) => {
          if (!user) throw new Error('Sign in to create a cookbook.');
          return createCookbook(user.uid, title, description, icon);
        }}
      />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { FolderInput, FolderPlus, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { getCookbookById } from '@/lib/cookbookService';
import { recipeCookbookIds } from '@/lib/recipeMembership';
import {
  deleteRecipe,
  getRecipeBySlug,
  linkRecipeToCookbook,
  migrateCookbookRecipes,
  moveRecipeToCookbook,
  removeRecipeFromCookbook,
  updateRecipeInCookbook,
} from '@/lib/recipeService';
import { recipeDisplayTitle } from '@/lib/utils';
import { CookbookShareActions } from '@/components/CookbookShareActions';
import type { Cookbook, Recipe, RecipeInput } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import RecipeManualForm from '@/components/RecipeManualForm';
import { CookbookPickerDialog } from '@/components/CookbookPickerDialog';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/states/LoadingState';
import { ErrorState } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function RecipePage() {
  const { cookbookId = '', slug = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cookbooks } = useUserCookbooks(user?.uid);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [placement, setPlacement] = useState<'link' | 'move' | null>(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const recipePromise = user
          ? getRecipeBySlug(user.uid, cookbookId, slug)
          : null;
        const book = await getCookbookById(cookbookId);
        if (!book) {
          throw new Error('Cookbook not found.');
        }
        if (user && book.ownerId !== user.uid) {
          throw new Error('You do not own this cookbook.');
        }
        if (user && book.ownerId === user.uid) {
          void migrateCookbookRecipes(user.uid, book.id).catch((err) => {
            console.error('Failed to migrate cookbook recipes', err);
          });
        }
        const found = recipePromise
          ? await recipePromise
          : await getRecipeBySlug(book.ownerId || '', cookbookId, slug);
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

  const isOwner = Boolean(user && cookbook && cookbook.ownerId === user.uid);
  const recipeTitle = recipe ? recipeDisplayTitle(recipe) : 'this recipe';
  const membership = recipe ? recipeCookbookIds(recipe) : [];
  const sharedWithOthers = membership.filter((id) => id !== cookbookId);
  const alsoIn = cookbooks.filter((book) => sharedWithOthers.includes(book.id)).map((book) => book.title);
  const otherCookbooks = cookbooks.filter((book) => book.id !== cookbookId);

  const confirmDeleteRecipe = async (everywhere: boolean) => {
    if (!recipe || !isOwner || !user || isDeleting) return;
    setIsDeleting(true);
    try {
      if (everywhere || sharedWithOthers.length === 0) {
        await deleteRecipe(user.uid, cookbookId, recipe.id);
        toast.success(`Deleted ${recipeTitle}`);
      } else {
        await removeRecipeFromCookbook(user.uid, cookbookId, recipe.id);
        toast.success(`Removed ${recipeTitle} from this cookbook`);
      }
      navigate(`/book/${cookbookId}`);
    } catch (err) {
      console.error('Failed to delete recipe', err);
      toast.error(err instanceof Error ? err.message : 'Could not delete that recipe.');
      setIsDeleting(false);
    }
  };

  const handlePlace = async (destCookbookId: string) => {
    if (!user || !recipe || !placement) return;
    const dest = cookbooks.find((book) => book.id === destCookbookId);
    setPlacing(true);
    try {
      if (placement === 'link') {
        if (recipeCookbookIds(recipe).includes(destCookbookId)) {
          toast.message(`Already in ${dest?.title || 'that cookbook'}.`);
          setPlacement(null);
          return;
        }
        const updated = await linkRecipeToCookbook(user.uid, cookbookId, recipe.id, destCookbookId);
        setRecipe(updated);
        toast.success(`Added to ${dest?.title || 'cookbook'}`);
      } else {
        const updated = await moveRecipeToCookbook(user.uid, cookbookId, recipe.id, destCookbookId);
        toast.success(`Moved to ${dest?.title || 'cookbook'}`);
        navigate(`/book/${destCookbookId}/r/${encodeURIComponent(updated.slug)}`);
      }
      setPlacement(null);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Could not update that recipe.');
    } finally {
      setPlacing(false);
    }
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
        subtitle={alsoIn.length > 0 ? `Also in ${alsoIn.join(', ')}` : undefined}
        actions={
          <>
            {cookbook && (
              <CookbookShareActions
                cookbook={cookbook}
                recipeSlug={recipe.slug}
                onUpdated={setCookbook}
              />
            )}
            {isOwner && (
              <Button
                variant="outline"
                size="icon"
                aria-label="Add to another cookbook"
                title="Add to another cookbook"
                onClick={() => setPlacement('link')}
                disabled={isDeleting}
              >
                <FolderPlus />
              </Button>
            )}
            {isOwner && (
              <Button
                variant="outline"
                size="icon"
                aria-label="Move to another cookbook"
                title="Move to another cookbook"
                onClick={() => setPlacement('move')}
                disabled={isDeleting}
              >
                <FolderInput />
              </Button>
            )}
            {isOwner && (
              <Button
                variant="outline"
                size="icon"
                aria-label="Edit recipe"
                title="Edit recipe"
                onClick={() => setEditing(true)}
                disabled={isDeleting}
              >
                <Pencil />
              </Button>
            )}
            {isOwner && (
              <Button
                variant="outline"
                size="icon"
                aria-label={sharedWithOthers.length > 0 ? 'Remove from this cookbook' : 'Delete recipe'}
                title={sharedWithOthers.length > 0 ? 'Remove from this cookbook' : 'Delete recipe'}
                onClick={() => setConfirmDelete(true)}
                disabled={isDeleting}
              >
                <Trash2 />
              </Button>
            )}
          </>
        }
      />
      <RecipeDetail
        selectedRecipe={recipe}
        onRecipeMetaChange={(patch) => setRecipe((prev) => (prev ? { ...prev, ...patch } : prev))}
      />

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Edit recipe</DialogTitle>
            <DialogDescription>
              Changes apply everywhere this recipe appears. Cook notes stay with it.
            </DialogDescription>
          </DialogHeader>
          <RecipeManualForm
            key={recipe.id}
            initialRecipe={recipe}
            submitLabel="Save changes"
            resetOnSuccess={false}
            onSubmit={async (data: RecipeInput) => {
              try {
                const updated = await updateRecipeInCookbook(user?.uid || cookbook?.ownerId || '', cookbookId, recipe.id, data);
                setRecipe(updated);
                setEditing(false);
                toast.success('Saved changes');
                return true;
              } catch (err) {
                console.error('Recipe update failed', err);
                toast.error(err instanceof Error ? err.message : 'Could not save changes');
                return false;
              }
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={(open) => !isDeleting && setConfirmDelete(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {sharedWithOthers.length > 0 ? 'Remove this recipe?' : 'Delete this recipe?'}
            </DialogTitle>
            <DialogDescription>
              {sharedWithOthers.length > 0
                ? `${recipeTitle} stays in ${alsoIn.join(', ') || 'your other cookbooks'}, including its cook notes.`
                : `${recipeTitle} will be removed from this cookbook, including its cook notes. This cannot be undone.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={isDeleting}>
              Cancel
            </Button>
            {sharedWithOthers.length > 0 && (
              <Button variant="destructive" onClick={() => void confirmDeleteRecipe(true)} disabled={isDeleting}>
                Delete everywhere
              </Button>
            )}
            <Button
              variant={sharedWithOthers.length > 0 ? 'outline' : 'destructive'}
              onClick={() => void confirmDeleteRecipe(sharedWithOthers.length === 0)}
              disabled={isDeleting}
            >
              {isDeleting
                ? 'Removing…'
                : sharedWithOthers.length > 0
                  ? 'Remove from this cookbook'
                  : 'Delete recipe'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CookbookPickerDialog
        open={placement !== null}
        onOpenChange={(open) => !open && setPlacement(null)}
        title={placement === 'move' ? 'Move to cookbook' : 'Add to cookbook'}
        description={
          placement === 'move'
            ? 'It leaves this cookbook. Cook history stays with the recipe.'
            : 'The same recipe shows up there too. Edits and cook history stay in sync.'
        }
        cookbooks={otherCookbooks}
        busy={placing}
        onSelect={(id) => void handlePlace(id)}
      />
    </div>
  );
}

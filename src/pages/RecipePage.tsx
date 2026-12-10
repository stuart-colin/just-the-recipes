import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Folders, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useUserCookbooks } from '@/hooks/useUserCookbooks';
import { createCookbook, getCookbookById } from '@/lib/cookbookService';
import { recipeCookbookIds } from '@/lib/recipeMembership';
import {
  deleteRecipe,
  getRecipeBySlug,
  migrateCookbookRecipes,
  removeRecipeFromCookbook,
  setRecipeCookbooks,
  updateRecipeInCookbook,
} from '@/lib/recipeService';
import { recipeDisplayTitle } from '@/lib/utils';
import { CookbookShareActions } from '@/components/CookbookShareActions';
import type { Cookbook, Recipe, RecipeInput } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import RecipeManualForm from '@/components/RecipeManualForm';
import { CookbookMembershipDialog } from '@/components/CookbookMembershipDialog';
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
  const { cookbooks, loading: cookbooksLoading } = useUserCookbooks(user?.uid);
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [managing, setManaging] = useState(false);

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

  const cookbookTitle = (id: string) => cookbooks.find((book) => book.id === id)?.title;

  const handleMembership = async (cookbookIds: string[]) => {
    if (!user || !recipe) return;
    const updated = await setRecipeCookbooks(user.uid, cookbookId, recipe.id, cookbookIds);
    const nextIds = recipeCookbookIds(updated);
    if (!nextIds.includes(cookbookId)) {
      toast.success(`Removed ${recipeTitle} from this cookbook`);
      navigate(`/book/${nextIds[0]}/r/${encodeURIComponent(updated.slug)}`);
      return;
    }
    setRecipe(updated);
    const added = cookbookIds.filter((id) => !membership.includes(id));
    const removed = membership.filter((id) => !cookbookIds.includes(id));
    if (added.length > 0 && removed.length === 0) {
      const name = added.length === 1 ? cookbookTitle(added[0]) : undefined;
      toast.success(name ? `Added to ${name}` : `Added to ${added.length} cookbooks`);
    } else if (removed.length > 0 && added.length === 0) {
      const name = removed.length === 1 ? cookbookTitle(removed[0]) : undefined;
      toast.success(name ? `Removed from ${name}` : `Removed from ${removed.length} cookbooks`);
    } else {
      toast.success('Updated cookbooks');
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
                aria-label="Cookbooks"
                title="Cookbooks"
                onClick={() => setManaging(true)}
                disabled={isDeleting}
              >
                <Folders />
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

      <CookbookMembershipDialog
        open={managing}
        onOpenChange={setManaging}
        cookbooks={cookbooks}
        memberIds={membership}
        currentCookbookId={cookbookId}
        loading={cookbooksLoading}
        onSave={handleMembership}
        onCreate={async ({ title, description, icon }) => {
          if (!user) throw new Error('Sign in to create a cookbook.');
          return createCookbook(user.uid, title, description, icon);
        }}
      />
    </div>
  );
}

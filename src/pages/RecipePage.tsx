import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/auth/AuthProvider';
import { useCopyLink } from '@/hooks/useCopyLink';
import { getCookbookById } from '@/lib/cookbookService';
import { deleteRecipeFromCookbook, getRecipeBySlug, updateRecipeInCookbook } from '@/lib/recipeService';
import { isShareCode, recipeSharePath } from '@/lib/shareLinks';
import { recipeDisplayTitle } from '@/lib/utils';
import type { Cookbook, Recipe, RecipeInput } from '@/types';
import RecipeDetail from '@/components/RecipeDetail';
import RecipeManualForm from '@/components/RecipeManualForm';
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
  const { copyLink } = useCopyLink();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [cookbook, setCookbook] = useState<Cookbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editing, setEditing] = useState(false);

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

  const isOwner = Boolean(user && cookbook && cookbook.ownerId === user.uid);
  const recipeTitle = recipe ? recipeDisplayTitle(recipe) : 'this recipe';

  const confirmDeleteRecipe = async () => {
    if (!recipe || !isOwner || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteRecipeFromCookbook(cookbookId, recipe.id);
      toast.success(`Deleted ${recipeTitle}`);
      navigate(`/book/${cookbookId}`);
    } catch (err) {
      console.error('Failed to delete recipe', err);
      toast.error(err instanceof Error ? err.message : 'Could not delete that recipe.');
      setIsDeleting(false);
    }
  };

  const copyRecipeShareLink = async () => {
    if (!cookbook || !recipe) return;
    if (cookbook.visibility !== 'unlisted' || !isShareCode(cookbook.shareId)) {
      toast.message('Share the cookbook (or copy its link) first to share recipe links.');
      return;
    }
    const url = `${window.location.origin}${recipeSharePath(cookbook, recipe.slug)}`;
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
          <>
            <Button variant="outline" size="sm" onClick={() => void copyRecipeShareLink()}>
              Copy recipe link
            </Button>
            {isOwner && (
              <Button variant="outline" size="sm" onClick={() => setEditing(true)} disabled={isDeleting}>
                Edit recipe
              </Button>
            )}
            {isOwner && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(true)}
                disabled={isDeleting}
              >
                Delete recipe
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
              Changes stay on this recipe. The link and cook notes stay with it.
            </DialogDescription>
          </DialogHeader>
          <RecipeManualForm
            key={recipe.id}
            initialRecipe={recipe}
            submitLabel="Save changes"
            resetOnSuccess={false}
            onSubmit={async (data: RecipeInput) => {
              try {
                const updated = await updateRecipeInCookbook(cookbookId, recipe.id, data);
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
            <DialogTitle>Delete this recipe?</DialogTitle>
            <DialogDescription>
              {recipeTitle} will be removed from this cookbook, including its cook notes. This
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmDeleteRecipe()}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting…' : 'Delete recipe'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

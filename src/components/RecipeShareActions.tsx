import { useState } from 'react';
import { toast } from 'sonner';
import { Link2, Lock, Share2 } from 'lucide-react';
import { useCopyLink } from '@/hooks/useCopyLink';
import { shareRecipe, updateRecipeVisibility } from '@/lib/recipeService';
import { isShareCode, soloRecipeSharePath } from '@/lib/shareLinks';
import type { Recipe } from '@/types';
import { Button } from '@/components/ui/button';

interface RecipeShareActionsProps {
  ownerId: string;
  recipe: Recipe;
  onUpdated?: (recipe: Recipe) => void;
}

/** Shares this recipe only. The cookbook stays private unless it is shared on its own. */
export function RecipeShareActions({ ownerId, recipe, onUpdated }: RecipeShareActionsProps) {
  const { copyLink } = useCopyLink();
  const [busy, setBusy] = useState(false);
  const shared = recipe.visibility === 'unlisted';

  const copyShareLink = async () => {
    if (!shared) return;
    setBusy(true);
    try {
      const ready = isShareCode(recipe.shareId || '') ? recipe : await shareRecipe(ownerId, recipe);
      if (ready !== recipe) onUpdated?.(ready);
      const url = `${window.location.origin}${soloRecipeSharePath({
        title: ready.title,
        shareId: ready.shareId || '',
      })}`;
      const ok = await copyLink(url);
      if (ok) toast.success('Link copied');
      else toast.message(url);
    } catch (err) {
      console.error(err);
      toast.error('Could not copy that share link.');
    } finally {
      setBusy(false);
    }
  };

  const toggleShare = async () => {
    setBusy(true);
    try {
      if (shared) {
        await updateRecipeVisibility(ownerId, recipe.id, 'private');
        onUpdated?.({ ...recipe, visibility: 'private' });
        toast.message('Recipe is private again.');
        return;
      }
      const next = await shareRecipe(ownerId, recipe);
      onUpdated?.(next);
      toast.success('Recipe shared');
    } catch (err) {
      console.error(err);
      toast.error('Could not change sharing for this recipe.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {shared && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Copy recipe link"
          title="Copy recipe link"
          disabled={busy}
          onClick={() => void copyShareLink()}
        >
          <Link2 />
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={shared ? 'Make private' : 'Share recipe'}
        title={shared ? 'Make private' : 'Share recipe'}
        disabled={busy}
        onClick={() => void toggleShare()}
      >
        {shared ? <Lock /> : <Share2 />}
      </Button>
    </>
  );
}

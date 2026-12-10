import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { Cookbook } from '@/types';
import { deleteCookbook } from '@/lib/cookbookService';
import { splitCookbookRecipes } from '@/lib/recipeService';
import { Button } from '@/components/ui/button';
import { CookbookEditorForm, type CookbookEditorValues } from '@/components/CookbookEditorDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CookbookDeleteDialogProps {
  cookbook: Cookbook | null;
  ownerId: string | undefined;
  otherCookbooks: Cookbook[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (values: CookbookEditorValues) => Promise<Cookbook>;
  onDeleted: () => void;
}

function recipePhrase(count: number): string {
  return `${count} ${count === 1 ? 'recipe' : 'recipes'}`;
}

export function CookbookDeleteDialog({
  cookbook,
  ownerId,
  otherCookbooks,
  open,
  onOpenChange,
  onCreate,
  onDeleted,
}: CookbookDeleteDialogProps) {
  const saving = useRef(false);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Cookbook[]>([]);
  const [destinationId, setDestinationId] = useState<string | null>(null);
  const [exclusiveRecipes, setExclusiveRecipes] = useState<{ id: string; title: string }[]>([]);
  const [sharedCount, setSharedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !cookbook || !ownerId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setExclusiveRecipes([]);
    setSharedCount(0);
    setCreating(false);
    setCreated([]);
    setDestinationId(null);
    const cookbookId = cookbook.id;
    void splitCookbookRecipes(ownerId, cookbookId)
      .then((split) => {
        if (cancelled) return;
        setExclusiveRecipes(split.exclusiveRecipes);
        setSharedCount(split.sharedIds.length);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not check recipes in this cookbook.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, cookbook, ownerId]);

  const requestClose = (next: boolean) => {
    if (!next && (busy || saving.current)) return;
    onOpenChange(next);
  };

  const listed = [
    ...otherCookbooks.filter((book) => book.id !== cookbook?.id),
    ...created.filter((book) => book.id !== cookbook?.id && !otherCookbooks.some((existing) => existing.id === book.id)),
  ];

  const exclusiveCount = exclusiveRecipes.length;

  const runDelete = async (deleteExclusive: boolean) => {
    if (!cookbook || !ownerId || saving.current) return;
    if (!deleteExclusive && exclusiveCount > 0 && !destinationId) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      await deleteCookbook(ownerId, cookbook, {
        destinationId: deleteExclusive ? undefined : destinationId ?? undefined,
        deleteExclusive,
      });
      toast.success(`Deleted ${cookbook.title}`);
      onDeleted();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete that cookbook.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const description = (() => {
    if (loading) return 'Checking recipes…';
    if (error) return 'Recipes in this cookbook could not be checked.';
    if (exclusiveCount === 0 && sharedCount === 0) return 'This cookbook has no recipes.';
    if (exclusiveCount === 0) {
      return `${recipePhrase(sharedCount)} stay in your other cookbooks, including their cook notes.`;
    }
    const onlyHere = `${recipePhrase(exclusiveCount)} ${exclusiveCount === 1 ? 'is' : 'are'} only in this cookbook, including cook notes.`;
    if (sharedCount === 0) return onlyHere;
    return `${onlyHere} ${recipePhrase(sharedCount)} stay in your other cookbooks.`;
  })();

  return (
    <Dialog open={open} onOpenChange={requestClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Delete {cookbook?.title || 'cookbook'}?</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {!loading && exclusiveCount > 0 && (
          <>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {exclusiveRecipes.map((recipe) => (
                <li key={recipe.id}>{recipe.title}</li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              Send them to another cookbook. Cook notes stay with them.
            </p>
            <div className="grid gap-2 justify-items-start">
              {listed.map((book) => (
                <Button
                  key={book.id}
                  type="button"
                  variant={destinationId === book.id ? 'default' : 'outline'}
                  className="w-full justify-start"
                  disabled={busy}
                  onClick={() => setDestinationId(book.id)}
                >
                  {book.title}
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="New cookbook"
                title="New cookbook"
                aria-expanded={creating}
                disabled={busy || creating}
                onClick={() => setCreating(true)}
              >
                <Plus />
              </Button>
            </div>
            {creating && (
              <CookbookEditorForm
                mode="create"
                embedded
                idPrefix="delete-cookbook"
                savingRef={saving}
                onCancel={() => {
                  if (saving.current) return;
                  setCreating(false);
                }}
                onSubmit={async (values) => {
                  const book = await onCreate(values);
                  setCreated((current) => [...current, book]);
                  setDestinationId(book.id);
                  setCreating(false);
                }}
              />
            )}
          </>
        )}
        {!creating && (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => requestClose(false)} disabled={busy || loading}>
              Cancel
            </Button>
            {!loading && !error && exclusiveCount > 0 && (
              <Button type="button" variant="destructive" onClick={() => void runDelete(true)} disabled={busy}>
                {busy ? 'Deleting…' : `Delete ${recipePhrase(exclusiveCount)}`}
              </Button>
            )}
            {!loading && !error && (
              <Button
                type="button"
                variant={exclusiveCount > 0 ? 'default' : 'destructive'}
                onClick={() => void runDelete(false)}
                disabled={busy || (exclusiveCount > 0 && !destinationId)}
              >
                {busy ? 'Deleting…' : exclusiveCount > 0 ? 'Move and delete' : 'Delete cookbook'}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

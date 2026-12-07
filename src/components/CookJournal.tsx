import { useEffect, useState, type FormEvent } from 'react';
import { Bookmark, ChefHat, Pencil, Trash2 } from 'lucide-react';
import {
  TOP_SHELF_SOFT_LIMIT,
  countTopShelfRecipes,
  deleteCook,
  listenToCooks,
  logCook,
  setTopShelf,
  updateCook,
} from '@/lib/cookService';
import { formatRelativeCooked, parseDateInputValue, toDate, toDateInputValue } from '@/lib/utils';
import type { CookEvent, Recipe } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CookJournalProps {
  recipe: Recipe;
  onRecipeMetaChange?: (patch: Partial<Recipe>) => void;
}

export default function CookJournal({ recipe, onRecipeMetaChange }: CookJournalProps) {
  const cookbookId = recipe.cookbookId;
  const recipeId = recipe.id;

  const [cooks, setCooks] = useState<CookEvent[]>([]);
  const [cooksError, setCooksError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const [logOpen, setLogOpen] = useState(false);
  const [logDate, setLogDate] = useState(toDateInputValue());
  const [logNote, setLogNote] = useState('');

  const [editCook, setEditCook] = useState<CookEvent | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');

  const [deleteCookId, setDeleteCookId] = useState<string | null>(null);

  const [topShelfWarning, setTopShelfWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!cookbookId || !recipeId) return;
    const unsub = listenToCooks(cookbookId, recipeId, (next, error) => {
      if (error) {
        setCooksError(error.message);
        setCooks([]);
        return;
      }
      setCooksError(null);
      setCooks(next);
      onRecipeMetaChange?.({
        timesCooked: next.length,
        lastCookedAt: next[0]?.cookedAt,
      });
    });
    return unsub;
    // Intentionally omit onRecipeMetaChange to avoid resubscribe loops from inline parents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cookbookId, recipeId]);

  if (!cookbookId || !recipeId) return null;

  const timesCooked = typeof recipe.timesCooked === 'number' ? recipe.timesCooked : cooks.length;
  const visibleCooks = showAll ? cooks : cooks.slice(0, 3);

  const openLogDialog = () => {
    setLogDate(toDateInputValue());
    setLogNote('');
    setLogOpen(true);
  };

  const handleLogCook = async (e: FormEvent) => {
    e.preventDefault();
    const cookedAt = parseDateInputValue(logDate) ?? new Date();
    setBusy(true);
    try {
      await logCook(cookbookId, recipeId, {
        cookedAt,
        note: logNote.trim() || undefined,
      });
      onRecipeMetaChange?.({
        timesCooked: timesCooked + 1,
        lastCookedAt: cookedAt,
      });
      setLogOpen(false);
    } catch (err) {
      console.error(err);
      setCooksError(err instanceof Error ? err.message : 'Failed to log cook');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleTopShelf = async () => {
    const next = !recipe.onTopShelf;
    setTopShelfWarning(null);
    setBusy(true);
    try {
      if (next && !recipe.onTopShelf) {
        const count = await countTopShelfRecipes(cookbookId);
        if (count >= TOP_SHELF_SOFT_LIMIT) {
          setTopShelfWarning(
            `You already have ${count} on the top shelf (soft guide is ${TOP_SHELF_SOFT_LIMIT}). Still pinning.`
          );
        }
      }
      await setTopShelf(cookbookId, recipeId, next);
      onRecipeMetaChange?.({ onTopShelf: next });
    } catch (err) {
      console.error(err);
      setCooksError(err instanceof Error ? err.message : 'Failed to update top shelf');
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (cook: CookEvent) => {
    setEditCook(cook);
    setEditDate(toDateInputValue(cook.cookedAt));
    setEditNote(cook.note ?? '');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editCook) return;
    const cookedAt = parseDateInputValue(editDate);
    setBusy(true);
    try {
      await updateCook(cookbookId, recipeId, editCook.id, {
        cookedAt: cookedAt ?? undefined,
        note: editNote,
      });
      setEditCook(null);
    } catch (err) {
      console.error(err);
      setCooksError(err instanceof Error ? err.message : 'Failed to update cook');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteCookId) return;
    setBusy(true);
    try {
      await deleteCook(cookbookId, recipeId, deleteCookId);
      onRecipeMetaChange?.({
        timesCooked: Math.max(0, timesCooked - 1),
      });
      setDeleteCookId(null);
    } catch (err) {
      console.error(err);
      setCooksError(err instanceof Error ? err.message : 'Failed to delete cook');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="py-4 gap-4">
      <CardHeader className="px-4 py-0">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <CardTitle as="h3" className="text-lg flex items-center gap-2">
              <ChefHat className="size-5" />
              Cook journal
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {timesCooked > 0
                ? `Made ${timesCooked} ${timesCooked === 1 ? 'time' : 'times'} · Last ${formatRelativeCooked(recipe.lastCookedAt)}`
                : 'Not cooked yet'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={recipe.onTopShelf ? 'default' : 'outline'}
              size="sm"
              disabled={busy}
              aria-pressed={recipe.onTopShelf}
              onClick={() => void handleToggleTopShelf()}
            >
              <Bookmark className={recipe.onTopShelf ? 'fill-current' : undefined} />
              Top Shelf
            </Button>
            <Button type="button" size="sm" disabled={busy} onClick={openLogDialog}>
              Made it
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 space-y-4">
        {topShelfWarning && <p className="text-sm text-muted-foreground">{topShelfWarning}</p>}
        {cooksError && <p className="text-sm text-destructive">{cooksError}</p>}

        {cooks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No cook history yet. Tap Made it after you cook.</p>
        ) : (
          <ul className="space-y-2">
            {visibleCooks.map((cook) => {
              const when = toDate(cook.cookedAt);
              return (
                <li
                  key={cook.id}
                  className="flex items-start justify-between gap-3 rounded-md bg-muted/40 px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium">
                      {when ? when.toLocaleDateString() : 'Unknown date'}
                      <span className="ml-2 font-normal text-muted-foreground">
                        ({formatRelativeCooked(cook.cookedAt)})
                      </span>
                    </div>
                    {cook.note ? (
                      <p className="text-muted-foreground mt-0.5 whitespace-pre-wrap break-words">
                        {cook.note}
                      </p>
                    ) : (
                      <p className="text-muted-foreground/70 italic mt-0.5">No note</p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={busy}
                      aria-label="Edit cook entry"
                      onClick={() => openEdit(cook)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive"
                      disabled={busy}
                      aria-label="Delete cook entry"
                      onClick={() => setDeleteCookId(cook.id)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {cooks.length > 3 && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show less' : `Show all ${cooks.length} cooks`}
          </Button>
        )}
      </CardContent>

      <Dialog open={logOpen} onOpenChange={setLogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={(e) => void handleLogCook(e)}>
            <DialogHeader>
              <DialogTitle>Log a cook</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-2">
                <Label htmlFor="cook-date">Date</Label>
                <Input
                  id="cook-date"
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cook-note">Note for future you</Label>
                <Textarea
                  id="cook-note"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="Halved the salt, kids loved it…"
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editCook)} onOpenChange={(open) => !open && setEditCook(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={(e) => void handleSaveEdit(e)}>
            <DialogHeader>
              <DialogTitle>Edit cook</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-2">
                <Label htmlFor="edit-cook-date">Date</Label>
                <Input
                  id="edit-cook-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-cook-note">Note</Label>
                <Textarea
                  id="edit-cook-note"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditCook(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteCookId)} onOpenChange={(open) => !open && setDeleteCookId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete cook entry?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            This removes the cook from your journal. You can&apos;t undo it.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteCookId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void handleConfirmDelete()}
            >
              {busy ? 'Deleting…' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

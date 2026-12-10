import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Cookbook } from '@/types';
import { MAX_RECIPE_COOKBOOKS } from '@/lib/recipeMembership';
import { cn } from '@/lib/utils';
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

interface CookbookMembershipDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cookbooks: Cookbook[];
  memberIds: string[];
  currentCookbookId?: string;
  loading?: boolean;
  onSave: (cookbookIds: string[]) => Promise<void>;
  onCreate: (values: CookbookEditorValues) => Promise<Cookbook>;
}

function startingSelection(memberIds: string[], currentCookbookId?: string): string[] {
  const ids = memberIds.filter(Boolean);
  if (currentCookbookId && !ids.includes(currentCookbookId)) return [currentCookbookId, ...ids];
  return ids;
}

function sameSelection(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const extras = new Set(right);
  return left.every((id) => extras.has(id));
}

export function CookbookMembershipDialog({
  open,
  onOpenChange,
  cookbooks,
  memberIds,
  currentCookbookId,
  loading = false,
  onSave,
  onCreate,
}: CookbookMembershipDialogProps) {
  const saving = useRef(false);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Cookbook[]>([]);
  const [selected, setSelected] = useState<string[]>(() => startingSelection(memberIds, currentCookbookId));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(open);

  if (open !== sessionOpen) {
    setSessionOpen(open);
    if (open) {
      setSelected(startingSelection(memberIds, currentCookbookId));
      setCreated([]);
      setCreating(false);
      setError(null);
      setBusy(false);
    }
  }

  const requestClose = (next: boolean) => {
    if (!next && (busy || saving.current)) return;
    onOpenChange(next);
  };

  const listed = [
    ...cookbooks,
    ...created.filter((book) => !cookbooks.some((existing) => existing.id === book.id)),
  ];
  const atCap = selected.length >= MAX_RECIPE_COOKBOOKS;
  const unchanged = sameSelection(selected, startingSelection(memberIds, currentCookbookId));

  const toggle = (cookbookId: string) => {
    setSelected((current) => {
      if (current.includes(cookbookId)) {
        if (current.length === 1) return current;
        return current.filter((id) => id !== cookbookId);
      }
      if (current.length >= MAX_RECIPE_COOKBOOKS) return current;
      return [...current, cookbookId];
    });
    setError(null);
  };

  const save = async () => {
    if (saving.current || unchanged) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      await onSave(selected);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update cookbooks.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={requestClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cookbooks</DialogTitle>
          <DialogDescription>
            The same recipe shows up in each checked cookbook. Edits and cook history stay in sync.
          </DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-muted-foreground">Loading cookbooks…</p>}
        <div className="grid gap-2 justify-items-start">
          {listed.map((book) => {
            const checked = selected.includes(book.id);
            const locked = checked && selected.length === 1;
            const capped = !checked && atCap;
            const disabled = busy || locked || capped;
            const reason = locked
              ? 'A recipe stays in at least one cookbook.'
              : capped
                ? `A recipe can only be in ${MAX_RECIPE_COOKBOOKS} cookbooks.`
                : undefined;
            return (
              <label
                key={book.id}
                htmlFor={`membership-${book.id}`}
                title={reason}
                className={cn(
                  'flex w-full items-center gap-3 rounded-md border border-primary bg-white px-3 py-2 text-sm font-medium text-primary',
                  capped ? 'opacity-50' : 'hover:bg-accent',
                  locked && 'cursor-not-allowed'
                )}
              >
                <input
                  id={`membership-${book.id}`}
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(book.id)}
                />
                {book.title}
              </label>
            );
          })}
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
        {atCap && (
          <p className="text-sm text-muted-foreground">
            A recipe can only be in {MAX_RECIPE_COOKBOOKS} cookbooks.
          </p>
        )}
        {creating && (
          <CookbookEditorForm
            mode="create"
            embedded
            idPrefix="membership-cookbook"
            savingRef={saving}
            onCancel={() => {
              if (saving.current) return;
              setCreating(false);
            }}
            onSubmit={async (values) => {
              const book = await onCreate(values);
              setCreated((current) => [...current, book]);
              setSelected((current) =>
                current.length >= MAX_RECIPE_COOKBOOKS || current.includes(book.id)
                  ? current
                  : [...current, book.id]
              );
              setCreating(false);
            }}
          />
        )}
        {!creating && (
          <>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => requestClose(false)} disabled={busy}>
                Cancel
              </Button>
              <Button type="button" onClick={() => void save()} disabled={busy || unchanged || selected.length === 0}>
                {busy ? 'Saving…' : 'Save'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

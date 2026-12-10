import { FormEvent, useRef, useState } from 'react';
import { COOKBOOK_DESCRIPTION_MAX, COOKBOOK_TITLE_MAX } from '@/lib/cookbookDraft';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CookbookEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialTitle?: string;
  initialDescription?: string;
  onSubmit: (values: { title: string; description: string }) => Promise<void>;
}

export function CookbookEditorDialog({
  open,
  onOpenChange,
  mode,
  initialTitle = '',
  initialDescription = '',
  onSubmit,
}: CookbookEditorDialogProps) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(open);
  const saving = useRef(false);

  if (open !== sessionOpen) {
    setSessionOpen(open);
    if (open) {
      setTitle(initialTitle);
      setDescription(initialDescription);
      setError(null);
      setBusy(false);
    }
  }

  const requestClose = () => {
    if (saving.current) return;
    onOpenChange(false);
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title, description });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save cookbook.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{mode === 'create' ? 'New cookbook' : 'Edit cookbook'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cookbook-name">Name</Label>
            <Input
              id="cookbook-name"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={COOKBOOK_TITLE_MAX}
              required
              autoFocus
              disabled={busy}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cookbook-description">Description</Label>
            <Textarea
              id="cookbook-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={COOKBOOK_DESCRIPTION_MAX}
              rows={3}
              disabled={busy}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={requestClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? (mode === 'create' ? 'Creating…' : 'Saving…') : mode === 'create' ? 'Create' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

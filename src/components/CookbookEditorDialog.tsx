import { FormEvent, useRef, useState, type MutableRefObject } from 'react';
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

export interface CookbookEditorValues {
  title: string;
  description: string;
}

interface CookbookEditorFormProps {
  mode: 'create' | 'edit';
  initialTitle?: string;
  initialDescription?: string;
  idPrefix?: string;
  /** Skip the dialog title when the form sits inside another dialog. */
  embedded?: boolean;
  savingRef?: MutableRefObject<boolean>;
  onCancel: () => void;
  onSubmit: (values: CookbookEditorValues) => Promise<void>;
}

export function CookbookEditorForm({
  mode,
  initialTitle = '',
  initialDescription = '',
  idPrefix = 'cookbook',
  embedded = false,
  savingRef,
  onCancel,
  onSubmit,
}: CookbookEditorFormProps) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const localSaving = useRef(false);
  const saving = savingRef ?? localSaving;

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title, description });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save cookbook.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4">
      {embedded ? (
        <h3 className="text-lg leading-none font-semibold">
          {mode === 'create' ? 'New cookbook' : 'Edit cookbook'}
        </h3>
      ) : (
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'New cookbook' : 'Edit cookbook'}</DialogTitle>
        </DialogHeader>
      )}
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input
          id={`${idPrefix}-name`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={COOKBOOK_TITLE_MAX}
          required
          autoFocus
          disabled={busy}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-description`}>Description</Label>
        <Textarea
          id={`${idPrefix}-description`}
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
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? (mode === 'create' ? 'Creating…' : 'Saving…') : mode === 'create' ? 'Create' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface CookbookEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialTitle?: string;
  initialDescription?: string;
  onSubmit: (values: CookbookEditorValues) => Promise<void>;
}

export function CookbookEditorDialog({
  open,
  onOpenChange,
  mode,
  initialTitle = '',
  initialDescription = '',
  onSubmit,
}: CookbookEditorDialogProps) {
  const saving = useRef(false);
  const [sessionOpen, setSessionOpen] = useState(open);
  const [sessionKey, setSessionKey] = useState(0);

  if (open !== sessionOpen) {
    setSessionOpen(open);
    if (open) setSessionKey((key) => key + 1);
  }

  const requestClose = () => {
    if (saving.current) return;
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
      <DialogContent className="sm:max-w-md">
        <CookbookEditorForm
          key={sessionKey}
          mode={mode}
          initialTitle={initialTitle}
          initialDescription={initialDescription}
          savingRef={saving}
          onCancel={requestClose}
          onSubmit={async (values) => {
            await onSubmit(values);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

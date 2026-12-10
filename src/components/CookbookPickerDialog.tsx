import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { Cookbook } from '@/types';
import { Button } from '@/components/ui/button';
import { CookbookEditorForm, type CookbookEditorValues } from '@/components/CookbookEditorDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CookbookPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  cookbooks: Cookbook[];
  loading?: boolean;
  busy?: boolean;
  onSelect: (cookbookId: string, title?: string) => void | Promise<void>;
  onCreate: (values: CookbookEditorValues) => Promise<Cookbook>;
}

export function CookbookPickerDialog({
  open,
  onOpenChange,
  title,
  description,
  cookbooks,
  loading = false,
  busy = false,
  onSelect,
  onCreate,
}: CookbookPickerDialogProps) {
  const saving = useRef(false);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Cookbook[]>([]);
  const [sessionOpen, setSessionOpen] = useState(open);

  if (open !== sessionOpen) {
    setSessionOpen(open);
    if (!open) {
      setCreating(false);
      setCreated([]);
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

  return (
    <Dialog open={open} onOpenChange={requestClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-muted-foreground">Loading cookbooks…</p>}
        {!loading && listed.length === 0 && (
          <p className="text-sm text-muted-foreground">No cookbooks yet.</p>
        )}
        <div className="grid gap-2 justify-items-start">
          {listed.map((book) => (
            <Button
              key={book.id}
              type="button"
              variant="outline"
              className="w-full justify-start"
              disabled={busy}
              onClick={() => void onSelect(book.id, book.title)}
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
            idPrefix="picker-cookbook"
            savingRef={saving}
            onCancel={() => {
              if (saving.current) return;
              setCreating(false);
            }}
            onSubmit={async (values) => {
              const book = await onCreate(values);
              setCreated((current) => [...current, book]);
              await onSelect(book.id, book.title);
              setCreating(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

import { Link } from 'react-router-dom';
import type { Cookbook } from '@/types';
import { Button } from '@/components/ui/button';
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
  onSelect: (cookbookId: string) => void;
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
}: CookbookPickerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-muted-foreground">Loading cookbooks…</p>}
        {!loading && cookbooks.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Create another cookbook first, from{' '}
            <Link to="/" className="underline">
              your cookbooks
            </Link>
            .
          </p>
        )}
        <div className="grid gap-2">
          {cookbooks.map((book) => (
            <Button
              key={book.id}
              type="button"
              variant="outline"
              className="justify-start"
              disabled={busy}
              onClick={() => onSelect(book.id)}
            >
              {book.title}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

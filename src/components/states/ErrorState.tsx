import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface ErrorStateProps {
  title?: string;
  message: string;
  backTo?: string;
  backLabel?: string;
  action?: ReactNode;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  backTo,
  backLabel = 'Back',
  action,
}: ErrorStateProps) {
  return (
    <div className="text-center py-10 space-y-4" role="alert">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="text-muted-foreground">{message}</p>
      {action}
      {backTo && (
        <Button asChild variant="ghost" size="sm">
          <Link to={backTo}>← {backLabel}</Link>
        </Button>
      )}
    </div>
  );
}

interface InlineErrorProps {
  message: string;
}

export function InlineError({ message }: InlineErrorProps) {
  return (
    <div
      className="border border-destructive/30 bg-destructive/10 text-destructive px-4 py-3 rounded text-center"
      role="alert"
    >
      {message}
    </div>
  );
}

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface PageHeaderProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
  /** Centered eyebrow + title (share pages). */
  centered?: boolean;
  eyebrow?: string;
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  backLabel = 'Back',
  actions,
  centered = false,
  eyebrow,
}: PageHeaderProps) {
  return (
    <div
      className={
        centered
          ? 'text-center space-y-1'
          : 'flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3'
      }
    >
      <div className={centered ? undefined : 'min-w-0 flex-1'}>
        {backTo && (
          <Button asChild variant="ghost" size="sm" className={title || subtitle ? 'mb-1 -ml-2' : '-ml-2'}>
            <Link to={backTo}>← {backLabel}</Link>
          </Button>
        )}
        {eyebrow && (
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">{eyebrow}</p>
        )}
        {typeof title === 'string' ? (
          <h2 className="text-2xl font-semibold">{title}</h2>
        ) : (
          title
        )}
        {subtitle && <div className="text-sm text-muted-foreground mt-1">{subtitle}</div>}
      </div>
      {actions && (
        <div className={centered ? 'mt-3 flex flex-wrap justify-center gap-2' : 'flex flex-wrap gap-2 shrink-0'}>
          {actions}
        </div>
      )}
    </div>
  );
}

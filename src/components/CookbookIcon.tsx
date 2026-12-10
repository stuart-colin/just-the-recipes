import { cookbookIconComponent } from '@/lib/cookbookIcons';
import { cn } from '@/lib/utils';

export function CookbookIcon({ name, className }: { name?: string; className?: string }) {
  const Icon = cookbookIconComponent(name);
  if (!Icon) return null;
  return (
    <span className={cn('inline-flex h-[1lh] shrink-0 items-center text-primary', className)}>
      <Icon className="size-[1em]" aria-hidden />
    </span>
  );
}

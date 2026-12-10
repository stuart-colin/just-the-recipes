import { useEffect, useId, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  RECIPE_FILTER_OPTIONS,
  RECIPE_SORT_OPTIONS,
  defaultSortDirection,
  sortDirectionLabel,
  type RecipeFilterKey,
  type RecipeSortKey,
  type SortDirection,
} from '@/lib/recipeBrowse';
import { cn } from '@/lib/utils';

interface RecipeBrowseMenuProps {
  sortKey: RecipeSortKey;
  sortDirection: SortDirection;
  activeFilters: Set<RecipeFilterKey>;
  onSortChange: (key: RecipeSortKey, direction: SortDirection) => void;
  onToggleFilter: (key: RecipeFilterKey) => void;
}

export default function RecipeBrowseMenu({
  sortKey,
  sortDirection,
  activeFilters,
  onSortChange,
  onToggleFilter,
}: RecipeBrowseMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [place, setPlace] = useState<{ top: number; right: number; width: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const button = buttonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const width = Math.min(256, window.innerWidth - 16);
      let right = window.innerWidth - rect.right;
      if (right + width > window.innerWidth - 8) right = Math.max(8, window.innerWidth - width - 8);
      setPlace({ top: rect.bottom + 8, right, width });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const chooseSort = (key: RecipeSortKey) => {
    if (key === sortKey) {
      onSortChange(key, sortDirection === 'asc' ? 'desc' : 'asc');
      return;
    }
    onSortChange(key, defaultSortDirection(key));
  };

  return (
    <div className="relative" ref={rootRef}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        ref={buttonRef}
        className="relative"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          activeFilters.size > 0
            ? `Sort and filter, ${activeFilters.size} active`
            : 'Sort and filter'
        }
        title={
          activeFilters.size > 0
            ? `Sort and filter, ${activeFilters.size} active`
            : 'Sort and filter'
        }
        onClick={() => setOpen((current) => !current)}
      >
        <SlidersHorizontal />
        {activeFilters.size > 0 && (
          <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />
        )}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-labelledby={titleId}
          style={place ? { top: place.top, right: place.right, width: place.width } : undefined}
          className="fixed z-50 rounded-lg border bg-popover p-3 text-popover-foreground shadow-md"
        >
          <p id={titleId} className="px-2 pb-1 text-xs font-medium text-muted-foreground">
            Sort
          </p>
          <div role="radiogroup" aria-label="Sort recipes" className="space-y-0.5">
            {RECIPE_SORT_OPTIONS.map((option) => {
              const selected = option.value === sortKey;
              const direction = sortDirectionLabel(sortKey, sortDirection);
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={selected ? `${option.label}, ${direction}. Reverse order.` : option.label}
                  title={selected ? `${option.label}, ${direction}. Reverse order.` : option.label}
                  onClick={() => chooseSort(option.value)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm',
                    selected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'
                  )}
                >
                  {option.label}
                  {selected &&
                    (sortDirection === 'asc' ? (
                      <ArrowUp className="size-4" />
                    ) : (
                      <ArrowDown className="size-4" />
                    ))}
                </button>
              );
            })}
          </div>
          <div className="mx-2 my-3 border-t border-border" />
          <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">Filter</p>
          <div className="flex flex-wrap gap-2 px-2">
            {RECIPE_FILTER_OPTIONS.map((option) => {
              const active = activeFilters.has(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onToggleFilter(option.value)}
                  className="rounded-sm"
                  aria-pressed={active}
                >
                  <Badge variant={active ? 'default' : 'outline'}>{option.label}</Badge>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

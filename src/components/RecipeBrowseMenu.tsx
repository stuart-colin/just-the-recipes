import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

const FILTER_ROWS: RecipeFilterKey[][] = [
  ['topShelf', 'stale90', 'fresh30'],
  ['neverCooked', 'cooked'],
];

const filtersByKey = new Map(RECIPE_FILTER_OPTIONS.map((option) => [option.value, option]));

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
  const chooseSort = (key: RecipeSortKey) => {
    if (key === sortKey) {
      onSortChange(key, sortDirection === 'asc' ? 'desc' : 'asc');
      return;
    }
    onSortChange(key, defaultSortDirection(key));
  };

  const summary =
    activeFilters.size > 0 ? `Sort and filter, ${activeFilters.size} active` : 'Sort and filter';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="relative"
          aria-label={summary}
          title={summary}
        >
          <SlidersHorizontal />
          {activeFilters.size > 0 && (
            <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} className="w-64 p-3">
        <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">Sort</p>
        <div role="group" aria-label="Sort recipes" className="space-y-0.5">
          {RECIPE_SORT_OPTIONS.map((option) => {
            const selected = option.value === sortKey;
            const direction = sortDirectionLabel(sortKey, sortDirection);
            return (
              <DropdownMenuItem
                key={option.value}
                onSelect={(event) => {
                  event.preventDefault();
                  chooseSort(option.value);
                }}
                aria-checked={selected}
                aria-label={selected ? `${option.label}, ${direction}. Reverse order.` : option.label}
                title={selected ? `${option.label}, ${direction}. Reverse order.` : option.label}
                className={cn('justify-between', selected && 'bg-accent text-accent-foreground')}
              >
                {option.label}
                {selected &&
                  (sortDirection === 'asc' ? (
                    <ArrowUp className="size-4" />
                  ) : (
                    <ArrowDown className="size-4" />
                  ))}
              </DropdownMenuItem>
            );
          })}
        </div>
        <DropdownMenuSeparator className="mx-2 my-3" />
        <p className="px-2 pb-2 text-xs font-medium text-muted-foreground">Filter</p>
        <div className="flex flex-col gap-2 px-2">
          {FILTER_ROWS.map((row) => (
            <div key={row.join('-')} className="flex gap-2">
              {row.map((key) => {
                const option = filtersByKey.get(key);
                if (!option) return null;
                const active = activeFilters.has(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onToggleFilter(option.value)}
                    className="rounded-sm"
                    title={option.title}
                    aria-pressed={active}
                  >
                    <Badge variant={active ? 'default' : 'outline'}>{option.label}</Badge>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

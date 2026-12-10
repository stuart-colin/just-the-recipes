import { toDate } from './utils';
import type { RecipeSummary } from '@/types';

export type RecipeSortKey = 'title' | 'lastCooked' | 'timesCooked' | 'recentlyAdded';
export type SortDirection = 'asc' | 'desc';

/** Title starts A–Z. Cook counts and dates start with the newest or largest. */
export function defaultSortDirection(sortKey: RecipeSortKey): SortDirection {
  return sortKey === 'title' ? 'asc' : 'desc';
}

export function sortDirectionLabel(sortKey: RecipeSortKey, direction: SortDirection): string {
  if (sortKey === 'title') return direction === 'asc' ? 'A–Z' : 'Z–A';
  if (sortKey === 'timesCooked') return direction === 'desc' ? 'Most' : 'Fewest';
  return direction === 'desc' ? 'Newest' : 'Oldest';
}

export type RecipeFilterKey =
  | 'topShelf'
  | 'neverCooked'
  | 'cooked'
  | 'stale90'
  | 'fresh30';

const DAY_MS = 24 * 60 * 60 * 1000;

function titleKey(recipe: RecipeSummary): string {
  return (recipe.title || recipe.name || '').toLowerCase();
}

function timesCookedOf(recipe: RecipeSummary): number {
  return typeof recipe.timesCooked === 'number' ? recipe.timesCooked : 0;
}

function matchesFilter(recipe: RecipeSummary, filter: RecipeFilterKey, now: Date): boolean {
  const times = timesCookedOf(recipe);
  const last = toDate(recipe.lastCookedAt);

  switch (filter) {
    case 'topShelf':
      return recipe.onTopShelf === true;
    case 'neverCooked':
      return times === 0 && !last;
    case 'cooked':
      return times > 0 || Boolean(last);
    case 'stale90':
      if (!last || times === 0) return false;
      return now.getTime() - last.getTime() >= 90 * DAY_MS;
    case 'fresh30': {
      if (!last) return false;
      return now.getTime() - last.getTime() <= 30 * DAY_MS;
    }
    default:
      return true;
  }
}

/** Combinable chips — recipe must match every active filter. */
export function applyRecipeFilters<T extends RecipeSummary>(
  recipes: T[],
  filters: Iterable<RecipeFilterKey>,
  now = new Date()
): T[] {
  const active = [...filters];
  if (active.length === 0) return recipes;
  return recipes.filter((recipe) => active.every((f) => matchesFilter(recipe, f, now)));
}

function compareRecipes(a: RecipeSummary, b: RecipeSummary, sortKey: RecipeSortKey): number {
  switch (sortKey) {
    case 'lastCooked': {
      const aTime = toDate(a.lastCookedAt)?.getTime() ?? 0;
      const bTime = toDate(b.lastCookedAt)?.getTime() ?? 0;
      if (bTime !== aTime) return bTime - aTime;
      return titleKey(a).localeCompare(titleKey(b));
    }
    case 'timesCooked': {
      const diff = timesCookedOf(b) - timesCookedOf(a);
      if (diff !== 0) return diff;
      return titleKey(a).localeCompare(titleKey(b));
    }
    case 'recentlyAdded': {
      const aTime = toDate(a.createdAt)?.getTime() ?? 0;
      const bTime = toDate(b.createdAt)?.getTime() ?? 0;
      if (bTime !== aTime) return bTime - aTime;
      return titleKey(a).localeCompare(titleKey(b));
    }
    case 'title':
    default:
      return titleKey(a).localeCompare(titleKey(b));
  }
}

export function sortRecipes<T extends RecipeSummary>(
  recipes: T[],
  sortKey: RecipeSortKey,
  direction: SortDirection = defaultSortDirection(sortKey)
): T[] {
  const sorted = [...recipes];
  const sign = direction === defaultSortDirection(sortKey) ? 1 : -1;
  sorted.sort((a, b) => sign * compareRecipes(a, b, sortKey));
  return sorted;
}

export const RECIPE_SORT_OPTIONS: { value: RecipeSortKey; label: string }[] = [
  { value: 'title', label: 'Title' },
  { value: 'lastCooked', label: 'Last cooked' },
  { value: 'timesCooked', label: 'Times cooked' },
  { value: 'recentlyAdded', label: 'Recently added' },
];

export const RECIPE_FILTER_OPTIONS: { value: RecipeFilterKey; label: string; title: string }[] = [
  { value: 'topShelf', label: 'Top Shelf', title: 'Your absolute favorites' },
  { value: 'stale90', label: 'Stale', title: "Haven't made in more than 90 days" },
  { value: 'fresh30', label: 'Fresh', title: 'Made in the past 30 days' },
  { value: 'neverCooked', label: 'Never cooked', title: 'Never cooked' },
  { value: 'cooked', label: 'Cooked', title: 'Cooked' },
];

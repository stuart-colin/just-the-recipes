import { describe, expect, it } from 'vitest';
import { applyRecipeFilters, sortRecipes } from './recipeBrowse';
import type { RecipeSummary } from '@/types';

const now = new Date('2026-06-15T12:00:00');

function recipe(partial: Partial<RecipeSummary> & Pick<RecipeSummary, 'id' | 'title' | 'slug'>): RecipeSummary {
  return partial;
}

describe('applyRecipeFilters', () => {
  const recipes: RecipeSummary[] = [
    recipe({
      id: '1',
      title: 'Staple',
      slug: 'staple',
      timesCooked: 10,
      lastCookedAt: new Date('2026-06-10'),
      onTopShelf: true,
    }),
    recipe({
      id: '2',
      title: 'Holiday',
      slug: 'holiday',
      timesCooked: 1,
      lastCookedAt: new Date('2025-12-01'),
      onTopShelf: true,
    }),
    recipe({
      id: '3',
      title: 'Wishlist',
      slug: 'wishlist',
      timesCooked: 0,
    }),
  ];

  it('filters top shelf', () => {
    expect(applyRecipeFilters(recipes, ['topShelf'], now).map((r) => r.id)).toEqual(['1', '2']);
  });

  it('filters never cooked', () => {
    expect(applyRecipeFilters(recipes, ['neverCooked'], now).map((r) => r.id)).toEqual(['3']);
  });

  it('filters stale (cooked but not in 90 days)', () => {
    expect(applyRecipeFilters(recipes, ['stale90'], now).map((r) => r.id)).toEqual(['2']);
  });

  it('filters fresh (cooked in the past 30 days)', () => {
    const withEdges: RecipeSummary[] = [
      ...recipes,
      recipe({
        id: '4',
        title: 'Edge',
        slug: 'edge',
        timesCooked: 1,
        lastCookedAt: new Date('2026-05-16T12:00:00'),
      }),
      recipe({
        id: '5',
        title: 'Older',
        slug: 'older',
        timesCooked: 1,
        lastCookedAt: new Date('2026-05-15T12:00:00'),
      }),
    ];
    expect(applyRecipeFilters(withEdges, ['fresh30'], now).map((r) => r.id)).toEqual(['1', '4']);
  });

  it('combines filters', () => {
    expect(applyRecipeFilters(recipes, ['topShelf', 'stale90'], now).map((r) => r.id)).toEqual(['2']);
  });
});

describe('sortRecipes', () => {
  const recipes: RecipeSummary[] = [
    recipe({
      id: 'a',
      title: 'Beta',
      slug: 'beta',
      timesCooked: 2,
      lastCookedAt: new Date('2026-01-01'),
      createdAt: new Date('2026-05-01'),
    }),
    recipe({
      id: 'b',
      title: 'Alpha',
      slug: 'alpha',
      timesCooked: 5,
      lastCookedAt: new Date('2026-06-01'),
      createdAt: new Date('2026-01-01'),
    }),
  ];

  it('sorts by title by default key', () => {
    expect(sortRecipes(recipes, 'title').map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('sorts by times cooked desc', () => {
    expect(sortRecipes(recipes, 'timesCooked').map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('sorts by last cooked desc', () => {
    expect(sortRecipes(recipes, 'lastCooked').map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('sorts by recently added desc', () => {
    expect(sortRecipes(recipes, 'recentlyAdded').map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('reverses each sort', () => {
    expect(sortRecipes(recipes, 'title', 'desc').map((r) => r.id)).toEqual(['a', 'b']);
    expect(sortRecipes(recipes, 'timesCooked', 'asc').map((r) => r.id)).toEqual(['a', 'b']);
    expect(sortRecipes(recipes, 'lastCooked', 'asc').map((r) => r.id)).toEqual(['a', 'b']);
    expect(sortRecipes(recipes, 'recentlyAdded', 'asc').map((r) => r.id)).toEqual(['b', 'a']);
  });
});

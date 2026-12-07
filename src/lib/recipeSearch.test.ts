import { describe, expect, it } from 'vitest';
import { filterRecipes } from './recipeSearch';
import { buildRecipeSearchText } from './recipeSearchText';
import type { RecipeSummary } from '@/types';

describe('buildRecipeSearchText', () => {
  it('includes title, author, categories, and ingredient names', () => {
    const text = buildRecipeSearchText({
      title: 'Carnitas',
      author: 'Stuart',
      categories: ['Pork', 'Mexican'],
      ingredients: [
        {
          title: 'Rub',
          items: [{ name: 'Cumin' }, 'salt'],
        },
      ],
    });

    expect(text).toContain('carnitas');
    expect(text).toContain('stuart');
    expect(text).toContain('pork');
    expect(text).toContain('cumin');
    expect(text).toContain('salt');
  });
});

describe('filterRecipes', () => {
  const recipes: RecipeSummary[] = [
    {
      id: 'a',
      title: 'Carnitas',
      slug: 'carnitas',
      author: 'Stuart',
      searchText: 'carnitas stuart pork cumin',
    },
    {
      id: 'b',
      title: 'Margarita',
      slug: 'margarita',
      categories: ['Cocktail'],
    },
  ];

  it('matches denormalized searchText across the full list', () => {
    expect(filterRecipes(recipes, 'cumin').map((r) => r.id)).toEqual(['a']);
  });

  it('falls back to title/categories when searchText is missing', () => {
    expect(filterRecipes(recipes, 'cocktail').map((r) => r.id)).toEqual(['b']);
  });

  it('returns all recipes for empty search', () => {
    expect(filterRecipes(recipes, '')).toHaveLength(2);
  });
});

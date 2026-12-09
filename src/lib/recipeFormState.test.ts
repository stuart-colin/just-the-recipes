import { describe, expect, it } from 'vitest';
import { formStateToRecipeInput, recipeInputToFormState } from './recipeFormState';
import type { RecipeInput } from '@/types';

const imported: RecipeInput = {
  title: 'Broccoli Cheddar Soup',
  description: 'A bold pot.',
  servings: '6 servings',
  ingredients: [
    {
      items: ['About 1 cup broccoli', { name: 'cheddar', quantity: 1, unit: 'cup', description: 'shredded' }],
    },
  ],
  instructions: [{ steps: ['Simmer until thick.'] }],
  images: {
    main: 'https://cdn.example.com/soup.jpg',
    gallery: [
      'https://cdn.example.com/soup-2.jpg',
      'https://cdn.example.com/soup-labeled.jpg',
    ],
  },
};

describe('recipe form mapping', () => {
  it('keeps stored plain-string ingredients untouched through edit and save', () => {
    const state = recipeInputToFormState(imported);
    expect(state.description).toBe('A bold pot.');
    expect(state.servings).toBe('6 servings');
    expect(state.ingredients[0].title).toBe('');
    expect(state.ingredients[0].items[0]).toEqual({
      name: 'About 1 cup broccoli',
      quantity: null,
      unit: '',
      description: '',
      plain: true,
    });
    expect(state.ingredients[0].items[1].plain).toBeUndefined();
    expect(state.images.gallery).toEqual(imported.images?.gallery);

    expect(formStateToRecipeInput(state)).toMatchObject({
      title: 'Broccoli Cheddar Soup',
      description: 'A bold pot.',
      servings: '6 servings',
      ingredients: [
        {
          items: [
            'About 1 cup broccoli',
            { name: 'cheddar', quantity: 1, unit: 'cup', description: 'shredded' },
          ],
        },
      ],
      images: imported.images,
    });
  });

  it('converts hand-typed fraction quantities to numbers on save', () => {
    const state = recipeInputToFormState({
      title: 'Biscuits',
      ingredients: [
        {
          items: [
            { name: 'butter', quantity: '1/2', unit: 'cup' },
            { name: 'flour', quantity: '1 1/2', unit: 'cups' },
            { name: 'salt', quantity: '½', unit: 'tsp' },
            { name: 'milk', quantity: '1/2-1', unit: 'cup' },
          ],
        },
      ],
    });
    expect(formStateToRecipeInput(state).ingredients).toEqual([
      {
        items: [
          { name: 'butter', quantity: 0.5, unit: 'cup' },
          { name: 'flour', quantity: 1.5, unit: 'cups' },
          { name: 'salt', quantity: 0.5, unit: 'tsp' },
          { name: 'milk', quantity: '1/2-1', unit: 'cup' },
        ],
      },
    ]);
  });

  it('handles malformed array/object fields without throwing', () => {
    const malformed = {
      title: 'Soup',
      categories: [123, null, 'Dinner'],
      notes: 'not an array',
      images: { gallery: 'not an array' },
      ingredients: [{ title: 42, items: [null, 'salt'] }],
      instructions: [{ steps: [123, 'Boil water'] }],
    } as unknown as RecipeInput;

    const state = recipeInputToFormState(malformed);
    expect(state.categories).toEqual(['Dinner']);
    expect(state.notes).toEqual([]);
    expect(state.images.gallery).toEqual([]);
    expect(state.ingredients[0].items[1].name).toBe('salt');
  });

  it('keeps an untitled instruction group', () => {
    const state = recipeInputToFormState(imported);
    expect(formStateToRecipeInput(state).instructions).toEqual([
      { steps: ['Simmer until thick.'] },
    ]);
  });
});

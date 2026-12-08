import { describe, expect, it } from 'vitest';
import { formStateToRecipeInput, recipeInputToFormState } from './recipeFormState';
import type { RecipeInput } from '@/types';

const imported: RecipeInput = {
  title: 'Broccoli Cheddar Soup',
  description: 'A bold pot.',
  servings: '6 servings',
  ingredients: [
    {
      items: ['1 cup broccoli', { name: 'cheddar', quantity: 1, unit: 'cup', description: 'shredded' }],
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
  it('keeps a description, a one-line ingredient, and gallery photos', () => {
    const state = recipeInputToFormState(imported);
    expect(state.description).toBe('A bold pot.');
    expect(state.servings).toBe('6 servings');
    expect(state.ingredients[0].title).toBe('');
    expect(state.ingredients[0].items[0]).toEqual({
      name: 'broccoli',
      quantity: 1,
      unit: 'cup',
      description: '',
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
            { name: 'broccoli', quantity: 1, unit: 'cup' },
            { name: 'cheddar', quantity: 1, unit: 'cup', description: 'shredded' },
          ],
        },
      ],
      images: imported.images,
    });
  });

  it('keeps a line without an amount as one field', () => {
    const state = recipeInputToFormState({
      title: 'Soup',
      ingredients: [{ items: ['salt to taste'] }],
    });
    expect(state.ingredients[0].items[0]).toMatchObject({
      name: 'salt to taste',
      plain: true,
    });
    expect(formStateToRecipeInput(state).ingredients).toEqual([{ items: ['salt to taste'] }]);
  });

  it('keeps an untitled instruction group', () => {
    const state = recipeInputToFormState(imported);
    expect(formStateToRecipeInput(state).instructions).toEqual([
      { steps: ['Simmer until thick.'] },
    ]);
  });
});

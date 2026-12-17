import { describe, expect, it } from 'vitest';
import { EMPTY_RECIPE_TEXT, recipeFromPasteSections } from './parseRecipeText';

describe('recipeFromPasteSections', () => {
  it('reads title, author, and meta from the details box', () => {
    const recipe = recipeFromPasteSections({
      details: `
BLT Dip
J. Kenji López-Alt
Serves 8
Prep time: 10 minutes
https://www.thekitchn.com/blt-dip-recipe-23786451
A creamy dip.
`,
      ingredients: `
1 cup mayonnaise
1/2 cup onion, diced
salt to taste
`,
      steps: `
1. Stir everything together.
2. Chill for an hour.
`,
    });

    expect(recipe.title).toBe('BLT Dip');
    expect(recipe.author).toBe('J. Kenji López-Alt');
    expect(recipe.servings).toBe(8);
    expect(recipe.prep_time).toBe('10 minutes');
    expect(recipe.source).toBe('https://www.thekitchn.com/blt-dip-recipe-23786451');
    expect(recipe.description).toBe('A creamy dip.');
    expect(recipe.ingredients).toEqual([
      {
        items: [
          { name: 'mayonnaise', quantity: 1, unit: 'cup' },
          { name: 'onion', quantity: 0.5, unit: 'cup', description: 'diced' },
          'salt to taste',
        ],
      },
    ]);
    expect(recipe.instructions).toEqual([
      { steps: ['Stir everything together.', 'Chill for an hour.'] },
    ]);
  });

  it('keeps a By line as the author and a For the sauce group', () => {
    const recipe = recipeFromPasteSections({
      details: `Dressing\nBy Giao Châu`,
      ingredients: `
Ingredients
For the sauce
1/2 cup olive oil
For the salad
2 cups greens
`,
      steps: `
Directions
Whisk the oil.
Toss the greens.
`,
    });

    expect(recipe.title).toBe('Dressing');
    expect(recipe.author).toBe('Giao Châu');
    expect(recipe.ingredients).toEqual([
      { title: 'For the sauce', items: [{ name: 'olive oil', quantity: 0.5, unit: 'cup' }] },
      { title: 'For the salad', items: [{ name: 'greens', quantity: 2, unit: 'cups' }] },
    ]);
    expect(recipe.instructions).toEqual([{ steps: ['Whisk the oil.', 'Toss the greens.'] }]);
  });

  it('keeps numbered ingredient lines in the ingredients box', () => {
    const recipe = recipeFromPasteSections({
      details: 'Weeknight Chili',
      ingredients: `
1. 1 cup broth
2. 1/2 tsp salt
`,
      steps: '1. Simmer for 20 minutes.',
    });

    expect(recipe.ingredients).toEqual([
      {
        items: [
          { name: 'broth', quantity: 1, unit: 'cup' },
          { name: 'salt', quantity: 0.5, unit: 'tsp' },
        ],
      },
    ]);
    expect(recipe.instructions).toEqual([{ steps: ['Simmer for 20 minutes.'] }]);
  });

  it('reads a label on one line and its value on the next', () => {
    const recipe = recipeFromPasteSections({
      details: `
BLT Dip
Prep Time
10 mins
Cook Time:
30 mins
Total Time
45 mins
Servings
6 to 8 servings
`,
      ingredients: '1 cup mayonnaise',
      steps: 'Stir.',
    });

    expect(recipe.prep_time).toBe('10 mins');
    expect(recipe.cook_time).toBe('30 mins');
    expect(recipe.total_time).toBe('45 mins');
    expect(recipe.servings).toBe('6 to 8 servings');
    expect(recipe.author).toBeUndefined();
    expect(recipe.description).toBeUndefined();
  });

  it('reads several facts from one line', () => {
    const recipe = recipeFromPasteSections({
      details: 'Soup\nPrep: 10 min Cook: 20 min Servings: 4 Calories: 250',
      ingredients: '1 cup broth',
      steps: 'Simmer.',
    });

    expect(recipe.prep_time).toBe('10 min');
    expect(recipe.cook_time).toBe('20 min');
    expect(recipe.servings).toBe(4);
    expect(recipe.calories_per_serving).toBe(250);
  });

  it('moves notes, equipment, and storage out of the directions', () => {
    const recipe = recipeFromPasteSections({
      details: 'Chicken Soup',
      ingredients: '1 cup broth',
      steps: `
Directions
In a large pot, melt butter and cook the vegetables until soft.

Stir in the stock and pasta.

Special Equipment
Large pot or Dutch oven

Notes
Any cooked chicken will work. Leftover roast chicken is a good option.
If the cheese has a rind, add it with the broth.

Make-Ahead and Storage
Soup can be refrigerated for up to 4 days.
`,
    });

    expect(recipe.instructions).toEqual([
      {
        steps: [
          'In a large pot, melt butter and cook the vegetables until soft.',
          'Stir in the stock and pasta.',
        ],
      },
    ]);
    expect(recipe.notes).toEqual([
      'Special Equipment\nLarge pot or Dutch oven',
      'Any cooked chicken will work. Leftover roast chicken is a good option.\nIf the cheese has a rind, add it with the broth.',
      'Make-Ahead and Storage\nSoup can be refrigerated for up to 4 days.',
    ]);
  });

  it('rejects a paste with no ingredients or steps', () => {
    expect(() => recipeFromPasteSections({ details: 'Just a title' })).toThrow(EMPTY_RECIPE_TEXT);
    expect(() => recipeFromPasteSections({})).toThrow(EMPTY_RECIPE_TEXT);
  });
});

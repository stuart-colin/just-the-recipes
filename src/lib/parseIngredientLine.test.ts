import { describe, expect, it } from 'vitest';
import { parseIngredientLine } from './parseIngredientLine';

describe('parseIngredientLine', () => {
  it('splits an amount, unit, name, and preparation', () => {
    expect(parseIngredientLine('1/2 cup onion, diced')).toEqual({
      quantity: 0.5,
      unit: 'cup',
      name: 'onion',
      description: 'diced',
    });
    expect(parseIngredientLine('1 1/2 cups flour')).toEqual({
      quantity: 1.5,
      unit: 'cups',
      name: 'flour',
    });
    expect(parseIngredientLine('½ tsp salt')).toEqual({
      quantity: 0.5,
      unit: 'tsp',
      name: 'salt',
    });
    expect(parseIngredientLine('200 g flour')).toEqual({
      quantity: 200,
      unit: 'g',
      name: 'flour',
    });
  });

  it('keeps a size note and a range', () => {
    expect(parseIngredientLine('1 (14 ounce) can black beans, drained')).toEqual({
      quantity: 1,
      unit: 'can',
      name: 'black beans',
      description: '14 ounce, drained',
    });
    expect(parseIngredientLine('2-3 cups spinach')).toEqual({
      quantity: '2-3',
      unit: 'cups',
      name: 'spinach',
    });
  });

  it('leaves a line without an amount as text', () => {
    expect(parseIngredientLine('salt to taste')).toBe('salt to taste');
    expect(parseIngredientLine('2 large eggs')).toEqual({
      quantity: 2,
      name: 'large eggs',
    });
  });
});

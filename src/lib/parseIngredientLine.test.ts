import { describe, expect, it } from 'vitest';
import {
  parseIngredientLine,
  parseQuantityRange,
  parseQuantityValue,
} from './parseIngredientLine';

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

  it('keeps a size note, post-unit parenthetical, qualifier, and ranges', () => {
    expect(parseIngredientLine('1 (14 ounce) can black beans, drained')).toEqual({
      quantity: 1,
      unit: 'can',
      name: 'black beans',
      description: '14 ounce, drained',
    });
    expect(parseIngredientLine('1 cup (240ml) milk')).toEqual({
      quantity: 1,
      unit: 'cup',
      name: 'milk',
      description: '240ml',
    });
    expect(parseIngredientLine('About 2 cups flour, sifted')).toEqual({
      quantity: 2,
      unit: 'cups',
      name: 'flour',
      description: 'about, sifted',
    });
    expect(parseIngredientLine('2-3 cups spinach')).toEqual({
      quantity: '2-3',
      unit: 'cups',
      name: 'spinach',
    });
    expect(parseIngredientLine('1/2-1 cup broth')).toEqual({
      quantity: '1/2-1',
      unit: 'cup',
      name: 'broth',
    });
    expect(parseIngredientLine('½ to 1 tsp chili flakes')).toEqual({
      quantity: '½-1',
      unit: 'tsp',
      name: 'chili flakes',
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

describe('parseQuantityValue and parseQuantityRange', () => {
  it('converts fractions and mixed numbers to numbers while keeping ranges', () => {
    expect(parseQuantityValue('1/2')).toBe(0.5);
    expect(parseQuantityValue('1 1/2')).toBe(1.5);
    expect(parseQuantityValue('½')).toBe(0.5);
    expect(parseQuantityValue('2.5')).toBe(2.5);
    expect(parseQuantityValue('1/2-1')).toBe('1/2-1');
    expect(parseQuantityValue('a pinch')).toBe('a pinch');
    expect(parseQuantityValue('   ')).toBeNull();
  });

  it('extracts endpoints from numeric and fraction ranges', () => {
    expect(parseQuantityRange('2-3')).toEqual([2, 3]);
    expect(parseQuantityRange('1/2-1')).toEqual([0.5, 1]);
    expect(parseQuantityRange('½ to 1 1/2')).toEqual([0.5, 1.5]);
    expect(parseQuantityRange('2')).toBeNull();
  });
});

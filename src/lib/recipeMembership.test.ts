import { describe, expect, it } from 'vitest';
import {
  addCookbookMembership,
  MAX_RECIPE_COOKBOOKS,
  moveCookbookMembership,
  normalizeCookbookIds,
  recipeCookbookIds,
  membershipAfterCookbookRemoval,
  removeCookbookMembership,
  replaceCookbookMembership,
} from './recipeMembership';

describe('recipe membership', () => {
  it('drops blanks and duplicates', () => {
    expect(normalizeCookbookIds(['a', 'a', '', 2, 'b'])).toEqual(['a', 'b']);
  });

  it('reads cookbookIds ahead of a single cookbook id', () => {
    expect(recipeCookbookIds({ cookbookIds: ['a', 'b'], cookbookId: 'z' })).toEqual(['a', 'b']);
    expect(recipeCookbookIds({ cookbookId: 'z' })).toEqual(['z']);
  });

  it('adds a cookbook once', () => {
    expect(addCookbookMembership(['a'], 'b')).toEqual(['a', 'b']);
    expect(addCookbookMembership(['a', 'b'], 'b')).toEqual(['a', 'b']);
  });

  it('moves membership without copying the recipe', () => {
    expect(moveCookbookMembership(['a', 'c'], 'a', 'b')).toEqual(['c', 'b']);
    expect(moveCookbookMembership(['a', 'b'], 'a', 'b')).toEqual(['b']);
  });

  it('replaces membership without leaving a recipe in no cookbooks', () => {
    expect(replaceCookbookMembership(['b', 'a', 'b'])).toEqual(['b', 'a']);
    expect(() => replaceCookbookMembership([])).toThrow(/at least one cookbook/);
    expect(() => replaceCookbookMembership(Array.from({ length: MAX_RECIPE_COOKBOOKS + 1 }, (_, i) => `b${i}`))).toThrow(
      /8 cookbooks/
    );
  });

  it('keeps shared recipes and only moves a recipe that lived in the deleted cookbook', () => {
    expect(membershipAfterCookbookRemoval(['a', 'b'], 'a', 'c')).toEqual(['b']);
    expect(membershipAfterCookbookRemoval(['a'], 'a', 'c')).toEqual(['c']);
    expect(membershipAfterCookbookRemoval(['a'], 'a')).toBeNull();
    expect(membershipAfterCookbookRemoval(['a'], 'a', 'a')).toBeNull();
  });

  it('removes one cookbook and deletes only when it was the last', () => {
    expect(removeCookbookMembership(['a', 'b'], 'a')).toEqual(['b']);
    expect(removeCookbookMembership(['a'], 'a')).toBeNull();
  });
});
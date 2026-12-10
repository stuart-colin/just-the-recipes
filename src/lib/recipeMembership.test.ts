import { describe, expect, it } from 'vitest';
import {
  addCookbookMembership,
  moveCookbookMembership,
  normalizeCookbookIds,
  recipeCookbookIds,
  removeCookbookMembership,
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

  it('removes one cookbook and deletes only when it was the last', () => {
    expect(removeCookbookMembership(['a', 'b'], 'a')).toEqual(['b']);
    expect(removeCookbookMembership(['a'], 'a')).toBeNull();
  });
});
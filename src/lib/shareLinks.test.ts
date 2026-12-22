import { describe, expect, it } from 'vitest';
import {
  cookbookSharePath,
  createShareCode,
  isShareCode,
  recipeSharePath,
  shareNameSegment,
  soloRecipeSharePath,
} from './shareLinks';

describe('createShareCode', () => {
  it('creates 7-character codes without look-alike characters', () => {
    for (let i = 0; i < 500; i += 1) {
      const code = createShareCode();
      expect(code).toMatch(/^[a-z2-9]{7}$/);
      expect(code).not.toMatch(/[ilo01]/);
      expect(isShareCode(code)).toBe(true);
    }
  });

  it('does not repeat codes in practice', () => {
    const codes = new Set(Array.from({ length: 1000 }, () => createShareCode()));
    expect(codes.size).toBe(1000);
  });
});

describe('isShareCode', () => {
  it('rejects old-style ids and malformed codes', () => {
    expect(isShareCode('3f9a2c71e04b4d8e9a1f6c2b5d7e8a90')).toBe(false);
    expect(isShareCode('')).toBe(false);
    expect(isShareCode('abc')).toBe(false);
    expect(isShareCode('ABCDEFG')).toBe(false);
    expect(isShareCode('abcdefo')).toBe(false);
  });
});

describe('share paths', () => {
  const cookbook = { title: 'Weeknight Dinners!', shareId: 'x7k2m9q' };

  it('builds cookbook and recipe paths from the current title', () => {
    expect(cookbookSharePath(cookbook)).toBe('/s/weeknight-dinners/x7k2m9q');
    expect(recipeSharePath(cookbook, 'chocolate-chip-cookies')).toBe(
      '/s/weeknight-dinners/x7k2m9q/chocolate-chip-cookies'
    );
    expect(soloRecipeSharePath({ title: 'Weeknight Dinners!', shareId: 'x7k2m9q' })).toBe(
      '/r/weeknight-dinners/x7k2m9q'
    );
  });

  it('falls back to a generic name when the title has no usable characters', () => {
    expect(shareNameSegment('!!!')).toBe('cookbook');
    expect(shareNameSegment('!!!', 'recipe')).toBe('recipe');
  });
});

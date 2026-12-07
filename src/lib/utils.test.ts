import { describe, expect, it } from 'vitest';
import { formatQuantity, isAllowedHttpUrl, parseServings, slugify } from './utils';

describe('slugify', () => {
  it('slugifies titles', () => {
    expect(slugify("Mom's Pasta")).toBe('moms-pasta');
    expect(slugify('Café')).toBe('cafe');
  });
});

describe('formatQuantity', () => {
  it('formats fractions and blanks', () => {
    expect(formatQuantity(null)).toBe('');
    expect(formatQuantity(0.5)).toBe('½');
    expect(formatQuantity(1.5)).toBe('1½');
    expect(formatQuantity('to taste')).toBe('to taste');
  });
});

describe('parseServings', () => {
  it('coerces string servings', () => {
    expect(parseServings('4')).toBe(4);
    expect(parseServings('4-6')).toBe(4);
    expect(parseServings(null)).toBe(1);
  });
});

describe('isAllowedHttpUrl', () => {
  it('allows only http(s)', () => {
    expect(isAllowedHttpUrl('https://example.com')).toBe(true);
    expect(isAllowedHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedHttpUrl('data:text/html,hi')).toBe(false);
  });
});

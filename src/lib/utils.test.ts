import { describe, expect, it } from 'vitest';
import {
  formatQuantity,
  formatRelativeCooked,
  formatScaledQuantity,
  isAllowedHttpUrl,
  parseServings,
  slugify,
  toDateInputValue,
} from './utils';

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

describe('formatScaledQuantity', () => {
  it('scales numbers, fraction strings, and ranges', () => {
    expect(formatScaledQuantity(0.5, 2)).toBe('1');
    expect(formatScaledQuantity('1/2', 2)).toBe('1');
    expect(formatScaledQuantity('2-3', 1)).toBe('2-3');
    expect(formatScaledQuantity('2-3', 2)).toBe('4–6');
    expect(formatScaledQuantity('1/2-1', 2)).toBe('1–2');
    expect(formatScaledQuantity('a pinch', 2)).toBe('a pinch');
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

describe('formatRelativeCooked', () => {
  const now = new Date('2026-06-15T12:00:00');

  it('labels never / today / days / months', () => {
    expect(formatRelativeCooked(undefined, now)).toBe('Never cooked');
    expect(formatRelativeCooked(new Date('2026-06-15T08:00:00'), now)).toBe('today');
    expect(formatRelativeCooked(new Date('2026-06-12T12:00:00'), now)).toBe('3d ago');
    expect(formatRelativeCooked(new Date('2026-04-15T12:00:00'), now)).toBe('2mo ago');
  });
});

describe('toDateInputValue', () => {
  it('formats local yyyy-mm-dd', () => {
    expect(toDateInputValue(new Date(2026, 5, 7))).toBe('2026-06-07');
  });
});

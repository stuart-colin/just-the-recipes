import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** ASCII slugify with basic accent folding for common collisions. */
export function slugify(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

export function createShareId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function isAllowedHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeHttpUrl(value: string | undefined | null): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return isAllowedHttpUrl(trimmed) ? trimmed : undefined;
}

export function parseServings(value: number | string | null | undefined): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.max(1, Math.floor(value));
  }
  if (typeof value === 'string') {
    const match = value.match(/\d+(\.\d+)?/);
    if (match) {
      const n = parseFloat(match[0]);
      if (Number.isFinite(n) && n > 0) return Math.max(1, Math.floor(n));
    }
  }
  return 1;
}

export function formatQuantity(quantity: number | string | null | undefined): string {
  if (quantity === null || quantity === undefined || quantity === '') {
    return '';
  }
  if (typeof quantity !== 'number' || Number.isNaN(quantity)) {
    return String(quantity);
  }

  const epsilon = 0.001;
  if (Math.abs(quantity - Math.round(quantity)) < epsilon) {
    return Math.round(quantity).toString();
  }

  const integerPart = Math.floor(quantity);
  const decimalPart = quantity - integerPart;

  const fractions = [
    { value: 1 / 8, str: '⅛' },
    { value: 1 / 4, str: '¼' },
    { value: 1 / 3, str: '⅓' },
    { value: 3 / 8, str: '⅜' },
    { value: 1 / 2, str: '½' },
    { value: 5 / 8, str: '⅝' },
    { value: 2 / 3, str: '⅔' },
    { value: 3 / 4, str: '¾' },
    { value: 7 / 8, str: '⅞' },
  ];

  if (decimalPart < 0.0625) {
    return integerPart.toString();
  }
  if (decimalPart > 0.9375) {
    return (integerPart + 1).toString();
  }

  let bestMatch = { diff: Infinity, str: '' };
  for (const frac of fractions) {
    const diff = Math.abs(decimalPart - frac.value);
    if (diff < bestMatch.diff) {
      bestMatch = { diff, str: frac.str };
    }
  }

  if (integerPart === 0) return bestMatch.str;
  return `${integerPart}${bestMatch.str}`;
}

export function recipeDisplayTitle(recipe: { title?: string; name?: string }): string {
  return recipe.title || recipe.name || 'Untitled Recipe';
}

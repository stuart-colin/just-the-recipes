import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { parseQuantityRange, parseSingleQuantity } from './parseIngredientLine';

/** Shared classes so native <select> matches <Input>. */
export const selectControlClassName =
  'border-input flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50';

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

/**
 * Format a quantity after applying a serving-size scaling factor. Scales plain
 * numbers, fraction strings (e.g. "1/2"), and ranges (e.g. "2-3", "1/2-1").
 */
export function formatScaledQuantity(
  quantity: number | string | null | undefined,
  factor: number
): string {
  if (quantity === null || quantity === undefined || quantity === '') return '';
  if (typeof quantity === 'number') {
    return formatQuantity(quantity * factor);
  }
  const range = parseQuantityRange(quantity);
  if (range) {
    if (Math.abs(factor - 1) < 0.001) return quantity;
    return `${formatQuantity(range[0] * factor)}–${formatQuantity(range[1] * factor)}`;
  }
  const single = parseSingleQuantity(quantity);
  if (single !== null) {
    return formatQuantity(single * factor);
  }
  return String(quantity);
}

export function recipeDisplayTitle(recipe: { title?: string; name?: string }): string {
  return recipe.title || recipe.name || 'Untitled Recipe';
}

/** Normalize Firestore Timestamp | Date | millis-like to Date. */
export function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const maybe = (value as { toDate: () => Date }).toDate();
    return maybe instanceof Date && !Number.isNaN(maybe.getTime()) ? maybe : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Relative label for cook cards ("today", "3d ago", "Never cooked"). */
export function formatRelativeCooked(value: unknown, now = new Date()): string {
  const date = toDate(value);
  if (!date) return 'Never cooked';

  const ms = now.getTime() - date.getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  const days = Math.floor(ms / dayMs);

  if (days < 0) return date.toLocaleDateString();
  if (days === 0) return 'today';
  if (days === 1) return '1d ago';
  if (days < 30) return `${days}d ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? '1mo ago' : `${months}mo ago`;

  const years = Math.floor(days / 365);
  return years === 1 ? '1y ago' : `${years}y ago`;
}

export function toDateInputValue(value: unknown = new Date()): string {
  const date = toDate(value) ?? new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateInputValue(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

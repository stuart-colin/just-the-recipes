import type { IngredientItem } from '@/types';

const UNICODE_FRACTIONS: Record<string, number> = {
  '¼': 1 / 4,
  '½': 1 / 2,
  '¾': 3 / 4,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
};

const UNICODE = Object.keys(UNICODE_FRACTIONS).join('');

/** Longer names first so "tablespoons" wins over "tablespoon". */
const UNITS =
  'fluid ounces|fluid ounce|fl\\.?\\s*oz|tablespoons|tablespoon|teaspoons|teaspoon|tbsps|tbsp|tsp|cups|cup|pounds|pound|ounces|ounce|grams|gram|kilograms|kilogram|milliliters|milliliter|millilitres|millilitre|liters|liter|litres|litre|cloves|clove|pinches|pinch|dashes|dash|cans|can|packages|package|bunches|bunch|slices|slice|pieces|piece|heads|head|stalks|stalk|sprigs|sprig|sticks|stick|pints|pint|quarts|quart|gallons|gallon|lbs|lb|oz|kg|ml|pt|qt|g|l|c';

const UNIT_PATTERN = new RegExp(`^(${UNITS})\\b\\.?\\s*`, 'i');

function tidy(value: number): number {
  return Math.round(value * 1000) / 1000;
}

interface ParsedAmount {
  value: number;
  raw: string;
  rest: string;
}

function readSingleAmount(input: string): ParsedAmount | null {
  const mixed = input.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)\b\s*/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    if (!denominator) return null;
    return {
      value: tidy(Number(mixed[1]) + Number(mixed[2]) / denominator),
      raw: `${mixed[1]} ${mixed[2]}/${mixed[3]}`,
      rest: input.slice(mixed[0].length),
    };
  }

  const mixedUnicode = input.match(new RegExp(`^(\\d+)\\s*([${UNICODE}])\\s*`));
  if (mixedUnicode) {
    return {
      value: tidy(Number(mixedUnicode[1]) + UNICODE_FRACTIONS[mixedUnicode[2]]),
      raw: `${mixedUnicode[1]}${mixedUnicode[2]}`,
      rest: input.slice(mixedUnicode[0].length),
    };
  }

  const fraction = input.match(/^(\d+)\s*\/\s*(\d+)\b\s*/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (!denominator) return null;
    return {
      value: tidy(Number(fraction[1]) / denominator),
      raw: `${fraction[1]}/${fraction[2]}`,
      rest: input.slice(fraction[0].length),
    };
  }

  const unicode = input.match(new RegExp(`^([${UNICODE}])\\s*`));
  if (unicode) {
    return {
      value: UNICODE_FRACTIONS[unicode[1]],
      raw: unicode[1],
      rest: input.slice(unicode[0].length),
    };
  }

  const amount = input.match(/^(\d+(?:\.\d+)?)\b\s*/);
  if (amount) {
    return {
      value: Number(amount[1]),
      raw: amount[1],
      rest: input.slice(amount[0].length),
    };
  }

  return null;
}

function readQuantity(input: string): { quantity: number | string; rest: string } | null {
  const first = readSingleAmount(input);
  if (!first) return null;

  const sep = first.rest.match(/^(?:-|–|to\b)\s*/i);
  if (sep) {
    const second = readSingleAmount(first.rest.slice(sep[0].length));
    if (second) {
      return { quantity: `${first.raw}-${second.raw}`, rest: second.rest };
    }
  }

  return { quantity: first.value, rest: first.rest };
}

/**
 * Convert a quantity entered in a form (e.g. "1/2", "1 1/2", "½", "2") to a
 * number so serving scaling works, while keeping ranges and free text intact.
 */
export function parseQuantityValue(value: number | string | null | undefined): number | string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/\u2044/g, '/');
  const parsed = readQuantity(normalized);
  if (parsed && parsed.rest === '') return parsed.quantity;
  return trimmed;
}

/**
 * Parse a quantity range string like "1-2", "1/2-1", or "½ to 1" into its two
 * numeric endpoints for scaling. Returns null if the string is not a pure range.
 */
export function parseQuantityRange(value: string): [number, number] | null {
  const normalized = value.trim().replace(/\u2044/g, '/');
  const first = readSingleAmount(normalized);
  if (!first) return null;
  const sep = first.rest.match(/^(?:-|–|to\b)\s*/i);
  if (!sep) return null;
  const second = readSingleAmount(first.rest.slice(sep[0].length));
  if (!second || second.rest !== '') return null;
  return [first.value, second.value];
}

/**
 * Parse a single quantity string like "1/2" or "1 1/2" into a number.
 * Returns null for ranges or non-numeric strings.
 */
export function parseSingleQuantity(value: string): number | null {
  const normalized = value.trim().replace(/\u2044/g, '/');
  const parsed = readSingleAmount(normalized);
  if (!parsed || parsed.rest !== '') return null;
  return parsed.value;
}

/**
 * Split a recipe line into quantity, unit, name, and description when it
 * starts with an amount. Anything else stays one string.
 */
export function parseIngredientLine(line: string): IngredientItem | string {
  const original = line.trim();
  if (!original) return original;

  let normalized = original.replace(/\u2044/g, '/');
  const notes: string[] = [];

  const qualifier = normalized.match(/^(about|approximately|approx\.?|roughly)\s+/i);
  if (qualifier) {
    notes.push(qualifier[1].toLowerCase());
    normalized = normalized.slice(qualifier[0].length);
  }

  const leading = readQuantity(normalized);
  if (!leading) return original;

  let rest = leading.rest;
  const leadingParen = rest.match(/^\(([^)]+)\)\s*/);
  if (leadingParen) {
    const inside = leadingParen[1].trim();
    if (inside) notes.push(inside);
    rest = rest.slice(leadingParen[0].length);
  }

  const unitMatch = rest.match(UNIT_PATTERN);
  let unit = '';
  if (unitMatch) {
    unit = unitMatch[1].replace(/\s+/g, ' ');
    rest = rest.slice(unitMatch[0].length);
  }

  const postUnitParen = rest.match(/^\(([^)]+)\)\s*/);
  if (postUnitParen) {
    const inside = postUnitParen[1].trim();
    if (inside) notes.push(inside);
    rest = rest.slice(postUnitParen[0].length);
  }

  rest = rest.trim();
  if (!rest) return original;

  const comma = rest.indexOf(',');
  let name = rest;
  if (comma > 0) {
    name = rest.slice(0, comma).trim();
    const prep = rest.slice(comma + 1).trim();
    if (prep) notes.push(prep);
  }

  const description = notes.join(', ');
  if (!name || name.length > 200 || unit.length > 50 || description.length > 500) return original;

  const item: IngredientItem = { name, quantity: leading.quantity };
  if (unit) item.unit = unit;
  if (description) item.description = description;
  return item;
}

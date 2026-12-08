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

function readQuantity(input: string): { quantity: number | string; rest: string } | null {
  const mixed = input.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)\b\s*/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    if (!denominator) return null;
    return {
      quantity: tidy(Number(mixed[1]) + Number(mixed[2]) / denominator),
      rest: input.slice(mixed[0].length),
    };
  }

  const mixedUnicode = input.match(new RegExp(`^(\\d+)\\s*([${UNICODE}])\\s*`));
  if (mixedUnicode) {
    return {
      quantity: tidy(Number(mixedUnicode[1]) + UNICODE_FRACTIONS[mixedUnicode[2]]),
      rest: input.slice(mixedUnicode[0].length),
    };
  }

  const fraction = input.match(/^(\d+)\s*\/\s*(\d+)\b\s*/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (!denominator) return null;
    return {
      quantity: tidy(Number(fraction[1]) / denominator),
      rest: input.slice(fraction[0].length),
    };
  }

  const unicode = input.match(new RegExp(`^([${UNICODE}])\\s*`));
  if (unicode) {
    return {
      quantity: UNICODE_FRACTIONS[unicode[1]],
      rest: input.slice(unicode[0].length),
    };
  }

  const range = input.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\b\s*/i);
  if (range) {
    return { quantity: `${range[1]}-${range[2]}`, rest: input.slice(range[0].length) };
  }

  const amount = input.match(/^(\d+(?:\.\d+)?)\b\s*/);
  if (amount) {
    return { quantity: Number(amount[1]), rest: input.slice(amount[0].length) };
  }

  return null;
}

/**
 * Split a recipe line into quantity, unit, name, and description when it
 * starts with an amount. Anything else stays one string.
 */
export function parseIngredientLine(line: string): IngredientItem | string {
  const original = line.trim();
  if (!original) return original;

  const normalized = original.replace(/\u2044/g, '/').replace(/^(about|approximately|approx\.?|roughly)\s+/i, '');
  const leading = readQuantity(normalized);
  if (!leading) return original;

  let rest = leading.rest;
  let description = '';
  const paren = rest.match(/^\(([^)]+)\)\s*/);
  if (paren) {
    description = paren[1].trim();
    rest = rest.slice(paren[0].length);
  }

  const unitMatch = rest.match(UNIT_PATTERN);
  let unit = '';
  if (unitMatch) {
    unit = unitMatch[1].replace(/\s+/g, ' ');
    rest = rest.slice(unitMatch[0].length);
  }

  rest = rest.trim();
  if (!rest) return original;

  const comma = rest.indexOf(',');
  let name = rest;
  if (comma > 0) {
    name = rest.slice(0, comma).trim();
    const prep = rest.slice(comma + 1).trim();
    description = [description, prep].filter(Boolean).join(', ');
  }

  if (!name || name.length > 200 || unit.length > 50 || description.length > 500) return original;

  const item: IngredientItem = { name, quantity: leading.quantity };
  if (unit) item.unit = unit;
  if (description) item.description = description;
  return item;
}

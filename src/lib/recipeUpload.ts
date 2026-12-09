import type { IngredientItem, IngredientSection, InstructionSection, RecipeInput } from '@/types';

export interface RecipeUploadResult {
  recipe: RecipeInput;
  /** Field paths dropped because their value had the wrong shape. */
  skipped: string[];
}

const TEXT_FIELDS = [
  'author',
  'description',
  'source',
  'prep_time',
  'cook_time',
  'inactive_time',
  'total_time',
  'serving_size',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAmount(value: unknown): value is number | string {
  return (typeof value === 'number' && Number.isFinite(value)) || typeof value === 'string';
}

function stringList(value: unknown, path: string, skipped: string[]): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) {
    skipped.push(path);
    return undefined;
  }
  const strings = value.filter((item): item is string => typeof item === 'string');
  if (strings.length < value.length) skipped.push(path);
  return strings;
}

function ingredientItem(value: unknown): IngredientItem | string | null {
  if (typeof value === 'string') return value;
  if (!isRecord(value) || typeof value.name !== 'string') return null;
  const item: IngredientItem = { name: value.name };
  if (isAmount(value.quantity)) item.quantity = value.quantity;
  if (typeof value.unit === 'string') item.unit = value.unit;
  if (typeof value.description === 'string') item.description = value.description;
  return item;
}

/** Accepts [{ title, items }] sections or a flat list of lines. */
function ingredientSections(value: unknown, skipped: string[]): IngredientSection[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) {
    skipped.push('ingredients');
    return undefined;
  }
  const isSectioned = value.some((entry) => isRecord(entry) && Array.isArray(entry.items));
  const rawSections = isSectioned ? value : [{ items: value }];
  const sections: IngredientSection[] = [];
  for (const raw of rawSections) {
    if (!isRecord(raw) || !Array.isArray(raw.items)) {
      skipped.push('ingredients');
      continue;
    }
    const items = raw.items.map(ingredientItem).filter((item): item is IngredientItem | string => item !== null);
    if (items.length < raw.items.length) skipped.push('ingredients');
    sections.push(typeof raw.title === 'string' ? { title: raw.title, items } : { items });
  }
  return sections;
}

/** Accepts [{ title, steps }] sections or a flat list of steps. */
function instructionSections(value: unknown, skipped: string[]): InstructionSection[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) {
    skipped.push('instructions');
    return undefined;
  }
  const isSectioned = value.some((entry) => isRecord(entry) && Array.isArray(entry.steps));
  const rawSections = isSectioned ? value : [{ steps: value }];
  const sections: InstructionSection[] = [];
  for (const raw of rawSections) {
    if (!isRecord(raw)) {
      skipped.push('instructions');
      continue;
    }
    const steps = stringList(raw.steps, 'instructions', skipped) ?? [];
    sections.push(typeof raw.title === 'string' ? { title: raw.title, steps } : { steps });
  }
  return sections;
}

/**
 * Turns parsed upload JSON into a RecipeInput the form can safely render, keeping
 * every well-formed field. Returns null when there is no usable title.
 */
export function recipeFromUpload(data: unknown): RecipeUploadResult | null {
  if (!isRecord(data)) return null;
  const title = [data.title, data.name].find(
    (value): value is string => typeof value === 'string' && value.trim() !== ''
  );
  if (!title) return null;

  const skipped: string[] = [];
  const recipe: RecipeInput = { title };

  for (const field of TEXT_FIELDS) {
    const value = data[field];
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') recipe[field] = value;
    else skipped.push(field);
  }

  for (const field of ['servings', 'calories_per_serving'] as const) {
    const value = data[field];
    if (value === undefined || value === null) continue;
    if (isAmount(value)) recipe[field] = value;
    else skipped.push(field);
  }

  const categories = stringList(data.categories, 'categories', skipped);
  if (categories?.length) recipe.categories = categories;
  const notes = stringList(data.notes, 'notes', skipped);
  if (notes?.length) recipe.notes = notes;

  if (isRecord(data.images)) {
    const images: NonNullable<RecipeInput['images']> = {};
    if (typeof data.images.main === 'string') images.main = data.images.main;
    else if (data.images.main != null) skipped.push('images.main');
    const gallery = stringList(data.images.gallery, 'images.gallery', skipped);
    if (gallery?.length) images.gallery = gallery;
    if (images.main || images.gallery) recipe.images = images;
  } else if (data.images != null) {
    skipped.push('images');
  }

  const ingredients = ingredientSections(data.ingredients, skipped);
  if (ingredients?.length) recipe.ingredients = ingredients;
  const instructions = instructionSections(data.instructions, skipped);
  if (instructions?.length) recipe.instructions = instructions;

  return { recipe, skipped: [...new Set(skipped)] };
}

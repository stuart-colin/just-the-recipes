import type { IngredientItem, IngredientSection, InstructionSection, RecipeInput } from '@/types';
import { parseIngredientLine } from './parseIngredientLine';
import {
  createInitialRecipeState,
  type IngredientItemForm,
  type RecipeFormState,
} from './recipeFormReducer';

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function optionalNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim())) {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : null;
  }
  return null;
}

function formItemFromParsed(item: IngredientItem): IngredientItemForm {
  const quantity =
    typeof item.quantity === 'number' || typeof item.quantity === 'string' ? item.quantity : null;
  return {
    name: text(item.name),
    quantity: quantity === '' ? null : quantity,
    unit: text(item.unit),
    description: text(item.description),
  };
}

function toFormIngredient(item: IngredientItem | string): IngredientItemForm {
  if (typeof item === 'string') {
    const parsed = parseIngredientLine(item);
    if (typeof parsed === 'string') {
      return { name: parsed, quantity: null, unit: '', description: '', plain: true };
    }
    return formItemFromParsed(parsed);
  }
  return formItemFromParsed(item);
}

/** Turn a stored or imported recipe into form state. Untitled groups stay editable. */
export function recipeInputToFormState(input: RecipeInput): RecipeFormState {
  const blank = createInitialRecipeState();
  const ingredients =
    input.ingredients && input.ingredients.length
      ? input.ingredients.map((group, index) => ({
          id: `ingredient-${index}`,
          title: text(group.title),
          items: (group.items || []).map(toFormIngredient),
        }))
      : blank.ingredients;
  const instructions =
    input.instructions && input.instructions.length
      ? input.instructions.map((group, index) => ({
          id: `instruction-${index}`,
          title: text(group.title),
          steps: (group.steps || []).map((step) => text(step)),
        }))
      : blank.instructions;

  const gallery = (input.images?.gallery || []).filter(
    (url): url is string => typeof url === 'string' && url.trim() !== ''
  );

  return {
    title: text(input.title || input.name),
    author: text(input.author),
    description: text(input.description),
    source: text(input.source),
    servings:
      typeof input.servings === 'number' || typeof input.servings === 'string'
        ? input.servings
        : null,
    serving_size: text(input.serving_size),
    calories_per_serving: optionalNumber(input.calories_per_serving),
    prep_time: text(input.prep_time),
    cook_time: text(input.cook_time),
    inactive_time: text(input.inactive_time),
    total_time: text(input.total_time),
    categories: (input.categories || []).filter((item) => item.trim()),
    images: {
      main: text(input.images?.main),
      gallery,
    },
    ingredients: ingredients.map((group) => ({
      ...group,
      items: group.items.length
        ? group.items
        : [{ name: '', quantity: null, unit: '', description: '', plain: true }],
    })),
    instructions: instructions.map((group) => ({
      ...group,
      steps: group.steps.length ? group.steps : [''],
    })),
    notes: (input.notes || []).filter((note) => note.trim()),
  };
}

function toStoredIngredient(item: IngredientItemForm): IngredientItem | string | null {
  if (item.plain) {
    const line = item.name.trim();
    return line || null;
  }
  const name = item.name.trim();
  const unit = item.unit.trim();
  const description = item.description.trim();
  const quantity = item.quantity;
  const hasQuantity = quantity != null && String(quantity).trim() !== '';
  if (!name && !unit && !description && !hasQuantity) return null;
  const stored: IngredientItem = { name };
  if (hasQuantity) stored.quantity = quantity;
  if (unit) stored.unit = unit;
  if (description) stored.description = description;
  return stored;
}

function toIngredientSections(state: RecipeFormState): IngredientSection[] | undefined {
  const sections = state.ingredients
    .map((group) => {
      const items = group.items
        .map(toStoredIngredient)
        .filter((item): item is IngredientItem | string => item != null);
      if (!items.length) return null;
      const title = group.title.trim();
      return title ? { title, items } : { items };
    })
    .filter((group): group is IngredientSection => group != null);
  return sections.length ? sections : undefined;
}

function toInstructionSections(state: RecipeFormState): InstructionSection[] | undefined {
  const sections = state.instructions
    .map((group) => {
      const steps = group.steps.map((step) => step.trim()).filter(Boolean);
      if (!steps.length) return null;
      const title = group.title.trim();
      return title ? { title, steps } : { steps };
    })
    .filter((group): group is InstructionSection => group != null);
  return sections.length ? sections : undefined;
}

/** Form state back to the recipe payload the app already saves. */
export function formStateToRecipeInput(state: RecipeFormState): RecipeInput {
  const input: RecipeInput = { title: state.title.trim() };
  const author = state.author.trim();
  const description = state.description.trim();
  const source = state.source.trim();
  const servingSize = state.serving_size.trim();
  const prep = state.prep_time.trim();
  const cook = state.cook_time.trim();
  const inactive = state.inactive_time.trim();
  const total = state.total_time.trim();
  const main = state.images.main.trim();
  const gallery = state.images.gallery.map((url) => url.trim()).filter(Boolean);
  const categories = state.categories.map((item) => item.trim()).filter(Boolean);
  const notes = state.notes.map((note) => note.trim()).filter(Boolean);

  if (author) input.author = author;
  if (description) input.description = description;
  if (source) input.source = source;
  if (state.servings != null && String(state.servings).trim() !== '') input.servings = state.servings;
  if (servingSize) input.serving_size = servingSize;
  if (state.calories_per_serving != null) input.calories_per_serving = state.calories_per_serving;
  if (prep) input.prep_time = prep;
  if (cook) input.cook_time = cook;
  if (inactive) input.inactive_time = inactive;
  if (total) input.total_time = total;
  if (categories.length) input.categories = categories;
  if (notes.length) input.notes = notes;
  if (main || gallery.length) {
    input.images = {};
    if (main) input.images.main = main;
    if (gallery.length) input.images.gallery = gallery;
  }

  const ingredients = toIngredientSections(state);
  const instructions = toInstructionSections(state);
  if (ingredients) input.ingredients = ingredients;
  if (instructions) input.instructions = instructions;
  return input;
}

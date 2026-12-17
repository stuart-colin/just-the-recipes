import type { IngredientItem, IngredientSection, InstructionSection, RecipeInput } from '@/types';
import { parseIngredientLine } from './parseIngredientLine';
import { isAllowedHttpUrl } from './utils';
import { validateRecipeInput } from './validation';

export const EMPTY_RECIPE_TEXT = "Couldn't find ingredients or steps in that text.";

const LIMITS = {
  title: 200,
  author: 200,
  description: 5000,
  time: 100,
  servings: 50,
  ingredient: 500,
  ingredients: 200,
  step: 5000,
  steps: 200,
  sections: 50,
  source: 2048,
  note: 2000,
  notes: 100,
} as const;

export interface RecipePasteSections {
  details?: string;
  ingredients?: string;
  steps?: string;
}

interface IngredientGroup {
  title?: string;
  items: Array<IngredientItem | string>;
}

interface InstructionGroup {
  title?: string;
  steps: string[];
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max).trim();
}

function linesOf(raw: string | undefined): string[] {
  return (raw ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^[-–—_=*]{3,}$/.test(line));
}

function isIngredientHeading(line: string): boolean {
  return /^ingredients?\s*:?\s*$/i.test(line);
}

function isStepHeading(line: string): boolean {
  return /^(instructions?|directions?|method|steps?|preparation)\s*:?\s*$/i.test(line);
}

function noteHeading(line: string): { title: string; labeled: boolean } | null {
  const title = line.replace(/:\s*$/, '').trim();
  if (/^notes?$/i.test(title) || /^recipe notes?$/i.test(title)) return { title: 'Notes', labeled: false };
  if (/^cook'?s notes?$/i.test(title)) return { title: "Cook's Note", labeled: true };
  if (/^special equipment$/i.test(title) || /^equipment$/i.test(title)) {
    return { title: 'Special Equipment', labeled: true };
  }
  if (/^make[- ]ahead(?: and storage)?$/i.test(title)) return { title: 'Make-Ahead and Storage', labeled: true };
  if (/^storage$/i.test(title)) return { title: 'Storage', labeled: true };
  if (/^variations?$/i.test(title)) return { title: 'Variations', labeled: true };
  if (/^tips?$/i.test(title)) return { title: 'Tips', labeled: true };
  return null;
}

function stripMarker(line: string): string {
  const bullet = line.replace(/^[-*•]\s+/, '');
  const numbered = bullet.match(/^(?:step\s+)?\d+[.)]\s+([\s\S]+)$/i);
  return (numbered?.[1] ?? bullet).trim();
}

function isParsedIngredient(line: string): boolean {
  return typeof parseIngredientLine(line) === 'object';
}

function groupTitle(line: string): string | undefined {
  const titled = line.match(/^(for the\b.+?)\s*:?\s*$/i);
  if (titled) {
    const title = clip(titled[1], LIMITS.title);
    return title.length >= 2 ? title : undefined;
  }
  if (!line.endsWith(':')) return undefined;
  const title = clip(line.slice(0, -1), LIMITS.title);
  if (title.length < 2 || title.length > 40) return undefined;
  if (/^\d/.test(title) || isParsedIngredient(title)) return undefined;
  return title;
}

function timeValue(value: string): string | undefined {
  const trimmed = clip(value, LIMITS.time);
  if (!trimmed || !/\d|minute|min\b|hour|hr\b|second|sec\b/i.test(trimmed)) return undefined;
  return trimmed;
}

type TimeField = 'prep_time' | 'cook_time' | 'total_time' | 'inactive_time';
type DetailField = TimeField | 'servings' | 'serving_size' | 'calories_per_serving';

const DETAIL_LABEL =
  /^(preparation time|prep time|preparation|hands-on time|hands on time|active time|cooking time|cook time|total time|inactive time|resting time|ready in|serving size|servings|serves|serving|yields|yield|makes|calories|calorie|cook|prep|total|inactive|rest)\s*:?\s*([\s\S]*)$/i;

const NEXT_DETAIL_LABEL =
  /\s+(?=(?:preparation time|prep time|preparation|hands-on time|hands on time|active time|cooking time|cook time|total time|inactive time|resting time|ready in|serving size|calories|calorie|cook|prep|total|inactive|rest)\b|(?:servings?|serves|yields?|makes)\s*:)/i;

function fieldForLabel(label: string): DetailField | null {
  const word = label.toLowerCase();
  if (word === 'serving size') return 'serving_size';
  if (word === 'calorie' || word === 'calories') return 'calories_per_serving';
  if (word === 'serves' || word === 'serving' || word === 'servings' || word === 'yield' || word === 'yields' || word === 'makes') {
    return 'servings';
  }
  if (word === 'total' || word === 'total time' || word === 'ready in') return 'total_time';
  if (word === 'cook' || word === 'cook time' || word === 'cooking time') return 'cook_time';
  if (word === 'inactive' || word === 'inactive time' || word === 'rest' || word === 'resting time') {
    return 'inactive_time';
  }
  if (
    word === 'prep' ||
    word === 'prep time' ||
    word === 'preparation' ||
    word === 'preparation time' ||
    word === 'active time' ||
    word === 'hands-on time' ||
    word === 'hands on time'
  ) {
    return 'prep_time';
  }
  return null;
}

function acceptDetailValue(field: DetailField, label: string, value: string): string | number | undefined {
  if (!value) return undefined;
  if (field === 'servings') {
    if (!/\d/.test(value)) return undefined;
    const trimmed = clip(value, LIMITS.servings);
    if (!trimmed) return undefined;
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) return Number(trimmed);
    return trimmed;
  }
  if (field === 'calories_per_serving') {
    const match = value.match(/(\d+(?:\.\d+)?)/);
    if (!match) return undefined;
    const amount = Number(match[1]);
    return Number.isFinite(amount) ? amount : undefined;
  }
  if (field === 'serving_size') {
    const trimmed = clip(value, 100);
    return trimmed || undefined;
  }
  const bare = /^(prep|cook|total|inactive|rest)$/i.test(label);
  if (bare && !/^\d|^(about|approximately|approx\.?|roughly)\b/i.test(value)) return undefined;
  return timeValue(value);
}

function readDetail(line: string): { field: DetailField; label: string; value: string; more: string } | null {
  const match = line.match(DETAIL_LABEL);
  if (!match) return null;
  const field = fieldForLabel(match[1]);
  if (!field) return null;
  const next = NEXT_DETAIL_LABEL.exec(match[2]);
  const value = (next ? match[2].slice(0, next.index) : match[2]).trim();
  const more = next ? match[2].slice(next.index).trim() : '';
  if (value && acceptDetailValue(field, match[1], value) === undefined) return null;
  return { field, label: match[1], value, more };
}

function readSource(line: string): string | undefined {
  const labeled = line.match(/^(?:source|from|url|adapted from)\s*:\s*(.+)$/i);
  const candidate = clip(labeled ? labeled[1] : line, LIMITS.source);
  if (candidate && isAllowedHttpUrl(candidate)) return candidate;
  return undefined;
}

function readAuthor(line: string): string | undefined {
  const match = line.match(/^(?:by|author)\s*:?\s+(.+)$/i);
  if (!match) return undefined;
  const name = clip(match[1], LIMITS.author);
  return name || undefined;
}

function ingredientItem(line: string): IngredientItem | string | undefined {
  const parsed = parseIngredientLine(line);
  if (typeof parsed === 'string') {
    const text = clip(parsed, LIMITS.ingredient);
    return text || undefined;
  }
  return parsed;
}

function looksLikeAuthor(line: string): boolean {
  return line.length <= 80 && !/[.!?]$/.test(line);
}

function assignDetail(
  meta: Partial<RecipeInput>,
  field: DetailField,
  label: string,
  rawValue: string
): boolean {
  const value = acceptDetailValue(field, label, rawValue);
  if (value === undefined) return false;
  const activePrep = field === 'prep_time' && /active|hands/i.test(label);
  if (activePrep && meta.prep_time) return true;
  if (!activePrep && meta[field] != null && meta[field] !== '') return true;
  if (field === 'servings') meta.servings = value as number | string;
  else if (field === 'calories_per_serving') meta.calories_per_serving = value as number;
  else if (field === 'serving_size') meta.serving_size = String(value);
  else meta[field] = String(value);
  return true;
}

function parseDetails(raw: string | undefined): Partial<RecipeInput> {
  const meta: Partial<RecipeInput> = {};
  const rest: string[] = [];
  let pending: { field: DetailField; label: string } | null = null;

  const consume = (line: string): boolean => {
    const detail = readDetail(stripMarker(line));
    if (!detail) return false;
    if (!detail.value) {
      pending = { field: detail.field, label: detail.label };
      return true;
    }
    if (!assignDetail(meta, detail.field, detail.label, detail.value)) return false;
    pending = null;
    if (detail.more) consume(detail.more);
    return true;
  };

  for (const line of linesOf(raw)) {
    if (pending) {
      // Keep a typed copy. `pending` is assigned in `consume`, so TypeScript
      // otherwise treats this narrowed value as `never` after a function call.
      const waiting: { field: DetailField; label: string } = pending;
      pending = null;
      if (!readDetail(stripMarker(line)) && assignDetail(meta, waiting.field, waiting.label, line)) {
        continue;
      }
    }
    const labeledAuthor = readAuthor(line);
    if (labeledAuthor && !meta.author) {
      meta.author = labeledAuthor;
      continue;
    }
    if (consume(line)) continue;
    const source = readSource(line);
    if (source && !meta.source) {
      meta.source = source;
      continue;
    }
    rest.push(line);
  }

  if (rest[0]) meta.title = clip(rest[0], LIMITS.title);
  const description: string[] = [];
  rest.slice(1).forEach((line, index) => {
    if (index === 0 && !meta.author && looksLikeAuthor(line)) {
      meta.author = clip(line, LIMITS.author);
      return;
    }
    description.push(line);
  });
  if (description.length) meta.description = clip(description.join('\n'), LIMITS.description);
  return meta;
}

function parseIngredients(raw: string | undefined): IngredientSection[] {
  const groups: IngredientGroup[] = [];
  let current: IngredientGroup = { items: [] };
  let count = 0;

  const flush = () => {
    if (!current.items.length || groups.length >= LIMITS.sections) return;
    groups.push(current);
    current = { items: [] };
  };

  for (const line of linesOf(raw)) {
    if (isIngredientHeading(line)) continue;
    const group = groupTitle(line);
    if (group) {
      flush();
      current = { title: group, items: [] };
      continue;
    }
    if (count >= LIMITS.ingredients || current.items.length >= LIMITS.ingredients) continue;
    const item = ingredientItem(stripMarker(line));
    if (!item) continue;
    current.items.push(item);
    count += 1;
  }

  flush();
  return groups.map((group) => (group.title ? { title: group.title, items: group.items } : { items: group.items }));
}

function parseSteps(raw: string | undefined): { instructions: InstructionSection[]; notes: string[] } {
  const groups: InstructionGroup[] = [];
  let current: InstructionGroup = { steps: [] };
  let count = 0;
  const notes: string[] = [];
  let noteLines: string[] = [];
  let noteLabel: { title: string; labeled: boolean } | null = null;
  let inNotes = false;

  const flush = () => {
    if (!current.steps.length || groups.length >= LIMITS.sections) return;
    groups.push(current);
    current = { steps: [] };
  };

  const flushNote = () => {
    const body = noteLines.join('\n').trim();
    noteLines = [];
    if (!body || notes.length >= LIMITS.notes) {
      noteLabel = null;
      return;
    }
    const text = noteLabel?.labeled ? `${noteLabel.title}\n${body}` : body;
    notes.push(clip(text, LIMITS.note));
    noteLabel = null;
  };

  for (const line of linesOf(raw)) {
    if (!inNotes && isStepHeading(line)) continue;
    const heading = noteHeading(line);
    if (heading) {
      if (inNotes) flushNote();
      else flush();
      inNotes = true;
      noteLabel = heading;
      continue;
    }
    if (inNotes) {
      noteLines.push(line);
      continue;
    }
    const group = groupTitle(line);
    if (group) {
      flush();
      current = { title: group, steps: [] };
      continue;
    }
    if (count >= LIMITS.steps || current.steps.length >= LIMITS.steps) continue;
    const step = clip(stripMarker(line), LIMITS.step);
    if (!step) continue;
    current.steps.push(step);
    count += 1;
  }

  flush();
  flushNote();
  return {
    instructions: groups.map((group) => (group.title ? { title: group.title, steps: group.steps } : { steps: group.steps })),
    notes,
  };
}

/**
 * Organize three pastes. The details box is the title, author, and times.
 * The ingredients box is only ingredients. The steps box is only steps.
 */
export function recipeFromPasteSections(sections: RecipePasteSections): RecipeInput {
  const details = parseDetails(sections.details);
  const ingredients = parseIngredients(sections.ingredients);
  const { instructions, notes } = parseSteps(sections.steps);
  const ingredientCount = ingredients.reduce((sum, group) => sum + group.items.length, 0);
  const stepCount = instructions.reduce((sum, group) => sum + group.steps.length, 0);

  if (!ingredientCount && !stepCount) {
    throw new Error(EMPTY_RECIPE_TEXT);
  }

  const recipe: RecipeInput = {
    title: details.title || 'Untitled recipe',
    ...(details.author ? { author: details.author } : {}),
    ...(details.description ? { description: details.description } : {}),
    ...(details.source ? { source: details.source } : {}),
    ...(details.servings !== undefined ? { servings: details.servings } : {}),
    ...(details.prep_time ? { prep_time: details.prep_time } : {}),
    ...(details.cook_time ? { cook_time: details.cook_time } : {}),
    ...(details.total_time ? { total_time: details.total_time } : {}),
    ...(details.inactive_time ? { inactive_time: details.inactive_time } : {}),
    ...(details.serving_size ? { serving_size: details.serving_size } : {}),
    ...(details.calories_per_serving != null ? { calories_per_serving: details.calories_per_serving } : {}),
    ...(ingredients.length ? { ingredients } : {}),
    ...(instructions.length ? { instructions } : {}),
    ...(notes.length ? { notes } : {}),
  };

  try {
    validateRecipeInput(recipe);
  } catch {
    throw new Error(EMPTY_RECIPE_TEXT);
  }
  return recipe;
}

import type { IngredientItem, IngredientSection, InstructionSection, RecipeInput } from '@/types';
import { parseIngredientLine } from './parseIngredientLine';
import { sanitizeHttpUrl } from './utils';

const LIMITS = {
  title: 200,
  author: 200,
  description: 5000,
  time: 100,
  servings: 50,
  category: 100,
  categories: 50,
  ingredient: 500,
  ingredients: 200,
  step: 5000,
  steps: 200,
  sections: 50,
  gallery: 20,
} as const;

const DURATION =
  /^P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max).trim();
}

function htmlToText(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|li|div|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, digits: string) => {
      const code = Number(digits);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    });
}

function textValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = textValue(item);
      if (text && text.trim()) return text;
    }
    return undefined;
  }
  if (isRecord(value)) {
    if (typeof value['@value'] === 'string') return value['@value'];
    if (typeof value.name === 'string') return value.name;
    if (typeof value.text === 'string') return value.text;
  }
  return undefined;
}

function plainText(value: unknown, max: number): string | undefined {
  const raw = textValue(value);
  if (!raw) return undefined;
  const text = htmlToText(raw).replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
  const clipped = clip(text, max);
  return clipped || undefined;
}

function oneLine(value: unknown, max: number): string | undefined {
  const text = plainText(value, max);
  if (!text) return undefined;
  const line = clip(text.replace(/\s+/g, ' '), max);
  return line || undefined;
}

function hasType(type: unknown, expected: string): boolean {
  const list = Array.isArray(type) ? type : type == null ? [] : [type];
  const needle = expected.toLowerCase();
  return list.some((item) => {
    if (typeof item !== 'string') return false;
    const tail = item.trim().split('/').pop()?.toLowerCase();
    return tail === needle;
  });
}

function findRecipe(blocks: unknown): Record<string, unknown> | null {
  const seen = new Set<unknown>();
  const queue: unknown[] = [blocks];
  while (queue.length) {
    const node = queue.shift();
    if (!node || typeof node !== 'object') continue;
    if (seen.has(node)) continue;
    seen.add(node);
    if (Array.isArray(node)) {
      queue.push(...node);
      continue;
    }
    if (!isRecord(node)) continue;
    if (hasType(node['@type'], 'Recipe')) return node;
    if (node['@graph']) queue.push(node['@graph']);
    if (node.mainEntity) queue.push(node.mainEntity);
    if (node.itemListElement) queue.push(node.itemListElement);
  }
  return null;
}

function formatDuration(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > LIMITS.time) return undefined;
  const match = trimmed.match(DURATION);
  if (!match || (!match[1] && !match[2] && !match[3] && !match[4] && !match[5] && !match[6] && !match[7])) {
    if (/^P/i.test(trimmed)) return undefined;
    return trimmed;
  }
  const units: Array<[string | undefined, string]> = [
    [match[1], 'yr'],
    [match[2], 'mo'],
    [match[3], 'wk'],
    [match[4], 'day'],
    [match[5], 'hr'],
    [match[6], 'min'],
    [match[7], 'sec'],
  ];
  const parts: string[] = [];
  for (const [raw, label] of units) {
    if (!raw) continue;
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount === 0) continue;
    const shown = Number.isInteger(amount) ? String(amount) : String(amount);
    const word = label === 'day' && amount !== 1 ? 'days' : label;
    parts.push(`${shown} ${word}`);
  }
  if (!parts.length) return undefined;
  return clip(parts.join(' '), LIMITS.time);
}

function mapAuthor(value: unknown): string | undefined {
  const names: string[] = [];
  const visit = (node: unknown) => {
    if (typeof node === 'string' || typeof node === 'number') {
      const name = oneLine(node, LIMITS.author);
      if (name) names.push(name);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (isRecord(node) && (typeof node.name === 'string' || isRecord(node.name))) {
      visit(node.name);
    }
  };
  visit(value);
  if (!names.length) return undefined;
  return clip(names.join(', '), LIMITS.author);
}

function addCategories(target: string[], value: unknown) {
  const parts: string[] = [];
  const push = (node: unknown) => {
    if (typeof node === 'string') {
      parts.push(...node.split(','));
      return;
    }
    if (Array.isArray(node)) node.forEach(push);
  };
  push(value);
  for (const part of parts) {
    if (target.length >= LIMITS.categories) return;
    const clean = oneLine(part, LIMITS.category);
    if (!clean) continue;
    if (target.some((existing) => existing.toLowerCase() === clean.toLowerCase())) continue;
    target.push(clean);
  }
}

function mapServings(value: unknown): number | string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return undefined;
  const trimmed = clip(raw, LIMITS.servings);
  if (!trimmed) return undefined;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const amount = Number(trimmed);
    return Number.isFinite(amount) ? amount : trimmed;
  }
  return trimmed;
}

function mapCalories(nutrition: unknown): number | undefined {
  const node = Array.isArray(nutrition) ? nutrition[0] : nutrition;
  if (!isRecord(node)) return undefined;
  const calories = node.calories;
  if (typeof calories === 'number' && Number.isFinite(calories)) return calories;
  if (typeof calories !== 'string') return undefined;
  const match = calories.trim().match(/^(\d+(?:\.\d+)?)(?:\s*(?:kcal|cal|calories))?$/i);
  if (!match) return undefined;
  const amount = Number(match[1]);
  return Number.isFinite(amount) ? amount : undefined;
}

interface ImageCandidate {
  url: string;
  width: number;
  height: number;
  /** True when the URL is the file itself, not a named resize. */
  original: boolean;
  group: string;
}

function positiveNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim())) {
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  }
  return 0;
}

function sizeInFilename(url: string): { width: number; height: number } | null {
  const match = url.match(/-(\d+)x(\d+)(?=\.[a-z0-9]+(?:$|[?#]))/i);
  if (!match) return null;
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** Same photo at several crops shares an @id, a -500x500 suffix, or one folder of named crops. */
function imageGroup(url: string, schemaId?: string): string {
  if (schemaId) {
    const bare = schemaId.split('#')[0]?.trim();
    if (bare) return `id:${bare}`;
  }
  try {
    const parsed = new URL(url);
    const path = parsed.pathname
      .toLowerCase()
      .replace(/-\d+x\d+(?=\.[a-z0-9]+$)/, '')
      .replace(/-scaled(?=\.[a-z0-9]+$)/, '');
    const parts = path.split('/').filter(Boolean);
    const file = (parts.pop() || '').replace(/\.[a-z0-9]+$/, '');
    const dir = parts[parts.length - 1] || '';
    if (dir && file.startsWith(dir)) return `url:${parsed.host}/${parts.join('/')}`;
    return `url:${parsed.host}/${parts.join('/')}/${file}`;
  } catch {
    return `url:${url}`;
  }
}

/** Shared name of a photo set, such as broccoli-cheddar-soup from ...-soup-8.jpg. */
function photoStem(url: string): string {
  try {
    const file = decodeURIComponent(new URL(url).pathname.split('/').pop() || '');
    return file
      .replace(/\.[a-z0-9]+$/i, '')
      .toLowerCase()
      .replace(/-\d+x\d+$/g, '')
      .replace(/-scaled$/g, '')
      .replace(/-\d+$/g, '')
      .replace(/\d+$/g, '');
  } catch {
    return '';
  }
}

function collectImageCandidates(
  value: unknown,
  into: ImageCandidate[],
  hint: { id?: string; width: number; height: number } = { width: 0, height: 0 }
) {
  if (into.length >= 40) return;
  if (typeof value === 'string') {
    const url = sanitizeHttpUrl(value.trim());
    if (!url || url.length > 2048) return;
    const named = sizeInFilename(url);
    const width = hint.width || named?.width || 0;
    const height = hint.height || named?.height || 0;
    into.push({
      url,
      width,
      height,
      original: width === 0 && height === 0,
      group: imageGroup(url, hint.id),
    });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectImageCandidates(item, into, hint));
    return;
  }
  if (!isRecord(value)) return;
  const id = typeof value['@id'] === 'string' ? value['@id'] : hint.id;
  const next = {
    id,
    width: positiveNumber(value.width) || hint.width,
    height: positiveNumber(value.height) || hint.height,
  };
  if (value.url != null) collectImageCandidates(value.url, into, next);
  else if (value.contentUrl != null) collectImageCandidates(value.contentUrl, into, next);
}

function gatherNodes(value: unknown, read: (node: Record<string, unknown>, into: unknown[]) => void): unknown[] {
  const found: unknown[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isRecord(node)) return;
    read(node, found);
  };
  visit(value);
  return found;
}

function instructionImages(value: unknown): unknown[] {
  const images: unknown[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isRecord(node)) return;
    const isStep = hasType(node['@type'], 'HowToStep') || typeof node.text === 'string';
    if (isStep && node.image != null) images.push(node.image);
    if (node.itemListElement != null) visit(node.itemListElement);
  };
  visit(value);
  return images;
}

function videoThumbnails(value: unknown): unknown[] {
  return gatherNodes(value, (node, into) => {
    if (node.thumbnail != null) into.push(node.thumbnail);
    else if (node.thumbnailUrl != null) into.push(node.thumbnailUrl);
  });
}

function chooseImages(value: unknown): string[] {
  const candidates: ImageCandidate[] = [];
  collectImageCandidates(value, candidates);
  const groups: string[] = [];
  const byGroup = new Map<string, ImageCandidate[]>();
  for (const candidate of candidates) {
    const list = byGroup.get(candidate.group);
    if (list) list.push(candidate);
    else {
      groups.push(candidate.group);
      byGroup.set(candidate.group, [candidate]);
    }
  }

  const chosen: string[] = [];
  for (const group of groups) {
    if (chosen.length >= LIMITS.gallery + 1) break;
    const options = byGroup.get(group) ?? [];
    const best = options.reduce((current, item) => {
      if (item.original !== current.original) return item.original ? item : current;
      if (item.width !== current.width) return item.width > current.width ? item : current;
      return item.height > current.height ? item : current;
    });
    if (!chosen.includes(best.url)) chosen.push(best.url);
  }
  return chosen;
}

function mergeRelatedPageImages(chosen: string[], pageImages: string[]): string[] {
  const hero = chosen[0];
  if (!hero || !pageImages.length) return chosen;
  const heroStem = photoStem(hero);
  if (heroStem.length < 12) return chosen;
  const related = pageImages.filter((url) => {
    const stem = photoStem(url);
    return stem === heroStem || stem.startsWith(`${heroStem}-`);
  });
  if (!related.length) return chosen;
  return chooseImages([...chosen, ...related]);
}

function mapIngredients(value: unknown): IngredientSection[] | undefined {
  const items: Array<IngredientItem | string> = [];
  const visit = (node: unknown) => {
    if (items.length >= LIMITS.ingredients) return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    const line = oneLine(node, LIMITS.ingredient);
    if (line) items.push(parseIngredientLine(line));
  };
  visit(value);
  if (!items.length) return undefined;
  return [{ items }];
}

function stepLines(value: unknown): string[] {
  const text = plainText(value, LIMITS.step);
  if (!text) return [];
  return text
    .split(/\n+/)
    .map((line) => clip(line.replace(/\s+/g, ' '), LIMITS.step))
    .filter(Boolean);
}

function collectSteps(value: unknown, into: string[]) {
  if (into.length >= LIMITS.steps) return;
  if (typeof value === 'string' || typeof value === 'number') {
    for (const line of stepLines(value)) {
      if (into.length >= LIMITS.steps) return;
      into.push(line);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectSteps(item, into));
    return;
  }
  if (!isRecord(value)) return;
  if (value.itemListElement != null) {
    collectSteps(value.itemListElement, into);
    return;
  }
  for (const line of stepLines(value.text ?? value.name)) {
    if (into.length >= LIMITS.steps) return;
    into.push(line);
  }
}

function mapInstructions(value: unknown): InstructionSection[] | undefined {
  const sections: InstructionSection[] = [];
  let pending: string[] = [];

  const flush = () => {
    if (!pending.length || sections.length >= LIMITS.sections) {
      pending = [];
      return;
    }
    sections.push({ steps: pending.slice(0, LIMITS.steps) });
    pending = [];
  };

  const visit = (node: unknown) => {
    if (sections.length >= LIMITS.sections) return;
    if (typeof node === 'string' || typeof node === 'number') {
      pending.push(...stepLines(node).slice(0, LIMITS.steps - pending.length));
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isRecord(node)) return;
    if (hasType(node['@type'], 'HowToSection')) {
      flush();
      if (sections.length >= LIMITS.sections) return;
      const steps: string[] = [];
      collectSteps(node.itemListElement, steps);
      if (!steps.length) return;
      const title = oneLine(node.name, LIMITS.title);
      sections.push(title ? { title, steps } : { steps });
      return;
    }
    if (hasType(node['@type'], 'ItemList') && node.itemListElement != null) {
      visit(node.itemListElement);
      return;
    }
    collectSteps(node, pending);
  };

  visit(value);
  flush();
  if (!sections.length) return undefined;
  return sections;
}

/**
 * Map schema.org JSON-LD blocks to a recipe. Returns null when no Recipe node
 * with a name is present. `sourceUrl` is the final page URL after redirects.
 * `pageImages` are photo URLs from the page HTML. Only ones that share the
 * hero photo's name are kept, so related-recipe cards stay out.
 */
export function recipeFromJsonLd(
  blocks: unknown,
  sourceUrl: string,
  pageImages: string[] = []
): RecipeInput | null {
  const recipe = findRecipe(blocks);
  if (!recipe) return null;

  const title = oneLine(recipe.name, LIMITS.title);
  if (!title) return null;

  const input: RecipeInput = { title };
  const author = mapAuthor(recipe.author);
  if (author) input.author = author;
  const description = plainText(recipe.description, LIMITS.description);
  if (description) input.description = description;

  const ingredients = mapIngredients(recipe.recipeIngredient);
  if (ingredients) input.ingredients = ingredients;
  const instructions = mapInstructions(recipe.recipeInstructions);
  if (instructions) input.instructions = instructions;

  const prepTime = formatDuration(recipe.prepTime);
  if (prepTime) input.prep_time = prepTime;
  const cookTime = formatDuration(recipe.cookTime);
  if (cookTime) input.cook_time = cookTime;
  const totalTime = formatDuration(recipe.totalTime);
  if (totalTime) input.total_time = totalTime;

  const servings = mapServings(recipe.recipeYield);
  if (servings !== undefined) input.servings = servings;

  const categories: string[] = [];
  addCategories(categories, recipe.recipeCategory);
  addCategories(categories, recipe.recipeCuisine);
  addCategories(categories, recipe.keywords);
  if (categories.length) input.categories = categories;

  const fromSchema = chooseImages([
    recipe.image,
    recipe.thumbnailUrl,
    ...instructionImages(recipe.recipeInstructions),
    ...videoThumbnails(recipe.video),
  ]);
  const chosen = mergeRelatedPageImages(fromSchema, pageImages);
  if (chosen.length) {
    input.images = { main: chosen[0] };
    const gallery = chosen.slice(1);
    if (gallery.length) input.images.gallery = gallery;
  }

  const calories = mapCalories(recipe.nutrition);
  if (calories !== undefined) input.calories_per_serving = calories;

  const source = sanitizeHttpUrl(sourceUrl);
  if (source) input.source = source;

  return input;
}

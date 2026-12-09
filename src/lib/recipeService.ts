import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  limit,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { slugify, sanitizeHttpUrl } from './utils';
import { validateRecipeInput } from './validation';
import {
  cooksCollectionPath,
  recipesCollectionPath,
  recipeDocPath,
  recipeBodyDocPath,
} from './firestorePaths';
import { buildRecipeSearchText } from './recipeSearchText';
import type { Recipe, RecipeInput, RecipeSummary } from '@/types';

/** Fields stored on the parent recipe doc (list/search projection). */
const SUMMARY_KEYS = [
  'title',
  'name',
  'author',
  'slug',
  'categories',
  'description',
  'prep_time',
  'cook_time',
  'total_time',
  'images',
  'searchText',
  'cookbookId',
  'timesCooked',
  'lastCookedAt',
  'onTopShelf',
] as const;

/** Fields stored in recipes/{id}/body/full (loaded only on detail). */
const BODY_KEYS = [
  'ingredients',
  'instructions',
  'notes',
  'source',
  'servings',
  'serving_size',
  'calories_per_serving',
  'inactive_time',
] as const;

function recipesCol(cookbookId: string) {
  return collection(db, ...recipesCollectionPath(cookbookId));
}

function definedFields(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function pickKeys(
  data: Record<string, unknown>,
  keys: readonly string[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (data[key] !== undefined) out[key] = data[key];
  }
  return out;
}

function mapRecipeSummary(id: string, cookbookId: string, data: Record<string, unknown>): RecipeSummary {
  return {
    id,
    cookbookId,
    title: String(data.title || data.name || 'Untitled Recipe'),
    name: typeof data.name === 'string' ? data.name : undefined,
    author: typeof data.author === 'string' ? data.author : undefined,
    slug: String(data.slug || id),
    categories: Array.isArray(data.categories) ? (data.categories as string[]) : undefined,
    description: typeof data.description === 'string' ? data.description : undefined,
    prep_time: typeof data.prep_time === 'string' ? data.prep_time : undefined,
    cook_time: typeof data.cook_time === 'string' ? data.cook_time : undefined,
    total_time: typeof data.total_time === 'string' ? data.total_time : undefined,
    images: data.images as RecipeSummary['images'],
    searchText: typeof data.searchText === 'string' ? data.searchText : undefined,
    timesCooked: typeof data.timesCooked === 'number' ? data.timesCooked : 0,
    lastCookedAt: (data.lastCookedAt as RecipeSummary['lastCookedAt']) ?? undefined,
    onTopShelf: data.onTopShelf === true,
    createdAt: (data.createdAt as RecipeSummary['createdAt']) ?? undefined,
  };
}

function mapRecipe(
  id: string,
  cookbookId: string,
  summary: Record<string, unknown>,
  body: Record<string, unknown> = {}
): Recipe {
  const data = { ...summary, ...body };
  return {
    ...(data as Omit<Recipe, 'id' | 'cookbookId' | 'title' | 'slug'>),
    id,
    cookbookId,
    title: String(data.title || data.name || 'Untitled Recipe'),
    slug: String(data.slug || id),
  };
}

async function uniqueSlug(cookbookId: string, baseSlug: string): Promise<string> {
  let candidate = baseSlug || `recipe-${Date.now()}`;
  let attempt = 0;
  while (attempt < 50) {
    const snap = await getDoc(doc(db, ...recipeDocPath(cookbookId, candidate)));
    if (!snap.exists()) {
      const q = query(recipesCol(cookbookId), where('slug', '==', candidate), limit(1));
      const bySlug = await getDocs(q);
      if (bySlug.empty) return candidate;
    }
    attempt += 1;
    candidate = `${baseSlug}-${attempt + 1}`;
  }
  return `${baseSlug}-${Date.now()}`;
}

function sanitizeRecipePayload(input: RecipeInput): Record<string, unknown> {
  const withTitle = {
    ...input,
    title: (input.title || input.name || '').trim(),
  };
  const validated = validateRecipeInput(withTitle);
  const gallery = (validated.images?.gallery || [])
    .map((url) => sanitizeHttpUrl(url))
    .filter((url): url is string => Boolean(url));

  const images = validated.images
    ? definedFields({
        ...validated.images,
        main: sanitizeHttpUrl(validated.images.main ?? undefined),
        gallery,
      })
    : undefined;

  return {
    ...validated,
    title: validated.title,
    source: sanitizeHttpUrl(validated.source ?? undefined),
    images,
    searchText: buildRecipeSearchText(validated),
  };
}

/**
 * Live card/search list. Parent docs should only hold summary fields;
 * run `npm run backfill:search-text` once to strip bodies from existing recipes.
 */
export function listenToCookbookRecipes(
  cookbookId: string,
  callback: (recipes: RecipeSummary[], error?: Error) => void
): Unsubscribe {
  const q = query(recipesCol(cookbookId), orderBy('title'));
  return onSnapshot(
    q,
    (snapshot) => {
      const recipes = snapshot.docs.map((d) =>
        mapRecipeSummary(d.id, cookbookId, d.data() as Record<string, unknown>)
      );
      callback(recipes);
    },
    (error) => callback([], error)
  );
}

export async function getRecipeBySlug(cookbookId: string, slug: string): Promise<Recipe | null> {
  if (!slug) return null;

  let summarySnap = await getDoc(doc(db, ...recipeDocPath(cookbookId, slug)));
  if (!summarySnap.exists()) {
    const q = query(recipesCol(cookbookId), where('slug', '==', slug), limit(1));
    const bySlug = await getDocs(q);
    if (bySlug.empty) return null;
    summarySnap = bySlug.docs[0];
  }

  const summary = summarySnap.data() as Record<string, unknown>;
  const bodySnap = await getDoc(doc(db, ...recipeBodyDocPath(cookbookId, summarySnap.id)));
  const body = bodySnap.exists() ? (bodySnap.data() as Record<string, unknown>) : {};

  // Legacy docs may still carry body fields on the parent until backfill runs.
  return mapRecipe(summarySnap.id, cookbookId, summary, body);
}

export async function addRecipeToCookbook(cookbookId: string, input: RecipeInput): Promise<Recipe> {
  const payload = sanitizeRecipePayload(input);
  const title = String(payload.title);
  const baseSlug = slugify(String(payload.slug || title));
  const slug = await uniqueSlug(cookbookId, baseSlug);

  const summary = {
    ...pickKeys(payload, SUMMARY_KEYS),
    title,
    slug,
    cookbookId,
    timesCooked: 0,
    onTopShelf: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const body = pickKeys(payload, BODY_KEYS);

  await setDoc(doc(db, ...recipeDocPath(cookbookId, slug)), summary);
  await setDoc(doc(db, ...recipeBodyDocPath(cookbookId, slug)), body);

  return mapRecipe(slug, cookbookId, summary, body);
}

/** Owner-only in rules. Keeps the document id, slug, cook stats, and cook notes. */
export async function updateRecipeInCookbook(
  cookbookId: string,
  recipeId: string,
  input: RecipeInput
): Promise<Recipe> {
  const payload = sanitizeRecipePayload(input);
  const title = String(payload.title);
  const recipeRef = doc(db, ...recipeDocPath(cookbookId, recipeId));
  const existing = await getDoc(recipeRef);
  if (!existing.exists()) {
    throw new Error('Recipe not found.');
  }
  const prev = existing.data();
  const images =
    payload.images && typeof payload.images === 'object'
      ? definedFields(payload.images as Record<string, unknown>)
      : undefined;
  const summary = definedFields({
    ...pickKeys(payload, SUMMARY_KEYS),
    ...(images ? { images } : {}),
    title,
    slug: String(prev.slug || recipeId),
    cookbookId,
    timesCooked: typeof prev.timesCooked === 'number' ? prev.timesCooked : 0,
    onTopShelf: prev.onTopShelf === true,
    createdAt: prev.createdAt,
    lastCookedAt: prev.lastCookedAt,
    updatedAt: serverTimestamp(),
  });
  const body = definedFields(pickKeys(payload, BODY_KEYS));

  await setDoc(recipeRef, summary);
  await setDoc(doc(db, ...recipeBodyDocPath(cookbookId, recipeId)), body);

  return mapRecipe(recipeId, cookbookId, { ...summary, updatedAt: new Date() }, body);
}

/** Owner-only in rules. Removes cook notes and the recipe body, then the recipe. */
export async function deleteRecipeFromCookbook(cookbookId: string, recipeId: string): Promise<void> {
  const cooks = await getDocs(collection(db, ...cooksCollectionPath(cookbookId, recipeId)));
  const chunkSize = 450;
  const cookRefs = cooks.docs.map((snap) => snap.ref);
  for (let index = 0; index < cookRefs.length; index += chunkSize) {
    const batch = writeBatch(db);
    cookRefs.slice(index, index + chunkSize).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  const batch = writeBatch(db);
  batch.delete(doc(db, ...recipeBodyDocPath(cookbookId, recipeId)));
  batch.delete(doc(db, ...recipeDocPath(cookbookId, recipeId)));
  await batch.commit();
}

import {
  collection,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  limit,
  writeBatch,
  runTransaction,
  FirestoreError,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { recipeDisplayTitle, slugify, sanitizeHttpUrl } from './utils';
import { validateRecipeInput } from './validation';
import {
  cooksCollectionPath,
  recipesCollectionPath,
  recipeDocPath,
  recipeBodyDocPath,
  userRecipesCollectionPath,
  userRecipeDocPath,
  userRecipeBodyDocPath,
  userCooksCollectionPath,
  userCookDocPath,
  recipeShareDocPath,
  COLLECTIONS,
} from './firestorePaths';
import { createShareCode, isShareCode } from './shareLinks';
import { buildRecipeSearchText } from './recipeSearchText';
import {
  addCookbookMembership,
  moveCookbookMembership,
  membershipAfterCookbookRemoval,
  normalizeCookbookIds,
  removeCookbookMembership,
  replaceCookbookMembership,
} from './recipeMembership';
import type { Recipe, RecipeInput, RecipeSummary, RecipeVisibility } from '@/types';

const SHARE_CODE_ATTEMPTS = 3;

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

const COOK_BATCH = 400;

function libraryCol(ownerId: string) {
  return collection(db, ...userRecipesCollectionPath(ownerId));
}

function legacyCol(cookbookId: string) {
  return collection(db, ...recipesCollectionPath(cookbookId));
}

function definedFields(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function pickKeys(data: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (data[key] !== undefined) out[key] = data[key];
  }
  return out;
}

function legacyKey(cookbookId: string, recipeId: string): string {
  return `${cookbookId}/${recipeId}`;
}

function collisionId(recipeId: string, cookbookId: string): string {
  return `${recipeId}__${cookbookId}`;
}

/** Share pages list these cookbook copies. Visitors cannot query the owner's library. */
function cookbookCardFromSummary(data: Record<string, unknown>): Record<string, unknown> {
  const card = { ...data };
  delete card.cookbookIds;
  delete card.legacyKeys;
  return definedFields(card);
}

async function syncCookbookRecipeCards(
  recipeId: string,
  data: Record<string, unknown>,
  nextIds: string[],
  previousIds: string[] = []
): Promise<void> {
  const card = cookbookCardFromSummary(data);
  const batch = writeBatch(db);
  for (const cookbookId of nextIds) {
    batch.set(doc(db, ...recipeDocPath(cookbookId, recipeId)), card);
  }
  for (const cookbookId of previousIds) {
    if (!nextIds.includes(cookbookId)) {
      batch.delete(doc(db, ...recipeDocPath(cookbookId, recipeId)));
    }
  }
  await batch.commit();
}

async function deleteCookbookRecipeCards(recipeId: string, cookbookIds: string[]): Promise<void> {
  if (cookbookIds.length === 0) return;
  const batch = writeBatch(db);
  for (const cookbookId of cookbookIds) {
    batch.delete(doc(db, ...recipeDocPath(cookbookId, recipeId)));
  }
  await batch.commit();
}

async function syncCardsFromLibrary(ownerId: string, recipeId: string, previousIds: string[] = []): Promise<void> {
  const snap = await getDoc(doc(db, ...userRecipeDocPath(ownerId, recipeId)));
  if (!snap.exists()) {
    await deleteCookbookRecipeCards(recipeId, previousIds);
    return;
  }
  const data = snap.data() as Record<string, unknown>;
  await syncCookbookRecipeCards(recipeId, data, normalizeCookbookIds(data.cookbookIds), previousIds);
}

function mapRecipeSummary(
  id: string,
  data: Record<string, unknown>,
  viewingCookbookId?: string
): RecipeSummary {
  const cookbookIds = normalizeCookbookIds(data.cookbookIds);
  const storedCookbookId = typeof data.cookbookId === 'string' ? data.cookbookId : undefined;
  const cookbookId = viewingCookbookId || cookbookIds[0] || storedCookbookId;
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    cookbookIds: cookbookIds.length ? cookbookIds : cookbookId ? [cookbookId] : [],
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
    shareId: typeof data.shareId === 'string' ? data.shareId : undefined,
    visibility: data.visibility === 'unlisted' ? 'unlisted' : 'private',
    createdAt: (data.createdAt as RecipeSummary['createdAt']) ?? undefined,
  };
}

function mapRecipe(
  id: string,
  summary: Record<string, unknown>,
  body: Record<string, unknown> = {},
  viewingCookbookId?: string
): Recipe {
  const data = { ...summary, ...body };
  const card = mapRecipeSummary(id, data, viewingCookbookId);
  return {
    ...(data as Omit<Recipe, 'id' | 'cookbookId' | 'cookbookIds' | 'ownerId' | 'title' | 'slug'>),
    ...card,
    title: card.title,
    slug: card.slug,
  };
}

function recipeToInput(recipe: Recipe): RecipeInput {
  const input: RecipeInput = { title: recipe.title || recipe.name || 'Untitled Recipe' };
  if (recipe.author) input.author = recipe.author;
  if (recipe.name) input.name = recipe.name;
  if (recipe.description) input.description = recipe.description;
  if (recipe.source) input.source = recipe.source;
  if (recipe.prep_time) input.prep_time = recipe.prep_time;
  if (recipe.cook_time) input.cook_time = recipe.cook_time;
  if (recipe.inactive_time) input.inactive_time = recipe.inactive_time;
  if (recipe.total_time) input.total_time = recipe.total_time;
  if (recipe.servings != null) input.servings = recipe.servings;
  if (recipe.serving_size) input.serving_size = recipe.serving_size;
  if (recipe.calories_per_serving != null) input.calories_per_serving = recipe.calories_per_serving;
  if (recipe.categories?.length) input.categories = recipe.categories;
  if (recipe.notes?.length) input.notes = recipe.notes;
  if (recipe.images) input.images = recipe.images;
  if (recipe.ingredients?.length) input.ingredients = recipe.ingredients;
  if (recipe.instructions?.length) input.instructions = recipe.instructions;
  if (recipe.slug) input.slug = recipe.slug;
  return input;
}

async function uniqueSlug(ownerId: string, cookbookId: string, baseSlug: string): Promise<string> {
  let candidate = baseSlug || `recipe-${Date.now()}`;
  let attempt = 0;
  while (attempt < 50) {
    if (!(await slugTaken(ownerId, cookbookId, candidate))) return candidate;
    attempt += 1;
    candidate = `${baseSlug}-${attempt + 1}`;
  }
  return `${baseSlug}-${Date.now()}`;
}

async function slugTaken(ownerId: string, cookbookId: string, candidate: string): Promise<boolean> {
  const legacyDoc = await getDoc(doc(db, ...recipeDocPath(cookbookId, candidate)));
  if (legacyDoc.exists()) return true;
  const legacyQuery = query(legacyCol(cookbookId), where('slug', '==', candidate), limit(1));
  if (!(await getDocs(legacyQuery)).empty) return true;

  const byId = await getDoc(doc(db, ...userRecipeDocPath(ownerId, candidate)));
  if (byId.exists()) return true;

  try {
    const libraryQuery = query(
      libraryCol(ownerId),
      where('cookbookIds', 'array-contains', cookbookId),
      where('slug', '==', candidate),
      limit(1)
    );
    return !(await getDocs(libraryQuery)).empty;
  } catch (err) {
    console.error('Slug lookup failed', err);
    return false;
  }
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

function mergeRecipeLists(
  library: RecipeSummary[],
  legacy: RecipeSummary[]
): RecipeSummary[] {
  const byId = new Map<string, RecipeSummary>();
  for (const recipe of legacy) byId.set(recipe.id, recipe);
  for (const recipe of library) byId.set(recipe.id, recipe);

  // A restored cookbook card can be forked as slug__cookbookId. Keep the original.
  const bySlug = new Map<string, RecipeSummary>();
  for (const recipe of byId.values()) {
    const key = recipe.slug || recipe.id;
    const current = bySlug.get(key);
    if (!current || (current.id.includes('__') && !recipe.id.includes('__'))) {
      bySlug.set(key, recipe);
    }
  }
  return [...bySlug.values()].sort((a, b) => a.title.localeCompare(b.title));
}

function libraryLegacyKeys(data: Record<string, unknown> | undefined): string[] {
  if (!Array.isArray(data?.legacyKeys)) return [];
  return data.legacyKeys.filter((item): item is string => typeof item === 'string');
}

function isSameLibraryRecipe(
  recipeId: string,
  data: Record<string, unknown>,
  legacyId: string,
  legacySlug: string
): boolean {
  const slug = String(data.slug || recipeId);
  return recipeId === legacyId || slug === legacySlug || slug === legacyId;
}

/** How many account recipes include each cookbook. A shared recipe counts in every book. */
export function listenToOwnedRecipeCounts(
  ownerId: string,
  callback: (counts: Record<string, number>, error?: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, ...userRecipesCollectionPath(ownerId)),
    (snapshot) => {
      const counts: Record<string, number> = {};
      for (const snap of snapshot.docs) {
        for (const cookbookId of normalizeCookbookIds(snap.data().cookbookIds)) {
          counts[cookbookId] = (counts[cookbookId] ?? 0) + 1;
        }
      }
      callback(counts);
    },
    (error) => callback({}, error)
  );
}

/**
 * Live card list for one cookbook. Library recipes are the shared instance.
 * Cookbook copies are what visitors can list from a share link.
 */
export function listenToCookbookRecipes(
  ownerId: string,
  cookbookId: string,
  callback: (recipes: RecipeSummary[], error?: Error) => void
): Unsubscribe {
  let library: RecipeSummary[] = [];
  let legacy: RecipeSummary[] = [];
  let libraryReady = !ownerId;
  let legacyReady = false;
  let libraryError: Error | undefined;
  let legacyError: Error | undefined;

  const emit = () => {
    const merged = mergeRecipeLists(library, legacy);
    const settled = libraryReady && legacyReady;
    // Paint whichever copy arrives first. An empty list waits until both have answered.
    if (!settled && merged.length === 0) return;
    const error = settled && merged.length === 0 ? libraryError ?? legacyError : undefined;
    callback(merged, error);
  };

  const unsubLibrary = ownerId
    ? onSnapshot(
        query(
          libraryCol(ownerId),
          where('cookbookIds', 'array-contains', cookbookId),
          orderBy('title')
        ),
        (snapshot) => {
          library = snapshot.docs.map((d) =>
            mapRecipeSummary(d.id, d.data() as Record<string, unknown>, cookbookId)
          );
          libraryError = undefined;
          libraryReady = true;
          emit();
        },
        (error) => {
          library = [];
          libraryError = error;
          libraryReady = true;
          emit();
        }
      )
    : () => {};

  const unsubLegacy = onSnapshot(
    query(legacyCol(cookbookId), orderBy('title')),
    (snapshot) => {
      legacy = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return mapRecipeSummary(
          d.id,
          { ...data, ownerId: ownerId || data.ownerId, cookbookIds: [cookbookId] },
          cookbookId
        );
      });
      legacyError = undefined;
      legacyReady = true;
      emit();
    },
    (error) => {
      legacy = [];
      legacyError = error;
      legacyReady = true;
      emit();
    }
  );

  return () => {
    unsubLibrary();
    unsubLegacy();
  };
}

async function recipeFromSummarySnap(
  ownerId: string,
  summarySnap: DocumentSnapshot,
  viewingCookbookId?: string
): Promise<Recipe | null> {
  if (!summarySnap.exists()) return null;
  const bodySnap = await getDoc(doc(db, ...userRecipeBodyDocPath(ownerId, summarySnap.id)));
  const body = bodySnap.exists() ? (bodySnap.data() as Record<string, unknown>) : {};
  return mapRecipe(
    summarySnap.id,
    summarySnap.data() as Record<string, unknown>,
    body,
    viewingCookbookId
  );
}

async function readRecipeDoc(
  ownerId: string,
  recipeId: string,
  viewingCookbookId?: string
): Promise<Recipe | null> {
  const summarySnap = await getDoc(doc(db, ...userRecipeDocPath(ownerId, recipeId)));
  return recipeFromSummarySnap(ownerId, summarySnap, viewingCookbookId);
}

async function readLegacyRecipe(cookbookId: string, slug: string, ownerId: string): Promise<Recipe | null> {
  let summarySnap = await getDoc(doc(db, ...recipeDocPath(cookbookId, slug)));
  if (!summarySnap.exists()) {
    const bySlug = await getDocs(query(legacyCol(cookbookId), where('slug', '==', slug), limit(1)));
    if (bySlug.empty) return null;
    summarySnap = bySlug.docs[0];
  }
  const summary = summarySnap.data() as Record<string, unknown>;
  const bodySnap = await getDoc(doc(db, ...recipeBodyDocPath(cookbookId, summarySnap.id)));
  const body = bodySnap.exists() ? (bodySnap.data() as Record<string, unknown>) : {};
  return mapRecipe(
    summarySnap.id,
    { ...summary, ownerId, cookbookIds: [cookbookId] },
    body,
    cookbookId
  );
}

function isPermissionDenied(err: unknown): boolean {
  return err instanceof FirestoreError && err.code === 'permission-denied';
}

/** Shared-library lookup. A denied read means the rules for that folder are not active yet. */
async function findLibraryRecipe(
  ownerId: string,
  cookbookId: string,
  slug: string
): Promise<Recipe | null> {
  const directIds = [slug, collisionId(slug, cookbookId)];
  for (const recipeId of directIds) {
    const byId = await getDoc(doc(db, ...userRecipeDocPath(ownerId, recipeId)));
    if (byId.exists() && normalizeCookbookIds(byId.data()?.cookbookIds).includes(cookbookId)) {
      return recipeFromSummarySnap(ownerId, byId, cookbookId);
    }
  }

  try {
    const matches = await getDocs(
      query(
        libraryCol(ownerId),
        where('cookbookIds', 'array-contains', cookbookId),
        where('slug', '==', slug),
        limit(1)
      )
    );
    if (!matches.empty) {
      return recipeFromSummarySnap(ownerId, matches.docs[0], cookbookId);
    }
  } catch (err) {
    if (isPermissionDenied(err)) throw err;
    console.error('Library recipe lookup failed', err);
  }

  return null;
}

export async function getRecipeBySlug(
  ownerId: string,
  cookbookId: string,
  slug: string
): Promise<Recipe | null> {
  if (!slug) return null;

  if (ownerId) {
    try {
      const library = await findLibraryRecipe(ownerId, cookbookId, slug);
      if (library) return library;
    } catch (err) {
      if (!isPermissionDenied(err)) throw err;
    }
  }

  return readLegacyRecipe(cookbookId, slug, ownerId);
}

export async function getRecipeById(ownerId: string, recipeId: string): Promise<Recipe | null> {
  if (!ownerId || !recipeId) return null;
  try {
    return await readRecipeDoc(ownerId, recipeId);
  } catch (err) {
    if (isPermissionDenied(err)) return null;
    throw err;
  }
}

async function recipeShareCodeBelongsTo(code: string, ownerId: string, recipeId: string): Promise<boolean> {
  if (!isShareCode(code)) return false;
  const snap = await getDoc(doc(db, ...recipeShareDocPath(code)));
  return snap.exists() && snap.data().ownerId === ownerId && snap.data().recipeId === recipeId;
}

/** Returns null for unknown codes and for recipes that are no longer shared. */
export async function getRecipeByShareCode(code: string): Promise<Recipe | null> {
  if (!isShareCode(code)) return null;
  const share = await getDoc(doc(db, ...recipeShareDocPath(code)));
  if (!share.exists()) return null;
  const ownerId = String(share.data().ownerId ?? '');
  const recipeId = String(share.data().recipeId ?? '');
  if (!ownerId || !recipeId) return null;
  const recipe = await getRecipeById(ownerId, recipeId);
  if (!recipe || recipe.visibility !== 'unlisted' || recipe.shareId !== code) return null;
  return recipe;
}

export async function updateRecipeVisibility(
  ownerId: string,
  recipeId: string,
  visibility: RecipeVisibility
): Promise<void> {
  await updateDoc(doc(db, ...userRecipeDocPath(ownerId, recipeId)), {
    visibility,
    updatedAt: serverTimestamp(),
  });
}

/** Makes one recipe unlisted, claiming a share code the first time it is shared. */
export async function shareRecipe(ownerId: string, recipe: Recipe): Promise<Recipe> {
  if (await recipeShareCodeBelongsTo(recipe.shareId || '', ownerId, recipe.id)) {
    await updateRecipeVisibility(ownerId, recipe.id, 'unlisted');
    return { ...recipe, visibility: 'unlisted' };
  }

  for (let attempt = 1; ; attempt += 1) {
    const code = createShareCode();
    const batch = writeBatch(db);
    batch.set(doc(db, ...recipeShareDocPath(code)), {
      ownerId,
      recipeId: recipe.id,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, ...userRecipeDocPath(ownerId, recipe.id)), {
      shareId: code,
      visibility: 'unlisted',
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      return { ...recipe, shareId: code, visibility: 'unlisted' };
    } catch (err) {
      if (!isPermissionDenied(err) || attempt >= SHARE_CODE_ATTEMPTS) throw err;
    }
  }
}

export async function addRecipeToCookbook(
  ownerId: string,
  cookbookId: string,
  input: RecipeInput
): Promise<Recipe> {
  const payload = sanitizeRecipePayload(input);
  const title = String(payload.title);
  const baseSlug = slugify(String(payload.slug || title));
  const slug = await uniqueSlug(ownerId, cookbookId, baseSlug);
  const ref = doc(libraryCol(ownerId), slug);

  const summary = {
    ...pickKeys(payload, SUMMARY_KEYS),
    title,
    slug,
    ownerId,
    cookbookIds: [cookbookId],
    timesCooked: 0,
    onTopShelf: false,
    shareId: '',
    visibility: 'private',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const body = pickKeys(payload, BODY_KEYS);

  await setDoc(ref, summary);
  await setDoc(doc(db, ...userRecipeBodyDocPath(ownerId, ref.id)), body);
  await syncCookbookRecipeCards(ref.id, summary, [cookbookId]);

  return mapRecipe(ref.id, summary, body, cookbookId);
}

/** Owner-only. Keeps membership, cook stats, and cook notes. */
export async function updateRecipeInCookbook(
  ownerId: string,
  cookbookId: string,
  recipeId: string,
  input: RecipeInput
): Promise<Recipe> {
  const id = await ensureLibraryRecipe(ownerId, cookbookId, recipeId);
  const payload = sanitizeRecipePayload(input);
  const title = String(payload.title);
  const recipeRef = doc(db, ...userRecipeDocPath(ownerId, id));
  const existing = await getDoc(recipeRef);
  if (!existing.exists()) throw new Error('Recipe not found.');
  const prev = existing.data();
  const images =
    payload.images && typeof payload.images === 'object'
      ? definedFields(payload.images as Record<string, unknown>)
      : undefined;
  const summary = definedFields({
    ...pickKeys(payload, SUMMARY_KEYS),
    ...(images ? { images } : {}),
    title,
    slug: String(prev.slug || id),
    ownerId,
    cookbookIds: normalizeCookbookIds(prev.cookbookIds),
    legacyKeys: prev.legacyKeys,
    timesCooked: typeof prev.timesCooked === 'number' ? prev.timesCooked : 0,
    onTopShelf: prev.onTopShelf === true,
    createdAt: prev.createdAt,
    lastCookedAt: prev.lastCookedAt,
    shareId: typeof prev.shareId === 'string' ? prev.shareId : '',
    visibility: prev.visibility === 'unlisted' ? 'unlisted' : 'private',
    updatedAt: serverTimestamp(),
  });
  const body = definedFields(pickKeys(payload, BODY_KEYS));

  await setDoc(recipeRef, summary);
  await setDoc(doc(db, ...userRecipeBodyDocPath(ownerId, id)), body);
  await syncCookbookRecipeCards(id, summary, normalizeCookbookIds(prev.cookbookIds));

  return mapRecipe(id, { ...summary, updatedAt: new Date() }, body, cookbookId);
}

async function deleteCookDocs(ownerId: string, recipeId: string, legacyCookbookId?: string): Promise<void> {
  const groups = [collection(db, ...userCooksCollectionPath(ownerId, recipeId))];
  if (legacyCookbookId) groups.push(collection(db, ...cooksCollectionPath(legacyCookbookId, recipeId)));
  for (const group of groups) {
    const cooks = await getDocs(group);
    const refs = cooks.docs.map((snap) => snap.ref);
    for (let index = 0; index < refs.length; index += COOK_BATCH) {
      const batch = writeBatch(db);
      refs.slice(index, index + COOK_BATCH).forEach((ref) => batch.delete(ref));
      if (refs.length) await batch.commit();
    }
  }
}

/** Deletes the shared recipe from every cookbook, including cook notes. */
export async function deleteRecipe(
  ownerId: string,
  cookbookId: string,
  recipeId: string
): Promise<void> {
  const id = await ensureLibraryRecipe(ownerId, cookbookId, recipeId);
  const existing = await getDoc(doc(db, ...userRecipeDocPath(ownerId, id)));
  const cookbookIds = normalizeCookbookIds(existing.data()?.cookbookIds);
  const shareId = typeof existing.data()?.shareId === 'string' ? String(existing.data()?.shareId) : '';
  await deleteCookDocs(ownerId, id);
  const batch = writeBatch(db);
  batch.delete(doc(db, ...userRecipeBodyDocPath(ownerId, id)));
  batch.delete(doc(db, ...userRecipeDocPath(ownerId, id)));
  if (isShareCode(shareId)) batch.delete(doc(db, ...recipeShareDocPath(shareId)));
  await batch.commit();
  await deleteCookbookRecipeCards(id, cookbookIds.length ? cookbookIds : [cookbookId]);
}

/**
 * Drops the recipe from one cookbook. Deletes it only when that was the last cookbook.
 */
export async function removeRecipeFromCookbook(
  ownerId: string,
  cookbookId: string,
  recipeId: string
): Promise<'removed' | 'deleted'> {
  const id = await ensureLibraryRecipe(ownerId, cookbookId, recipeId);
  const ref = doc(db, ...userRecipeDocPath(ownerId, id));
  const existing = await getDoc(ref);
  const previousIds = normalizeCookbookIds(existing.data()?.cookbookIds);
  const outcome = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Recipe not found.');
    const next = removeCookbookMembership(normalizeCookbookIds(snap.data().cookbookIds), cookbookId);
    if (next === null) return 'deleted' as const;
    tx.update(ref, { cookbookIds: next, updatedAt: serverTimestamp() });
    return 'removed' as const;
  });
  if (outcome === 'deleted') {
    await deleteCookDocs(ownerId, id);
    const shareId = typeof existing.data()?.shareId === 'string' ? String(existing.data()?.shareId) : '';
    const batch = writeBatch(db);
    batch.delete(doc(db, ...userRecipeBodyDocPath(ownerId, id)));
    batch.delete(ref);
    if (isShareCode(shareId)) batch.delete(doc(db, ...recipeShareDocPath(shareId)));
    await batch.commit();
    await deleteCookbookRecipeCards(id, previousIds.length ? previousIds : [cookbookId]);
    return outcome;
  }
  await syncCardsFromLibrary(ownerId, id, previousIds);
  return outcome;
}

/** Puts this same recipe in another cookbook you own. History stays on the one recipe. */
export async function linkRecipeToCookbook(
  ownerId: string,
  fromCookbookId: string,
  recipeId: string,
  toCookbookId: string
): Promise<Recipe> {
  const id = await ensureLibraryRecipe(ownerId, fromCookbookId, recipeId);
  const ref = doc(db, ...userRecipeDocPath(ownerId, id));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Recipe not found.');
    const next = addCookbookMembership(normalizeCookbookIds(snap.data().cookbookIds), toCookbookId);
    tx.update(ref, { cookbookIds: next, updatedAt: serverTimestamp() });
  });
  await syncCardsFromLibrary(ownerId, id);
  const recipe = await readRecipeDoc(ownerId, id, fromCookbookId);
  if (!recipe) throw new Error('Recipe not found.');
  return recipe;
}

export type CookbookRecipeSplit = {
  exclusiveRecipes: { id: string; title: string }[];
  sharedIds: string[];
};

/** Recipes that live only in this cookbook, and recipes that also live in another. */
export async function splitCookbookRecipes(ownerId: string, cookbookId: string): Promise<CookbookRecipeSplit> {
  await migrateCookbookRecipes(ownerId, cookbookId);
  const snap = await getDocs(query(libraryCol(ownerId), where('cookbookIds', 'array-contains', cookbookId)));
  const exclusiveRecipes: { id: string; title: string }[] = [];
  const sharedIds: string[] = [];
  for (const recipe of snap.docs) {
    const data = recipe.data();
    const ids = normalizeCookbookIds(data.cookbookIds);
    if (membershipAfterCookbookRemoval(ids, cookbookId) === null) {
      exclusiveRecipes.push({
        id: recipe.id,
        title: recipeDisplayTitle({
          title: typeof data.title === 'string' ? data.title : undefined,
          name: typeof data.name === 'string' ? data.name : undefined,
        }),
      });
    } else {
      sharedIds.push(recipe.id);
    }
  }
  exclusiveRecipes.sort((a, b) => a.title.localeCompare(b.title));
  return { exclusiveRecipes, sharedIds };
}

/**
 * Drops this cookbook from every recipe. Exclusive recipes move to `destinationId`,
 * or are deleted with their cook notes when `deleteExclusive` is set.
 */
export async function releaseCookbookRecipes(
  ownerId: string,
  cookbookId: string,
  choice: { destinationId?: string; deleteExclusive: boolean }
): Promise<void> {
  if (choice.destinationId === cookbookId) throw new Error('Choose a different cookbook.');
  await migrateCookbookRecipes(ownerId, cookbookId);
  const snap = await getDocs(query(libraryCol(ownerId), where('cookbookIds', 'array-contains', cookbookId)));
  const updates: { ref: (typeof snap.docs)[number]['ref']; ids: string[] }[] = [];
  const deletions: string[] = [];
  for (const recipe of snap.docs) {
    const ids = normalizeCookbookIds(recipe.data().cookbookIds);
    const next = membershipAfterCookbookRemoval(ids, cookbookId, choice.destinationId);
    if (next === null) {
      if (!choice.deleteExclusive) throw new Error('Choose a cookbook for recipes that only live here.');
      deletions.push(recipe.id);
      continue;
    }
    updates.push({ ref: recipe.ref, ids: next });
  }
  for (let index = 0; index < updates.length; index += COOK_BATCH) {
    const batch = writeBatch(db);
    updates.slice(index, index + COOK_BATCH).forEach((item) => {
      batch.update(item.ref, { cookbookIds: item.ids, updatedAt: serverTimestamp() });
    });
    if (updates.length) await batch.commit();
  }
  for (const item of updates) {
    await syncCardsFromLibrary(ownerId, item.ref.id, [cookbookId]);
  }
  for (const recipeId of deletions) {
    await deleteRecipe(ownerId, cookbookId, recipeId);
  }
  await deleteLegacyCookbookTree(cookbookId);
}

async function deleteLegacyCookbookTree(cookbookId: string): Promise<void> {
  const recipes = await getDocs(collection(db, ...recipesCollectionPath(cookbookId)));
  for (const recipe of recipes.docs) {
    const cooks = await getDocs(collection(db, ...cooksCollectionPath(cookbookId, recipe.id)));
    const refs = [
      ...cooks.docs.map((cook) => cook.ref),
      doc(db, ...recipeBodyDocPath(cookbookId, recipe.id)),
      recipe.ref,
    ];
    for (let index = 0; index < refs.length; index += COOK_BATCH) {
      const batch = writeBatch(db);
      refs.slice(index, index + COOK_BATCH).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  }
}

/** Sets exactly which of your cookbooks this recipe appears in. Cook notes stay with it. */
export async function setRecipeCookbooks(
  ownerId: string,
  fromCookbookId: string,
  recipeId: string,
  cookbookIds: string[]
): Promise<Recipe> {
  const next = replaceCookbookMembership(cookbookIds);
  const id = await ensureLibraryRecipe(ownerId, fromCookbookId, recipeId);
  const ref = doc(db, ...userRecipeDocPath(ownerId, id));
  const previous = await getDoc(ref);
  const previousIds = normalizeCookbookIds(previous.data()?.cookbookIds);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Recipe not found.');
    tx.update(ref, { cookbookIds: next, updatedAt: serverTimestamp() });
  });
  await syncCardsFromLibrary(ownerId, id, previousIds);
  const viewFrom = next.includes(fromCookbookId) ? fromCookbookId : next[0];
  const recipe = await readRecipeDoc(ownerId, id, viewFrom);
  if (!recipe) throw new Error('Recipe not found.');
  return recipe;
}

/** Moves the same recipe out of one cookbook and into another. */
export async function moveRecipeToCookbook(
  ownerId: string,
  fromCookbookId: string,
  recipeId: string,
  toCookbookId: string
): Promise<Recipe> {
  const id = await ensureLibraryRecipe(ownerId, fromCookbookId, recipeId);
  const ref = doc(db, ...userRecipeDocPath(ownerId, id));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Recipe not found.');
    const next = moveCookbookMembership(
      normalizeCookbookIds(snap.data().cookbookIds),
      fromCookbookId,
      toCookbookId
    );
    tx.update(ref, { cookbookIds: next, updatedAt: serverTimestamp() });
  });
  await syncCardsFromLibrary(ownerId, id, [fromCookbookId]);
  const recipe = await readRecipeDoc(ownerId, id, toCookbookId);
  if (!recipe) throw new Error('Recipe not found.');
  return recipe;
}

/** A friend's saved copy. New recipe, no cook history. */
export async function saveRecipeCopy(
  destOwnerId: string,
  destCookbookId: string,
  source: Recipe
): Promise<Recipe> {
  const input = recipeToInput(source);
  delete input.slug;
  return addRecipeToCookbook(destOwnerId, destCookbookId, input);
}

async function copySubcollection(
  snaps: QueryDocumentSnapshot[],
  writeRef: (id: string) => ReturnType<typeof doc>
): Promise<void> {
  for (let index = 0; index < snaps.length; index += COOK_BATCH) {
    const batch = writeBatch(db);
    snaps.slice(index, index + COOK_BATCH).forEach((snap) => {
      batch.set(writeRef(snap.id), snap.data());
    });
    if (snaps.length) await batch.commit();
  }
}

/**
 * Moves a cookbook-nested recipe into the owner's library without forking it.
 * Returns the library id. Safe to run more than once.
 */
async function migrateLegacySnapshot(
  ownerId: string,
  cookbookId: string,
  legacySnap: DocumentSnapshot
): Promise<string | null> {
  if (!legacySnap.exists()) return null;
  const legacyId = legacySnap.id;
  const key = legacyKey(cookbookId, legacyId);
  const data = legacySnap.data() as Record<string, unknown>;
  const legacySlug = String(data.slug || legacyId);
  const primaryRef = doc(db, ...userRecipeDocPath(ownerId, legacyId));
  const primary = await getDoc(primaryRef);
  const primaryData = primary.exists() ? (primary.data() as Record<string, unknown>) : undefined;
  const primaryKeys = libraryLegacyKeys(primaryData);

  let targetId = legacyId;
  let targetExists = primary.exists();
  if (primary.exists() && !primaryKeys.includes(key)) {
    // Same slug means this is the library recipe the card was copied from, not a new recipe.
    if (!(primaryData && isSameLibraryRecipe(primary.id, primaryData, legacyId, legacySlug))) {
      targetId = collisionId(legacyId, cookbookId);
      targetExists = (await getDoc(doc(db, ...userRecipeDocPath(ownerId, targetId)))).exists();
    }
  }

  const targetRef = doc(db, ...userRecipeDocPath(ownerId, targetId));
  const targetSnap = targetExists ? await getDoc(targetRef) : null;
  const targetData = targetSnap?.exists() ? (targetSnap.data() as Record<string, unknown>) : undefined;
  const targetKeys = libraryLegacyKeys(targetData);
  // The live site still lists cookbooks/{id}/recipes. Leave that copy in place.
  if (targetExists && targetKeys.includes(key)) return targetId;

  if (!targetExists) {
    const rest = { ...data };
    delete rest.cookbookId;
    const existingKeys = targetId === legacyId ? primaryKeys : [];
    await setDoc(targetRef, {
      ...rest,
      ownerId,
      slug: String(data.slug || legacyId),
      cookbookIds: [cookbookId],
      legacyKeys: [...existingKeys, key],
    });
  } else if (targetData) {
    await updateDoc(targetRef, {
      cookbookIds: addCookbookMembership(normalizeCookbookIds(targetData.cookbookIds), cookbookId),
      legacyKeys: [...targetKeys, key],
      updatedAt: serverTimestamp(),
    });
  }

  const bodySnap = await getDoc(doc(db, ...recipeBodyDocPath(cookbookId, legacyId)));
  if (bodySnap.exists()) {
    const bodyRef = doc(db, ...userRecipeBodyDocPath(ownerId, targetId));
    if (!(await getDoc(bodyRef)).exists()) await setDoc(bodyRef, bodySnap.data());
  }
  const cooks = await getDocs(collection(db, ...cooksCollectionPath(cookbookId, legacyId)));
  await copySubcollection(cooks.docs, (cookId) => doc(db, ...userCookDocPath(ownerId, targetId, cookId)));

  return targetId;
}

/** Makes sure edits land on the shared library recipe, migrating an older copy first. */
export async function ensureLibraryRecipe(
  ownerId: string,
  cookbookId: string,
  recipeId: string
): Promise<string> {
  const direct = await getDoc(doc(db, ...userRecipeDocPath(ownerId, recipeId)));
  const legacySnap = await getDoc(doc(db, ...recipeDocPath(cookbookId, recipeId)));
  if (legacySnap.exists()) {
    await migrateLegacySnapshot(ownerId, cookbookId, legacySnap);
  }
  if (direct.exists()) return recipeId;
  const migrated = await getDoc(doc(db, ...userRecipeDocPath(ownerId, collisionId(recipeId, cookbookId))));
  if (migrated.exists()) return migrated.id;
  const again = await getDoc(doc(db, ...userRecipeDocPath(ownerId, recipeId)));
  if (again.exists()) return recipeId;
  throw new Error('Recipe not found.');
}

const cookbookMigrations = new Map<string, Promise<void>>();

/** Copies this cookbook's older nested recipes into the owner's library. */
export function migrateCookbookRecipes(ownerId: string, cookbookId: string): Promise<void> {
  const key = `${ownerId}/${cookbookId}`;
  const existing = cookbookMigrations.get(key);
  if (existing) return existing;
  const job = (async () => {
    let libraryDocs;
    try {
      libraryDocs = await getDocs(
        query(libraryCol(ownerId), where('cookbookIds', 'array-contains', cookbookId))
      );
    } catch (err) {
      console.error('Skipping recipe migration until the cookbook list query is ready', err);
      return;
    }
    const copied = new Set<string>();
    for (const libraryDoc of libraryDocs.docs) {
      const data = libraryDoc.data();
      copied.add(legacyKey(cookbookId, libraryDoc.id));
      if (typeof data.slug === 'string' && data.slug) copied.add(legacyKey(cookbookId, data.slug));
      for (const item of libraryLegacyKeys(data as Record<string, unknown>)) {
        copied.add(item);
      }
    }
    const snaps = await getDocs(collection(db, ...recipesCollectionPath(cookbookId)));
    for (const snap of snaps.docs) {
      if (copied.has(legacyKey(cookbookId, snap.id))) continue;
      await migrateLegacySnapshot(ownerId, cookbookId, snap);
    }
  })().finally(() => {
    cookbookMigrations.delete(key);
  });
  cookbookMigrations.set(key, job);
  return job;
}

/** Migrates every cookbook the signed-in person owns. */
export async function migrateOwnedRecipes(ownerId: string): Promise<void> {
  const books = await getDocs(
    query(collection(db, COLLECTIONS.cookbooks), where('ownerId', '==', ownerId))
  );
  for (const book of books.docs) {
    await migrateCookbookRecipes(ownerId, book.id);
  }
}

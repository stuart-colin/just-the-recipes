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
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { slugify, sanitizeHttpUrl } from './utils';
import { validateRecipeInput } from './validation';
import { recipesCollectionPath, recipeDocPath } from './firestorePaths';
import type { Recipe, RecipeInput } from '@/types';

function recipesCol(cookbookId: string) {
  return collection(db, ...recipesCollectionPath(cookbookId));
}

function mapRecipe(id: string, cookbookId: string, data: Record<string, unknown>): Recipe {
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
    ? {
        ...validated.images,
        main: sanitizeHttpUrl(validated.images.main ?? undefined),
        gallery,
      }
    : undefined;

  return {
    ...validated,
    title: validated.title,
    source: sanitizeHttpUrl(validated.source ?? undefined),
    images,
  };
}

export function listenToCookbookRecipes(
  cookbookId: string,
  callback: (recipes: Recipe[], error?: Error) => void
): Unsubscribe {
  const q = query(recipesCol(cookbookId), orderBy('title'));
  return onSnapshot(
    q,
    (snapshot) => {
      const recipes = snapshot.docs.map((d) =>
        mapRecipe(d.id, cookbookId, d.data() as Record<string, unknown>)
      );
      callback(recipes);
    },
    (error) => callback([], error)
  );
}

export async function getRecipeBySlug(cookbookId: string, slug: string): Promise<Recipe | null> {
  if (!slug) return null;
  const byId = await getDoc(doc(db, ...recipeDocPath(cookbookId, slug)));
  if (byId.exists()) {
    return mapRecipe(byId.id, cookbookId, byId.data() as Record<string, unknown>);
  }
  const q = query(recipesCol(cookbookId), where('slug', '==', slug), limit(1));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return mapRecipe(d.id, cookbookId, d.data() as Record<string, unknown>);
}

export async function addRecipeToCookbook(cookbookId: string, input: RecipeInput): Promise<Recipe> {
  const payload = sanitizeRecipePayload(input);
  const title = String(payload.title);
  const baseSlug = slugify(String(payload.slug || title));
  const slug = await uniqueSlug(cookbookId, baseSlug);

  const toSave = {
    ...payload,
    title,
    slug,
    cookbookId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, ...recipeDocPath(cookbookId, slug)), toSave);

  return {
    id: slug,
    cookbookId,
    title,
    slug,
    author: payload.author as string | undefined,
    ingredients: payload.ingredients as Recipe['ingredients'],
    categories: payload.categories as Recipe['categories'],
    instructions: payload.instructions as Recipe['instructions'],
    images: payload.images as Recipe['images'],
    description: payload.description as string | undefined,
    source: payload.source as string | undefined,
    prep_time: payload.prep_time as string | undefined,
    cook_time: payload.cook_time as string | undefined,
    inactive_time: payload.inactive_time as string | undefined,
    total_time: payload.total_time as string | undefined,
    servings: payload.servings as Recipe['servings'],
    serving_size: payload.serving_size as string | undefined,
    calories_per_serving: payload.calories_per_serving as Recipe['calories_per_serving'],
    rating: payload.rating as Recipe['rating'],
    notes: payload.notes as Recipe['notes'],
  };
}

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  deleteField,
  type Unsubscribe,
  type UpdateData,
  type DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  recipesCollectionPath,
  userCooksCollectionPath,
  userCookDocPath,
  userRecipeDocPath,
  userRecipesCollectionPath,
} from './firestorePaths';
import type { CookEvent } from '@/types';

/** Soft guidance — warn in UI when adding beyond this; not enforced. */
export const TOP_SHELF_SOFT_LIMIT = 12;

export interface LogCookInput {
  cookedAt?: Date;
  note?: string;
}

export interface UpdateCookInput {
  cookedAt?: Date;
  note?: string | null;
}

function cooksCol(ownerId: string, recipeId: string) {
  return collection(db, ...userCooksCollectionPath(ownerId, recipeId));
}

function recipeRef(ownerId: string, recipeId: string) {
  return doc(db, ...userRecipeDocPath(ownerId, recipeId));
}

function mapCookEvent(id: string, data: Record<string, unknown>): CookEvent {
  return {
    id,
    cookedAt: (data.cookedAt as CookEvent['cookedAt']) ?? new Date(),
    note: typeof data.note === 'string' && data.note.trim() ? data.note : undefined,
    createdAt: (data.createdAt as CookEvent['createdAt']) ?? undefined,
  };
}

function toTimestamp(value: Date | Timestamp): Timestamp {
  if (value instanceof Timestamp) return value;
  return Timestamp.fromDate(value);
}

/** Recompute denormalized timesCooked / lastCookedAt from cook events. */
async function refreshCookStats(ownerId: string, recipeId: string): Promise<void> {
  const snaps = await getDocs(query(cooksCol(ownerId, recipeId), orderBy('cookedAt', 'desc')));
  if (snaps.empty) {
    await updateDoc(recipeRef(ownerId, recipeId), {
      timesCooked: 0,
      lastCookedAt: deleteField(),
      updatedAt: serverTimestamp(),
    });
    return;
  }

  await updateDoc(recipeRef(ownerId, recipeId), {
    timesCooked: snaps.size,
    lastCookedAt: snaps.docs[0].data().cookedAt,
    updatedAt: serverTimestamp(),
  });
}

export function listenToCooks(
  ownerId: string,
  recipeId: string,
  callback: (cooks: CookEvent[], error?: Error) => void
): Unsubscribe {
  const q = query(cooksCol(ownerId, recipeId), orderBy('cookedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => mapCookEvent(d.id, d.data() as Record<string, unknown>)));
    },
    (error) => callback([], error)
  );
}

export async function listCooks(ownerId: string, recipeId: string): Promise<CookEvent[]> {
  const snaps = await getDocs(query(cooksCol(ownerId, recipeId), orderBy('cookedAt', 'desc')));
  return snaps.docs.map((d) => mapCookEvent(d.id, d.data() as Record<string, unknown>));
}

export async function logCook(
  ownerId: string,
  recipeId: string,
  input: LogCookInput = {}
): Promise<CookEvent> {
  const cookedAt = input.cookedAt ?? new Date();
  const note = input.note?.trim() || undefined;

  const ref = await addDoc(cooksCol(ownerId, recipeId), {
    cookedAt: toTimestamp(cookedAt),
    ...(note ? { note } : {}),
    createdAt: serverTimestamp(),
  });

  await refreshCookStats(ownerId, recipeId);

  return {
    id: ref.id,
    cookedAt,
    note,
  };
}

export async function updateCook(
  ownerId: string,
  recipeId: string,
  cookId: string,
  input: UpdateCookInput
): Promise<void> {
  const patch: UpdateData<DocumentData> = {};
  if (input.cookedAt !== undefined) {
    patch.cookedAt = toTimestamp(input.cookedAt);
  }
  if (input.note !== undefined) {
    const trimmed = input.note?.trim();
    patch.note = trimmed ? trimmed : deleteField();
  }
  if (Object.keys(patch).length === 0) return;

  await updateDoc(doc(db, ...userCookDocPath(ownerId, recipeId, cookId)), patch);
  if (input.cookedAt !== undefined) {
    await refreshCookStats(ownerId, recipeId);
  } else {
    await updateDoc(recipeRef(ownerId, recipeId), { updatedAt: serverTimestamp() });
  }
}

export async function deleteCook(ownerId: string, recipeId: string, cookId: string): Promise<void> {
  await deleteDoc(doc(db, ...userCookDocPath(ownerId, recipeId, cookId)));
  await refreshCookStats(ownerId, recipeId);
}

export async function setTopShelf(
  ownerId: string,
  recipeId: string,
  onTopShelf: boolean
): Promise<void> {
  await updateDoc(recipeRef(ownerId, recipeId), {
    onTopShelf,
    updatedAt: serverTimestamp(),
  });
}

export async function countTopShelfRecipes(ownerId: string, cookbookId: string): Promise<number> {
  const seen = new Set<string>();
  try {
    const library = await getDocs(
      query(
        collection(db, ...userRecipesCollectionPath(ownerId)),
        where('cookbookIds', 'array-contains', cookbookId),
        where('onTopShelf', '==', true)
      )
    );
    library.docs.forEach((snap) => seen.add(snap.id));
  } catch (err) {
    console.error(err);
  }
  const legacy = await getDocs(
    query(collection(db, ...recipesCollectionPath(cookbookId)), where('onTopShelf', '==', true))
  );
  legacy.docs.forEach((snap) => seen.add(snap.id));
  return seen.size;
}

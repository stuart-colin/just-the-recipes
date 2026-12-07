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
import { cooksCollectionPath, cookDocPath, recipeDocPath, recipesCollectionPath } from './firestorePaths';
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

function cooksCol(cookbookId: string, recipeId: string) {
  return collection(db, ...cooksCollectionPath(cookbookId, recipeId));
}

function recipeRef(cookbookId: string, recipeId: string) {
  return doc(db, ...recipeDocPath(cookbookId, recipeId));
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
async function refreshCookStats(cookbookId: string, recipeId: string): Promise<void> {
  const snaps = await getDocs(query(cooksCol(cookbookId, recipeId), orderBy('cookedAt', 'desc')));
  if (snaps.empty) {
    await updateDoc(recipeRef(cookbookId, recipeId), {
      timesCooked: 0,
      lastCookedAt: deleteField(),
      updatedAt: serverTimestamp(),
    });
    return;
  }

  await updateDoc(recipeRef(cookbookId, recipeId), {
    timesCooked: snaps.size,
    lastCookedAt: snaps.docs[0].data().cookedAt,
    updatedAt: serverTimestamp(),
  });
}

export function listenToCooks(
  cookbookId: string,
  recipeId: string,
  callback: (cooks: CookEvent[], error?: Error) => void
): Unsubscribe {
  const q = query(cooksCol(cookbookId, recipeId), orderBy('cookedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => mapCookEvent(d.id, d.data() as Record<string, unknown>)));
    },
    (error) => callback([], error)
  );
}

export async function listCooks(cookbookId: string, recipeId: string): Promise<CookEvent[]> {
  const snaps = await getDocs(query(cooksCol(cookbookId, recipeId), orderBy('cookedAt', 'desc')));
  return snaps.docs.map((d) => mapCookEvent(d.id, d.data() as Record<string, unknown>));
}

export async function logCook(
  cookbookId: string,
  recipeId: string,
  input: LogCookInput = {}
): Promise<CookEvent> {
  const cookedAt = input.cookedAt ?? new Date();
  const note = input.note?.trim() || undefined;

  const ref = await addDoc(cooksCol(cookbookId, recipeId), {
    cookedAt: toTimestamp(cookedAt),
    ...(note ? { note } : {}),
    createdAt: serverTimestamp(),
  });

  await refreshCookStats(cookbookId, recipeId);

  return {
    id: ref.id,
    cookedAt,
    note,
  };
}

export async function updateCook(
  cookbookId: string,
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

  await updateDoc(doc(db, ...cookDocPath(cookbookId, recipeId, cookId)), patch);
  if (input.cookedAt !== undefined) {
    await refreshCookStats(cookbookId, recipeId);
  } else {
    await updateDoc(recipeRef(cookbookId, recipeId), { updatedAt: serverTimestamp() });
  }
}

export async function deleteCook(
  cookbookId: string,
  recipeId: string,
  cookId: string
): Promise<void> {
  await deleteDoc(doc(db, ...cookDocPath(cookbookId, recipeId, cookId)));
  await refreshCookStats(cookbookId, recipeId);
}

export async function setTopShelf(
  cookbookId: string,
  recipeId: string,
  onTopShelf: boolean
): Promise<void> {
  await updateDoc(recipeRef(cookbookId, recipeId), {
    onTopShelf,
    updatedAt: serverTimestamp(),
  });
}

export async function countTopShelfRecipes(cookbookId: string): Promise<number> {
  const q = query(
    collection(db, ...recipesCollectionPath(cookbookId)),
    where('onTopShelf', '==', true)
  );
  const snaps = await getDocs(q);
  return snaps.size;
}

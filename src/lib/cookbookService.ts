import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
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
import { createShareId } from './utils';
import type { Cookbook, CookbookVisibility } from '@/types';

const COOKBOOKS = 'cookbooks';

function mapCookbook(id: string, data: Record<string, unknown>): Cookbook {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    title: String(data.title ?? 'Untitled Cookbook'),
    description: data.description ? String(data.description) : undefined,
    coverImage: data.coverImage ? String(data.coverImage) : undefined,
    visibility: (data.visibility as CookbookVisibility) || 'private',
    shareId: String(data.shareId ?? ''),
    createdAt: data.createdAt as Cookbook['createdAt'],
    updatedAt: data.updatedAt as Cookbook['updatedAt'],
  };
}

export function listenToUserCookbooks(
  ownerId: string,
  callback: (cookbooks: Cookbook[], error?: Error) => void
): Unsubscribe {
  const q = query(collection(db, COOKBOOKS), where('ownerId', '==', ownerId), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const cookbooks = snapshot.docs.map((d) => mapCookbook(d.id, d.data() as Record<string, unknown>));
      callback(cookbooks);
    },
    (error) => callback([], error)
  );
}

export async function ensureDefaultCookbook(ownerId: string, displayName?: string | null): Promise<Cookbook> {
  const existing = query(collection(db, COOKBOOKS), where('ownerId', '==', ownerId), limit(1));
  const snap = await getDocs(existing);
  if (!snap.empty) {
    const d = snap.docs[0];
    return mapCookbook(d.id, d.data() as Record<string, unknown>);
  }

  const title = displayName ? `${displayName}'s Cookbook` : 'My Cookbook';
  const shareId = createShareId();
  const ref = await addDoc(collection(db, COOKBOOKS), {
    ownerId,
    title,
    visibility: 'private',
    shareId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return {
    id: ref.id,
    ownerId,
    title,
    visibility: 'private',
    shareId,
  };
}

export async function createCookbook(ownerId: string, title: string): Promise<Cookbook> {
  const shareId = createShareId();
  const trimmed = title.trim() || 'Untitled Cookbook';
  const ref = await addDoc(collection(db, COOKBOOKS), {
    ownerId,
    title: trimmed,
    visibility: 'private',
    shareId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return {
    id: ref.id,
    ownerId,
    title: trimmed,
    visibility: 'private',
    shareId,
  };
}

export async function getCookbookById(cookbookId: string): Promise<Cookbook | null> {
  const snap = await getDoc(doc(db, COOKBOOKS, cookbookId));
  if (!snap.exists()) return null;
  return mapCookbook(snap.id, snap.data() as Record<string, unknown>);
}

export async function getCookbookByShareId(shareId: string): Promise<Cookbook | null> {
  // Filter by visibility so Firestore rules can authorize the query for anonymous readers.
  const q = query(
    collection(db, COOKBOOKS),
    where('shareId', '==', shareId),
    where('visibility', '==', 'unlisted'),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return mapCookbook(d.id, d.data() as Record<string, unknown>);
}

export async function updateCookbookVisibility(
  cookbookId: string,
  visibility: CookbookVisibility
): Promise<void> {
  await updateDoc(doc(db, COOKBOOKS, cookbookId), {
    visibility,
    updatedAt: serverTimestamp(),
  });
}

export async function updateCookbookTitle(cookbookId: string, title: string): Promise<void> {
  await updateDoc(doc(db, COOKBOOKS, cookbookId), {
    title: title.trim() || 'Untitled Cookbook',
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCookbook(cookbookId: string): Promise<void> {
  await deleteDoc(doc(db, COOKBOOKS, cookbookId));
}

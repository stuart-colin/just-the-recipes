import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { isAllowedHttpUrl, slugify } from './utils';
import { toMakeCollectionPath, toMakeDocPath } from './firestorePaths';
import type { ToMakeRecipeItem } from '@/types';

function toMakeCol(uid: string) {
  return collection(db, ...toMakeCollectionPath(uid));
}

function deterministicId(title: string, source: string): string {
  const base = `${slugify(title)}__${slugify(source)}`.slice(0, 700);
  return base || `item-${Date.now()}`;
}

export function listenToToMakeList(
  uid: string,
  callback: (items: ToMakeRecipeItem[], error?: Error) => void
): Unsubscribe {
  const q = query(toMakeCol(uid), orderBy('addedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          title: String(data.title || data.name || 'Untitled'),
          name: data.name ? String(data.name) : undefined,
          source: String(data.source || ''),
          addedAt: data.addedAt as ToMakeRecipeItem['addedAt'],
        } satisfies ToMakeRecipeItem;
      });
      callback(items);
    },
    (error) => callback([], error)
  );
}

export async function addToMakeItem(
  uid: string,
  item: { title: string; source: string },
  existing: ToMakeRecipeItem[] = []
): Promise<ToMakeRecipeItem> {
  const title = item.title.trim();
  const source = item.source.trim();
  if (!title || !source) {
    throw new Error('Title and source URL are required.');
  }
  if (!isAllowedHttpUrl(source)) {
    throw new Error('Source URL must start with http:// or https://');
  }

  const duplicate = existing.find(
    (e) => e.title.toLowerCase() === title.toLowerCase() && e.source === source
  );
  if (duplicate) {
    throw new Error('This recipe is already in your "To Make" list.');
  }

  const id = deterministicId(title, source);
  await setDoc(doc(db, ...toMakeDocPath(uid, id)), {
    title,
    source,
    addedAt: serverTimestamp(),
  });

  return { id, title, source };
}

export async function removeToMakeItem(uid: string, itemId: string): Promise<void> {
  if (!itemId) throw new Error('Cannot remove item: missing id.');
  await deleteDoc(doc(db, ...toMakeDocPath(uid, itemId)));
}

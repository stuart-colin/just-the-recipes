import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  limit,
  runTransaction,
  writeBatch,
  FirestoreError,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { normalizeCookbookDraft } from './cookbookDraft';
import { cookbookIconName } from './cookbookIcons';
import { createShareCode, isShareCode } from './shareLinks';
import { COLLECTIONS, cookbookDocPath, shareDocPath, userDocPath } from './firestorePaths';
import { releaseCookbookRecipes } from './recipeService';
import type { Cookbook, CookbookVisibility } from '@/types';

const SHARE_CODE_ATTEMPTS = 3;

function mapCookbook(id: string, data: Record<string, unknown>): Cookbook {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    title: String(data.title ?? 'Untitled Cookbook'),
    description:
      typeof data.description === 'string' && data.description.trim()
        ? data.description.trim()
        : undefined,
    icon: cookbookIconName(typeof data.icon === 'string' ? data.icon : undefined),
    coverImage: data.coverImage ? String(data.coverImage) : undefined,
    visibility: (data.visibility as CookbookVisibility) || 'private',
    shareId: String(data.shareId ?? ''),
    createdAt: data.createdAt as Cookbook['createdAt'],
    updatedAt: data.updatedAt as Cookbook['updatedAt'],
  };
}

function isPermissionDenied(err: unknown): boolean {
  return err instanceof FirestoreError && err.code === 'permission-denied';
}

export function listenToUserCookbooks(
  ownerId: string,
  callback: (cookbooks: Cookbook[], error?: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, COLLECTIONS.cookbooks),
    where('ownerId', '==', ownerId),
    orderBy('createdAt', 'asc')
  );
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
  const existing = query(collection(db, COLLECTIONS.cookbooks), where('ownerId', '==', ownerId), limit(1));
  const snap = await getDocs(existing);
  if (!snap.empty) {
    const d = snap.docs[0];
    return mapCookbook(d.id, d.data() as Record<string, unknown>);
  }

  // The user doc records the default cookbook so concurrent bootstraps (two tabs,
  // or sign-up racing the auth listener) create only one.
  const title = displayName ? `${displayName}'s Cookbook` : 'My Cookbook';
  const userRef = doc(db, ...userDocPath(ownerId));
  const cookbookId = await runTransaction(db, async (tx) => {
    const userSnap = await tx.get(userRef);
    const claimed: unknown = userSnap.get('defaultCookbookId');
    if (typeof claimed === 'string' && claimed) {
      const claimedSnap = await tx.get(doc(db, ...cookbookDocPath(claimed)));
      if (claimedSnap.exists()) return claimed;
    }

    const ref = doc(collection(db, COLLECTIONS.cookbooks));
    tx.set(ref, {
      ownerId,
      title,
      visibility: 'private',
      shareId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.set(userRef, { defaultCookbookId: ref.id }, { merge: true });
    return ref.id;
  });

  const book = await getCookbookById(cookbookId);
  if (!book) throw new Error('Default cookbook is missing.');
  return book;
}

export async function createCookbook(
  ownerId: string,
  title: string,
  description?: string,
  icon?: string | null
): Promise<Cookbook> {
  const draft = normalizeCookbookDraft({ title, description });
  const storedIcon = cookbookIconName(icon);
  const ref = await addDoc(collection(db, COLLECTIONS.cookbooks), {
    ownerId,
    title: draft.title,
    ...(draft.description ? { description: draft.description } : {}),
    ...(storedIcon ? { icon: storedIcon } : {}),
    visibility: 'private',
    shareId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return {
    id: ref.id,
    ownerId,
    title: draft.title,
    description: draft.description,
    icon: storedIcon,
    visibility: 'private',
    shareId: '',
  };
}

export async function getCookbookById(cookbookId: string): Promise<Cookbook | null> {
  const snap = await getDoc(doc(db, ...cookbookDocPath(cookbookId)));
  if (!snap.exists()) return null;
  return mapCookbook(snap.id, snap.data() as Record<string, unknown>);
}

async function shareCodeBelongsTo(code: string, cookbookId: string): Promise<boolean> {
  if (!isShareCode(code)) return false;
  const snap = await getDoc(doc(db, ...shareDocPath(code)));
  return snap.exists() && snap.data().cookbookId === cookbookId;
}

/** Returns null for unknown codes and for cookbooks that are no longer shared. */
export async function getCookbookByShareCode(code: string): Promise<Cookbook | null> {
  if (!isShareCode(code)) return null;
  const share = await getDoc(doc(db, ...shareDocPath(code)));
  if (!share.exists()) return null;
  const cookbookId = String(share.data().cookbookId ?? '');
  if (!cookbookId) return null;

  try {
    const book = await getCookbookById(cookbookId);
    if (!book || book.visibility !== 'unlisted' || book.shareId !== code) return null;
    return book;
  } catch (err) {
    // Private cookbooks are unreadable to everyone but the owner.
    if (isPermissionDenied(err)) return null;
    throw err;
  }
}

/** Makes the cookbook unlisted, claiming a share code the first time it is shared. */
export async function shareCookbook(cookbook: Cookbook): Promise<Cookbook> {
  if (await shareCodeBelongsTo(cookbook.shareId, cookbook.id)) {
    await updateCookbookVisibility(cookbook.id, 'unlisted');
    return { ...cookbook, visibility: 'unlisted' };
  }

  for (let attempt = 1; ; attempt += 1) {
    const code = createShareCode();
    const batch = writeBatch(db);
    batch.set(doc(db, ...shareDocPath(code)), {
      cookbookId: cookbook.id,
      ownerId: cookbook.ownerId,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, ...cookbookDocPath(cookbook.id)), {
      shareId: code,
      visibility: 'unlisted',
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      return { ...cookbook, shareId: code, visibility: 'unlisted' };
    } catch (err) {
      // A code already claimed by another cookbook is rejected by the rules as permission-denied.
      if (!isPermissionDenied(err) || attempt >= SHARE_CODE_ATTEMPTS) throw err;
    }
  }
}

export async function updateCookbookDetails(
  cookbookId: string,
  input: { title: string; description?: string; icon?: string | null }
): Promise<{ title: string; description?: string; icon?: string }> {
  const draft = normalizeCookbookDraft(input);
  const storedIcon = input.icon === undefined ? undefined : cookbookIconName(input.icon);
  await updateDoc(doc(db, ...cookbookDocPath(cookbookId)), {
    title: draft.title,
    description: draft.description ?? deleteField(),
    ...(input.icon !== undefined ? { icon: storedIcon ?? deleteField() } : {}),
    updatedAt: serverTimestamp(),
  });
  return { ...draft, icon: storedIcon };
}

/** Removes the cookbook. Exclusive recipes move, or are deleted when `deleteExclusive` is set. */
export async function deleteCookbook(
  ownerId: string,
  cookbook: Cookbook,
  choice: { destinationId?: string; deleteExclusive: boolean }
): Promise<void> {
  await releaseCookbookRecipes(ownerId, cookbook.id, choice);

  const userRef = doc(db, ...userDocPath(ownerId));
  await runTransaction(db, async (tx) => {
    const userSnap = await tx.get(userRef);
    if (userSnap.get('defaultCookbookId') !== cookbook.id) return;
    if (choice.destinationId && choice.destinationId !== cookbook.id) {
      tx.set(userRef, { defaultCookbookId: choice.destinationId }, { merge: true });
      return;
    }
    tx.set(userRef, { defaultCookbookId: deleteField() }, { merge: true });
  });

  if (isShareCode(cookbook.shareId)) {
    try {
      await deleteDoc(doc(db, ...shareDocPath(cookbook.shareId)));
    } catch (err) {
      // Older rules cannot delete share codes. The link dies with the cookbook.
      if (!isPermissionDenied(err)) throw err;
    }
  }

  await deleteDoc(doc(db, ...cookbookDocPath(cookbook.id)));
}

export async function updateCookbookVisibility(
  cookbookId: string,
  visibility: CookbookVisibility
): Promise<void> {
  await updateDoc(doc(db, ...cookbookDocPath(cookbookId)), {
    visibility,
    updatedAt: serverTimestamp(),
  });
}

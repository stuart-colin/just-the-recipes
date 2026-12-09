import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import { userDocPath } from './firestorePaths';
import type { UserProfile } from '@/types';

/** A transaction so a concurrent bootstrap can't overwrite fields written by the other one. */
export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, ...userDocPath(user.uid));
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        id: user.uid,
        displayName: (data.displayName as string | null) ?? user.displayName,
        email: (data.email as string | null) ?? user.email,
        createdAt: data.createdAt as UserProfile['createdAt'],
      };
    }

    tx.set(ref, {
      displayName: user.displayName,
      email: user.email,
      createdAt: serverTimestamp(),
    });
    return {
      id: user.uid,
      displayName: user.displayName,
      email: user.email,
    };
  });
}

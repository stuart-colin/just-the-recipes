import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';
import { userDocPath } from './firestorePaths';
import type { UserProfile } from '@/types';

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, ...userDocPath(user.uid));
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    return {
      id: user.uid,
      displayName: (data.displayName as string | null) ?? user.displayName,
      email: (data.email as string | null) ?? user.email,
      createdAt: data.createdAt as UserProfile['createdAt'],
    };
  }

  const profile = {
    displayName: user.displayName,
    email: user.email,
    createdAt: serverTimestamp(),
  };
  await setDoc(ref, profile);
  return {
    id: user.uid,
    displayName: user.displayName,
    email: user.email,
  };
}

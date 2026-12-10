import type { User } from 'firebase/auth';

export function hasAdminClaim(claims: Record<string, unknown> | undefined): boolean {
  return claims?.admin === true;
}

/** JSON upload is limited to accounts with the Firebase admin claim. */
export async function canUploadRecipeJson(user: User | null): Promise<boolean> {
  if (!user) return false;
  try {
    const token = await user.getIdTokenResult(true);
    return hasAdminClaim(token.claims);
  } catch {
    return false;
  }
}

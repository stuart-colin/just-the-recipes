import { slugify } from './utils';

/** Lowercase letters and digits without look-alikes (0/o, 1/l/i). Must match firestore.rules. */
const SHARE_CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SHARE_CODE_LENGTH = 7;
const SHARE_CODE_PATTERN = /^[a-hjkmnp-z2-9]{7}$/;

export function createShareCode(): string {
  const chars: string[] = [];
  const byte = new Uint8Array(1);
  // 248 is the largest multiple of 31 below 256; rejecting higher bytes keeps every character equally likely.
  const limit = 256 - (256 % SHARE_CODE_ALPHABET.length);
  while (chars.length < SHARE_CODE_LENGTH) {
    crypto.getRandomValues(byte);
    if (byte[0] < limit) chars.push(SHARE_CODE_ALPHABET[byte[0] % SHARE_CODE_ALPHABET.length]);
  }
  return chars.join('');
}

export function isShareCode(value: string): boolean {
  return SHARE_CODE_PATTERN.test(value);
}

/** The name segment is cosmetic: links are looked up by code, so renames never break them. */
export function shareNameSegment(title: string, fallback = 'cookbook'): string {
  return slugify(title) || fallback;
}

export function cookbookSharePath(cookbook: { title: string; shareId: string }): string {
  return `/s/${shareNameSegment(cookbook.title)}/${cookbook.shareId}`;
}

export function recipeSharePath(cookbook: { title: string; shareId: string }, recipeSlug: string): string {
  return `${cookbookSharePath(cookbook)}/${encodeURIComponent(recipeSlug)}`;
}

/** A recipe shared on its own, without opening the cookbook. */
export function soloRecipeSharePath(recipe: { title: string; shareId: string }): string {
  return `/r/${shareNameSegment(recipe.title, 'recipe')}/${recipe.shareId}`;
}

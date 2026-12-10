/** A recipe can sit in this many of your cookbooks. Matches firestore.rules. */
export const MAX_RECIPE_COOKBOOKS = 8;

export function normalizeCookbookIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const id of ids) {
    if (typeof id !== 'string' || !id || out.includes(id)) continue;
    out.push(id);
    if (out.length >= MAX_RECIPE_COOKBOOKS) break;
  }
  return out;
}

export function recipeCookbookIds(recipe: {
  cookbookIds?: string[];
  cookbookId?: string;
}): string[] {
  const ids = normalizeCookbookIds(recipe.cookbookIds);
  if (ids.length) return ids;
  return recipe.cookbookId ? [recipe.cookbookId] : [];
}

/** Same recipe, added to another cookbook you own. */
export function addCookbookMembership(ids: string[], cookbookId: string): string[] {
  if (!cookbookId) throw new Error('Cookbook is required.');
  if (ids.includes(cookbookId)) return ids;
  if (ids.length >= MAX_RECIPE_COOKBOOKS) {
    throw new Error(`A recipe can only be in ${MAX_RECIPE_COOKBOOKS} cookbooks.`);
  }
  return [...ids, cookbookId];
}

/** Same recipe, leaving one cookbook and showing up in another. */
export function moveCookbookMembership(ids: string[], fromId: string, toId: string): string[] {
  if (!toId) throw new Error('Cookbook is required.');
  if (fromId === toId) return ids;
  const without = ids.filter((id) => id !== fromId);
  if (without.includes(toId)) return without;
  if (without.length >= MAX_RECIPE_COOKBOOKS) {
    throw new Error(`A recipe can only be in ${MAX_RECIPE_COOKBOOKS} cookbooks.`);
  }
  return [...without, toId];
}

/**
 * Replaces the cookbook list. A recipe always stays in at least one, and never more than the maximum.
 */
export function replaceCookbookMembership(ids: string[]): string[] {
  const seen: string[] = [];
  for (const id of ids) {
    if (typeof id !== 'string' || !id || seen.includes(id)) continue;
    seen.push(id);
  }
  if (seen.length === 0) throw new Error('A recipe has to stay in at least one cookbook.');
  if (seen.length > MAX_RECIPE_COOKBOOKS) {
    throw new Error(`A recipe can only be in ${MAX_RECIPE_COOKBOOKS} cookbooks.`);
  }
  return seen;
}

/**
 * Membership after a cookbook is deleted.
 * Remaining cookbooks are kept. A recipe that lived only there moves to `destinationId`,
 * or comes back null so the caller can delete it.
 */
export function membershipAfterCookbookRemoval(
  ids: string[],
  cookbookId: string,
  destinationId?: string
): string[] | null {
  const next = normalizeCookbookIds(ids).filter((id) => id !== cookbookId);
  if (next.length > 0) return next;
  if (!destinationId || destinationId === cookbookId) return null;
  return [destinationId];
}

/**
 * Drops one cookbook. Null means it was the last one and the recipe itself should be deleted.
 */
export function removeCookbookMembership(ids: string[], cookbookId: string): string[] | null {
  const next = ids.filter((id) => id !== cookbookId);
  return next.length === 0 ? null : next;
}

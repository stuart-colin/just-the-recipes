/** Single source of truth for Firestore collection / path segments. */
export const COLLECTIONS = {
  cookbooks: 'cookbooks',
  users: 'users',
  recipes: 'recipes',
  toMake: 'toMake',
} as const;

export function cookbookDocPath(cookbookId: string): [string, string] {
  return [COLLECTIONS.cookbooks, cookbookId];
}

export function recipesCollectionPath(cookbookId: string): [string, string, string] {
  return [COLLECTIONS.cookbooks, cookbookId, COLLECTIONS.recipes];
}

export function recipeDocPath(cookbookId: string, recipeId: string): [string, string, string, string] {
  return [COLLECTIONS.cookbooks, cookbookId, COLLECTIONS.recipes, recipeId];
}

export function userDocPath(uid: string): [string, string] {
  return [COLLECTIONS.users, uid];
}

export function toMakeCollectionPath(uid: string): [string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.toMake];
}

export function toMakeDocPath(uid: string, itemId: string): [string, string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.toMake, itemId];
}

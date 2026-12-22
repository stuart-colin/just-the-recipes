/** Single source of truth for Firestore collection / path segments. */
export const COLLECTIONS = {
  cookbooks: 'cookbooks',
  users: 'users',
  recipes: 'recipes',
  toMake: 'toMake',
  cooks: 'cooks',
  shares: 'shares',
  recipeShares: 'recipeShares',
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

/** Heavy recipe fields live here so list listeners stay small. */
export function recipeBodyDocPath(
  cookbookId: string,
  recipeId: string
): [string, string, string, string, string, string] {
  return [COLLECTIONS.cookbooks, cookbookId, COLLECTIONS.recipes, recipeId, 'body', 'full'];
}

export function cooksCollectionPath(
  cookbookId: string,
  recipeId: string
): [string, string, string, string, string] {
  return [COLLECTIONS.cookbooks, cookbookId, COLLECTIONS.recipes, recipeId, COLLECTIONS.cooks];
}

export function cookDocPath(
  cookbookId: string,
  recipeId: string,
  cookId: string
): [string, string, string, string, string, string] {
  return [
    COLLECTIONS.cookbooks,
    cookbookId,
    COLLECTIONS.recipes,
    recipeId,
    COLLECTIONS.cooks,
    cookId,
  ];
}

/** shares/{code} maps a public share code to its cookbook. */
export function shareDocPath(code: string): [string, string] {
  return [COLLECTIONS.shares, code];
}

/** recipeShares/{code} maps a public share code to one recipe. */
export function recipeShareDocPath(code: string): [string, string] {
  return [COLLECTIONS.recipeShares, code];
}

export function userDocPath(uid: string): [string, string] {
  return [COLLECTIONS.users, uid];
}

/** One recipe document per owner. Cookbooks store membership on the recipe, not a copy. */
export function userRecipesCollectionPath(uid: string): [string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.recipes];
}

export function userRecipeDocPath(uid: string, recipeId: string): [string, string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.recipes, recipeId];
}

export function userRecipeBodyDocPath(
  uid: string,
  recipeId: string
): [string, string, string, string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.recipes, recipeId, 'body', 'full'];
}

export function userCooksCollectionPath(
  uid: string,
  recipeId: string
): [string, string, string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.recipes, recipeId, COLLECTIONS.cooks];
}

export function userCookDocPath(
  uid: string,
  recipeId: string,
  cookId: string
): [string, string, string, string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.recipes, recipeId, COLLECTIONS.cooks, cookId];
}

export function toMakeCollectionPath(uid: string): [string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.toMake];
}

export function toMakeDocPath(uid: string, itemId: string): [string, string, string, string] {
  return [COLLECTIONS.users, uid, COLLECTIONS.toMake, itemId];
}

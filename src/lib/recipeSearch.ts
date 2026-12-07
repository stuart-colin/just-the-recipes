import type { RecipeSummary } from '@/types';

/** In-memory filter over lean recipe summaries (whole cookbook, not a page). */
export function filterRecipes<T extends RecipeSummary>(recipes: T[], searchTerm: string): T[] {
  if (!searchTerm) return recipes;
  const term = searchTerm.toLowerCase().trim();
  if (!term) return recipes;

  return recipes.filter((recipe) => {
    if (!recipe) return false;

    if (typeof recipe.searchText === 'string' && recipe.searchText.includes(term)) {
      return true;
    }

    // Fallback for docs not yet backfilled with searchText
    if (recipe.title?.toLowerCase().includes(term)) return true;
    if (recipe.author?.toLowerCase().includes(term)) return true;
    if (recipe.name?.toLowerCase().includes(term)) return true;
    if (
      Array.isArray(recipe.categories) &&
      recipe.categories.some(
        (category) => typeof category === 'string' && category.toLowerCase().includes(term)
      )
    ) {
      return true;
    }

    return false;
  });
}

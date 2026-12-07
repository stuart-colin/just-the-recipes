import type { Recipe } from '@/types';

/** In-memory recipe filter used by owner and share cookbook views. */
export function filterRecipes(recipes: Recipe[], searchTerm: string): Recipe[] {
  if (!searchTerm) return recipes;
  const term = searchTerm.toLowerCase();

  return recipes.filter((recipe) => {
    if (!recipe) return false;
    const titleMatch = recipe.title?.toLowerCase().includes(term);
    const authorMatch = recipe.author?.toLowerCase().includes(term);

    const ingredientsMatch =
      Array.isArray(recipe.ingredients) &&
      recipe.ingredients.some((section) => {
        if (!section || !Array.isArray(section.items)) return false;
        return section.items.some((ingredient) => {
          if (typeof ingredient === 'string') return ingredient.toLowerCase().includes(term);
          if (ingredient && typeof ingredient.name === 'string') {
            return ingredient.name.toLowerCase().includes(term);
          }
          return false;
        });
      });

    const categoriesMatch =
      Array.isArray(recipe.categories) &&
      recipe.categories.some(
        (category) => typeof category === 'string' && category.toLowerCase().includes(term)
      );

    return Boolean(titleMatch || authorMatch || ingredientsMatch || categoriesMatch);
  });
}

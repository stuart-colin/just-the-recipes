import type { IngredientSection, RecipeInput } from '@/types';

function ingredientNames(sections: IngredientSection[] | undefined): string[] {
  if (!Array.isArray(sections)) return [];
  const names: string[] = [];
  for (const section of sections) {
    if (!section || !Array.isArray(section.items)) continue;
    if (section.title) names.push(section.title);
    for (const item of section.items) {
      if (typeof item === 'string') {
        names.push(item);
      } else if (item && typeof item.name === 'string') {
        names.push(item.name);
      }
    }
  }
  return names;
}

/** Build a lowercase search blob stored on each recipe for lean list filtering. */
export function buildRecipeSearchText(
  recipe: Pick<RecipeInput, 'title' | 'name' | 'author' | 'categories' | 'ingredients'>
): string {
  const parts = [
    recipe.title,
    recipe.name,
    recipe.author,
    ...(Array.isArray(recipe.categories) ? recipe.categories : []),
    ...ingredientNames(recipe.ingredients),
  ];

  return parts
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

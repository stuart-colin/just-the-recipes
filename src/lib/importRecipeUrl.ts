import { httpsCallable } from 'firebase/functions';
import type { RecipeInput } from '@/types';
import { functions } from './firebase';
import { readImportPayload } from './importRecipePayload';
import { recipeFromJsonLd } from './schemaRecipe';
import { validateRecipeInput } from './validation';

interface ImportRecipeUrlResponse {
  jsonLd: string;
  finalUrl: string;
  pageImages?: string[];
}

export async function fetchImportedRecipe(url: string): Promise<RecipeInput> {
  const call = httpsCallable<{ url: string }, ImportRecipeUrlResponse>(functions, 'importRecipeUrl');
  const result = await call({ url });
  const { blocks, finalUrl, pageImages } = readImportPayload(result.data);

  const recipe = recipeFromJsonLd(blocks, finalUrl, pageImages);
  if (!recipe) throw new Error('no-recipe');
  validateRecipeInput(recipe);
  return recipe;
}

import { httpsCallable } from 'firebase/functions';
import type { RecipeInput } from '@/types';
import { functions } from './firebase';
import { importCodeFromError } from './importRecipeMessages';
import { readImportPayload } from './importRecipePayload';
import { recipeFromJsonLd } from './schemaRecipe';
import { validateRecipeInput } from './validation';

interface ImportRecipeUrlResponse {
  jsonLd: string;
  finalUrl: string;
  pageImages?: string[];
}

function recipeFromPayload(data: unknown): RecipeInput {
  const { blocks, finalUrl, pageImages } = readImportPayload(data);
  const recipe = recipeFromJsonLd(blocks, finalUrl, pageImages);
  if (!recipe) throw new Error('no-recipe');
  validateRecipeInput(recipe);
  return recipe;
}

async function requestCloudImport(url: string): Promise<ImportRecipeUrlResponse> {
  const call = httpsCallable<{ url: string }, ImportRecipeUrlResponse>(functions, 'importRecipeUrl');
  const result = await call({ url });
  return result.data;
}

async function requestDevImport(url: string): Promise<ImportRecipeUrlResponse> {
  const response = await fetch('/api/import-recipe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = (await response.json().catch(() => null)) as { error?: unknown } | null;
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'fetch-failed');
  }
  return data as ImportRecipeUrlResponse;
}

export async function fetchImportedRecipe(url: string): Promise<RecipeInput> {
  try {
    return recipeFromPayload(await requestCloudImport(url));
  } catch (error) {
    // Cloudflare challenges the Cloud Function's Google IP. The dev server
    // fetches from this machine, which those sites allow.
    const code = importCodeFromError(error);
    if (!import.meta.env.DEV || (code !== 'fetch-failed' && code !== 'import-blocked')) throw error;
    return recipeFromPayload(await requestDevImport(url));
  }
}

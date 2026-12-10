import { afterEach, describe, expect, it, vi } from 'vitest';

const { callable } = vi.hoisted(() => ({ callable: vi.fn() }));

vi.mock('./firebase', () => ({ functions: {} }));
vi.mock('firebase/functions', () => ({
  httpsCallable: () => callable,
}));

import { fetchImportedRecipe } from './importRecipeUrl';

const seriousEats = 'https://www.seriouseats.com/pickled-daikon-and-carrot-do-chua';

afterEach(() => {
  callable.mockReset();
  vi.unstubAllGlobals();
});

describe('fetchImportedRecipe', () => {
  it('imports through the dev server when the cloud function is blocked', async () => {
    callable.mockRejectedValue(new Error('import-blocked'));
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        jsonLd: JSON.stringify([{ '@type': 'Recipe', name: 'BLT Dip' }]),
        finalUrl: 'https://www.thekitchn.com/blt-dip-recipe-23786451',
        pageImages: [],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const recipe = await fetchImportedRecipe('https://www.thekitchn.com/blt-dip-recipe-23786451');

    expect(recipe.title).toBe('BLT Dip');
    expect(fetchMock).toHaveBeenCalled();
  });

  it('imports through the dev server when the cloud function is challenged', async () => {
    callable.mockRejectedValue(new Error('fetch-failed'));
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        jsonLd: JSON.stringify([{ '@type': 'Recipe', name: 'Đồ Chua' }]),
        finalUrl: seriousEats,
        pageImages: [],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const recipe = await fetchImportedRecipe(seriousEats);

    expect(recipe.title).toBe('Đồ Chua');
    expect(recipe.source).toBe(seriousEats);
    expect(fetchMock).toHaveBeenCalledWith('/api/import-recipe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: seriousEats }),
    });
  });

  it('does not use the dev server for other import errors', async () => {
    callable.mockRejectedValue(new Error('auth-required'));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchImportedRecipe(seriousEats)).rejects.toThrow('auth-required');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

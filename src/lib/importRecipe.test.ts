import { createRequire } from 'node:module';
import dns from 'node:dns';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readImportPayload } from './importRecipePayload';

const require = createRequire(import.meta.url);
const { importRecipeFromUrl } = require('../../functions/importRecipe.js') as {
  importRecipeFromUrl: (url: string) => Promise<{ blocks: unknown[]; finalUrl: string }>;
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mockLookup(addresses: Record<string, string>) {
  vi.spyOn(dns.promises, 'lookup').mockImplementation((async (hostname: string) => {
    const address = addresses[String(hostname)] ?? '1.1.1.1';
    return [{ address, family: 4 }];
  }) as unknown as typeof dns.promises.lookup);
}

function mockFetch(
  handler: (url: string) => { status: number; location?: string; body?: string }
) {
  vi.stubGlobal('fetch', async (url: string) => {
    const result = handler(String(url));
    const payload = new TextEncoder().encode(result.body ?? '');
    let sent = false;
    return {
      status: result.status,
      ok: result.status >= 200 && result.status < 300,
      headers: new Headers(result.location ? { location: result.location } : {}),
      body: {
        async cancel() {},
        getReader() {
          return {
            async read() {
              if (sent) return { done: true, value: undefined };
              sent = true;
              return { done: false, value: payload };
            },
            async cancel() {},
          };
        },
      },
    };
  });
}

describe('readImportPayload', () => {
  it('keeps schema.org @type fields through the callable decoder', () => {
    const { decode } = require('../../functions/node_modules/firebase-functions/lib/common/providers/https.js') as {
      decode: (data: unknown) => unknown;
    };
    const payload = {
      jsonLd: JSON.stringify([{ '@type': 'Recipe', name: 'Soup' }]),
      finalUrl: 'https://example.com/soup',
    };

    expect(() => decode({ blocks: [{ '@type': 'Recipe' }], finalUrl: payload.finalUrl })).toThrow(
      /decoded from JSON/
    );

    const decoded = readImportPayload(decode(payload));
    expect(decoded.finalUrl).toBe(payload.finalUrl);
    expect(decoded.blocks).toEqual([{ '@type': 'Recipe', name: 'Soup' }]);
  });
});

describe('importRecipeFromUrl', () => {
  it('returns JSON-LD blocks and the final URL', async () => {
    mockLookup({});
    mockFetch(() => ({
      status: 200,
      body: '<script type="application/ld+json">{"@type":"Recipe","name":"Soup"}</script>',
    }));

    const result = await importRecipeFromUrl('https://example.com/soup');
    expect(result.finalUrl).toBe('https://example.com/soup');
    expect(result.blocks).toEqual([{ '@type': 'Recipe', name: 'Soup' }]);
  });

  it('follows a redirect and re-checks the next host', async () => {
    mockLookup({ 'redirect.example': '1.1.1.1', 'recipes.example': '8.8.8.8' });
    const seen: string[] = [];
    mockFetch((url) => {
      seen.push(url);
      if (url.startsWith('https://redirect.example')) {
        return { status: 302, location: 'https://recipes.example/chili' };
      }
      return {
        status: 200,
        body: '<script type="application/ld+json">{"@type":"Recipe","name":"Chili"}</script>',
      };
    });

    const result = await importRecipeFromUrl('https://redirect.example/start');
    expect(seen).toEqual(['https://redirect.example/start', 'https://recipes.example/chili']);
    expect(result.finalUrl).toBe('https://recipes.example/chili');
    expect(result.blocks).toEqual([{ '@type': 'Recipe', name: 'Chili' }]);
  });

  it('refuses a host that resolves to a private address', async () => {
    mockLookup({ 'evil.test': '10.0.0.8' });
    mockFetch(() => ({ status: 200, body: '<html></html>' }));

    await expect(importRecipeFromUrl('https://evil.test/secret')).rejects.toMatchObject({
      code: 'blocked-host',
    });
  });

  it('refuses a redirect onto a loopback address before fetching it', async () => {
    mockLookup({});
    const seen: string[] = [];
    mockFetch((url) => {
      seen.push(url);
      return { status: 302, location: 'http://127.0.0.1/latest' };
    });

    await expect(importRecipeFromUrl('https://example.com/jump')).rejects.toMatchObject({
      name: 'ImportError',
      code: 'blocked-host',
    });
    expect(seen).toEqual(['https://example.com/jump']);
  });

  it('reports a page with no JSON-LD', async () => {
    mockLookup({});
    mockFetch(() => ({ status: 200, body: '<html><p>No recipe here</p></html>' }));

    await expect(importRecipeFromUrl('https://example.com/plain')).rejects.toMatchObject({
      code: 'no-jsonld',
    });
  });
});

import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import dns from 'node:dns';
import https from 'node:https';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readImportPayload } from './importRecipePayload';

const require = createRequire(import.meta.url);
const { importRecipeFromUrl, pinnedLookup } = require('../../functions/importRecipe.js') as {
  importRecipeFromUrl: (
    url: string,
    options?: {
      request?: (
        href: string,
        records: Array<{ address: string; family: number }>
      ) => Promise<{
        status: number;
        location?: string;
        body: string;
        headers?: Record<string, string>;
      }>;
    }
  ) => Promise<{ blocks: unknown[]; finalUrl: string }>;
  pinnedLookup: (
    records: Array<{ address: string; family: number }>
  ) => (
    hostname: string,
    options: unknown,
    cb?: (err: Error | null, address: unknown, family?: number) => void
  ) => void;
};

afterEach(() => {
  vi.restoreAllMocks();
});

function mockLookup(addresses: Record<string, string>) {
  vi.spyOn(dns.promises, 'lookup').mockImplementation((async (hostname: string) => {
    const address = addresses[String(hostname)] ?? '1.1.1.1';
    return [{ address, family: 4 }];
  }) as unknown as typeof dns.promises.lookup);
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

describe('pinnedLookup', () => {
  it('returns the already-validated records for both single and all-address lookups', () => {
    const records = [{ address: '1.1.1.1', family: 4 }];
    const lookup = pinnedLookup(records);

    let single: unknown[] = [];
    lookup('example.com', {}, (err, address, family) => {
      single = [err, address, family];
    });
    expect(single).toEqual([null, '1.1.1.1', 4]);

    let all: unknown[] = [];
    lookup('example.com', { all: true }, (err, list) => {
      all = [err, list];
    });
    expect(all).toEqual([null, records]);
  });

  it('dials IPv4 when DNS lists IPv6 first', () => {
    const records = [
      { address: '2606:4700:7::1d8', family: 6 },
      { address: '172.66.1.220', family: 4 },
    ];
    const lookup = pinnedLookup(records);

    let single: unknown[] = [];
    lookup('www.seriouseats.com', {}, (err, address, family) => {
      single = [err, address, family];
    });
    expect(single).toEqual([null, '172.66.1.220', 4]);

    let all: unknown[] = [];
    lookup('www.seriouseats.com', { all: true }, (err, list) => {
      all = [err, list];
    });
    expect(all).toEqual([null, [{ address: '172.66.1.220', family: 4 }]]);
  });
});

describe('importRecipeFromUrl', () => {
  it('returns JSON-LD blocks and the final URL', async () => {
    mockLookup({});
    const result = await importRecipeFromUrl('https://example.com/soup', {
      request: async () => ({
        status: 200,
        body: '<script type="application/ld+json">{"@type":"Recipe","name":"Soup"}</script>',
      }),
    });
    expect(result.finalUrl).toBe('https://example.com/soup');
    expect(result.blocks).toEqual([{ '@type': 'Recipe', name: 'Soup' }]);
  });

  it('follows a redirect and re-checks the next host', async () => {
    mockLookup({ 'redirect.example': '1.1.1.1', 'recipes.example': '8.8.8.8' });
    const seen: Array<{ href: string; address: string }> = [];
    const result = await importRecipeFromUrl('https://redirect.example/start', {
      request: async (href, records) => {
        seen.push({ href, address: records[0].address });
        if (href.startsWith('https://redirect.example')) {
          return { status: 302, location: 'https://recipes.example/chili', body: '' };
        }
        return {
          status: 200,
          body: '<script type="application/ld+json">{"@type":"Recipe","name":"Chili"}</script>',
        };
      },
    });

    expect(seen).toEqual([
      { href: 'https://redirect.example/start', address: '1.1.1.1' },
      { href: 'https://recipes.example/chili', address: '8.8.8.8' },
    ]);
    expect(result.finalUrl).toBe('https://recipes.example/chili');
    expect(result.blocks).toEqual([{ '@type': 'Recipe', name: 'Chili' }]);
  });

  it('refuses a host that resolves to a private address', async () => {
    mockLookup({ 'evil.test': '10.0.0.8' });

    await expect(
      importRecipeFromUrl('https://evil.test/secret', {
        request: async () => ({ status: 200, body: '<html></html>' }),
      })
    ).rejects.toMatchObject({
      code: 'blocked-host',
    });
  });

  it('refuses a redirect onto a loopback address before fetching it', async () => {
    mockLookup({});
    const seen: string[] = [];

    await expect(
      importRecipeFromUrl('https://example.com/jump', {
        request: async (href) => {
          seen.push(href);
          return { status: 302, location: 'http://127.0.0.1/latest', body: '' };
        },
      })
    ).rejects.toMatchObject({
      name: 'ImportError',
      code: 'blocked-host',
    });
    expect(seen).toEqual(['https://example.com/jump']);
  });

  it('opens https imports with a browser-like TLS handshake', async () => {
    mockLookup({});
    const seen: Array<Record<string, unknown>> = [];
    vi.spyOn(https, 'request').mockImplementation(((...args: unknown[]) => {
      const options = args[1] as Record<string, unknown>;
      const callback = args[2] as (res: EventEmitter) => void;
      seen.push(options);
      const res = new EventEmitter() as EventEmitter & {
        statusCode: number;
        headers: Record<string, string>;
        resume: () => void;
      };
      res.statusCode = 200;
      res.headers = {};
      res.resume = () => {};
      const req = new EventEmitter() as EventEmitter & { destroy: () => void; end: () => void };
      req.destroy = () => {};
      req.end = () => {
        callback(res);
        queueMicrotask(() => {
          res.emit(
            'data',
            Buffer.from('<script type="application/ld+json">{"@type":"Recipe","name":"Soup"}</script>')
          );
          res.emit('end');
        });
      };
      return req;
    }) as typeof https.request);

    const result = await importRecipeFromUrl('https://example.com/soup');

    expect(result.blocks).toEqual([{ '@type': 'Recipe', name: 'Soup' }]);
    expect(String(seen[0]?.ciphers).startsWith('TLS_AES_128_GCM_SHA256')).toBe(true);
    expect(seen[0]?.ecdhCurve).toBe('X25519:prime256v1:secp384r1');
    expect(String(seen[0]?.sigalgs)).toContain('ecdsa_secp256r1_sha256');
  });

  it('reports a site that refuses the fetch', async () => {
    mockLookup({});

    await expect(
      importRecipeFromUrl('https://www.thekitchn.com/blt-dip', {
        request: async () => ({ status: 403, body: '' }),
      })
    ).rejects.toMatchObject({ code: 'import-blocked' });
  });

  it('reports a challenge page as a blocked import', async () => {
    mockLookup({});

    await expect(
      importRecipeFromUrl('https://www.seriouseats.com/pickled-daikon', {
        request: async () => ({
          status: 503,
          headers: { 'cf-mitigated': 'challenge' },
          body: '',
        }),
      })
    ).rejects.toMatchObject({ code: 'import-blocked' });
  });

  it('reports other HTTP failures as a failed fetch', async () => {
    mockLookup({});

    await expect(
      importRecipeFromUrl('https://example.com/soup', {
        request: async () => ({ status: 500, body: '' }),
      })
    ).rejects.toMatchObject({ code: 'fetch-failed' });
  });

  it('reports a page with no JSON-LD', async () => {
    mockLookup({});

    await expect(
      importRecipeFromUrl('https://example.com/plain', {
        request: async () => ({ status: 200, body: '<html><p>No recipe here</p></html>' }),
      })
    ).rejects.toMatchObject({
      code: 'no-jsonld',
    });
  });
});

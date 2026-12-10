import { createRequire } from 'node:module';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

const require = createRequire(import.meta.url);
const { importRecipeFromUrl, ImportError } = require('./functions/importRecipe.js') as {
  importRecipeFromUrl: (url: unknown) => Promise<{
    blocks: unknown[];
    finalUrl: string;
    pageImages: string[];
  }>;
  ImportError: new (code: string, detail?: string) => Error & { code?: string };
};

const MAX_BODY = 4096;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('invalid-url'), { code: 'invalid-url' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  if (res.writableEnded) return;
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
}

function statusForCode(code: string): number {
  if (code === 'invalid-url' || code === 'blocked-host') return 400;
  if (code === 'import-blocked') return 403;
  if (code === 'no-jsonld') return 404;
  return 502;
}

/**
 * Local imports fetch from this machine. Cloudflare challenges the Cloud
 * Function's Google IP, and this dev server is on a network that is allowed.
 */
export function importRecipeDevPlugin(): Plugin {
  return {
    name: 'import-recipe-dev',
    configureServer(server) {
      server.middlewares.use('/api/import-recipe', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        void (async () => {
          try {
            const raw = await readBody(req);
            const body = raw ? (JSON.parse(raw) as { url?: unknown }) : {};
            const imported = await importRecipeFromUrl(body.url);
            sendJson(res, 200, {
              jsonLd: JSON.stringify(imported.blocks),
              finalUrl: imported.finalUrl,
              pageImages: imported.pageImages,
            });
          } catch (error) {
            const code = error instanceof ImportError && error.code ? error.code : 'fetch-failed';
            sendJson(res, statusForCode(code), { error: code });
          }
        })();
      });
    },
  };
}

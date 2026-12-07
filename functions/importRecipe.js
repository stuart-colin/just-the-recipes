const dns = require('node:dns').promises;
const net = require('node:net');

const { checkRecipeUrl, isBlockedIp } = require('./safeUrl');
const { extractJsonLd } = require('./extractJsonLd');
const { extractPageImageUrls } = require('./extractPageImages');

const MAX_REDIRECTS = 3;
const MAX_BYTES = Math.floor(1.5 * 1024 * 1024);
const TIMEOUT_MS = 8000;

class ImportError extends Error {
  /**
   * @param {'invalid-url' | 'blocked-host' | 'fetch-failed' | 'no-jsonld'} code
   */
  constructor(code) {
    super(code);
    this.name = 'ImportError';
    this.code = code;
  }
}

/**
 * @param {string} hostname
 */
async function assertPublicDns(hostname) {
  if (net.isIP(hostname)) return;

  let records;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new ImportError('fetch-failed');
  }

  if (!records.length || records.some((record) => isBlockedIp(record.address))) {
    throw new ImportError('blocked-host');
  }
}

/**
 * @param {Response} response
 */
async function readLimited(response) {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BYTES) {
    throw new ImportError('fetch-failed');
  }

  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text) > MAX_BYTES) throw new ImportError('fetch-failed');
    return text;
  }

  const reader = response.body.getReader();
  /** @type {Buffer[]} */
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > MAX_BYTES) {
      await reader.cancel();
      throw new ImportError('fetch-failed');
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Fetch a public page and return its JSON-LD blocks. HTML is not returned.
 * @param {unknown} rawUrl
 * @returns {Promise<{ blocks: unknown[], finalUrl: string, pageImages: string[] }>}
 */
async function importRecipeFromUrl(rawUrl) {
  let current = typeof rawUrl === 'string' ? rawUrl.trim() : '';

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const checked = checkRecipeUrl(current);
    if (!checked.ok) throw new ImportError(checked.code);
    await assertPublicDns(checked.hostname);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    /** @type {Response} */
    let response;
    try {
      response = await fetch(checked.href, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'JustTheRecipes/1.0 (recipe import)',
        },
      });
    } catch {
      throw new ImportError('fetch-failed');
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) throw new ImportError('fetch-failed');
      current = new URL(location, checked.href).href;
      // Drain the redirect body so the connection can be reused.
      await response.body?.cancel().catch(() => {});
      continue;
    }

    if (!response.ok) throw new ImportError('fetch-failed');

    const html = await readLimited(response);
    const blocks = extractJsonLd(html);
    if (!blocks.length) throw new ImportError('no-jsonld');
    return { blocks, finalUrl: checked.href, pageImages: extractPageImageUrls(html) };
  }

  throw new ImportError('fetch-failed');
}

module.exports = { importRecipeFromUrl, ImportError };

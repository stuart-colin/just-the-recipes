const dns = require('node:dns').promises;
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const zlib = require('node:zlib');

const { checkRecipeUrl, isBlockedIp } = require('./safeUrl');
const { extractJsonLd } = require('./extractJsonLd');
const { extractPageImageUrls } = require('./extractPageImages');

const MAX_REDIRECTS = 3;
const MAX_BYTES = Math.floor(1.5 * 1024 * 1024);
const TIMEOUT_MS = 8000;

// Cloudflare blocks Node's default ClientHello, so sites such as Serious Eats
// return a 403 challenge instead of the page. This cipher, curve, and
// signature order is accepted, and TLS 1.2 is still offered for older hosts.
const DOCUMENT_TLS = {
  ciphers: [
    'TLS_AES_128_GCM_SHA256',
    'TLS_AES_256_GCM_SHA384',
    'TLS_CHACHA20_POLY1305_SHA256',
    'ECDHE-ECDSA-AES128-GCM-SHA256',
    'ECDHE-RSA-AES128-GCM-SHA256',
    'ECDHE-ECDSA-AES256-GCM-SHA384',
    'ECDHE-RSA-AES256-GCM-SHA384',
    'ECDHE-ECDSA-CHACHA20-POLY1305',
    'ECDHE-RSA-CHACHA20-POLY1305',
    'ECDHE-RSA-AES128-SHA',
    'ECDHE-RSA-AES256-SHA',
    'AES128-GCM-SHA256',
    'AES256-GCM-SHA384',
    'AES128-SHA',
    'AES256-SHA',
  ].join(':'),
  ecdhCurve: 'X25519:prime256v1:secp384r1',
  sigalgs: [
    'ecdsa_secp256r1_sha256',
    'rsa_pss_rsae_sha256',
    'rsa_pkcs1_sha256',
    'ecdsa_secp384r1_sha384',
    'rsa_pss_rsae_sha384',
    'rsa_pkcs1_sha384',
    'rsa_pss_rsae_sha512',
    'rsa_pkcs1_sha512',
  ].join(':'),
};

class ImportError extends Error {
  /**
   * @param {'invalid-url' | 'blocked-host' | 'fetch-failed' | 'import-blocked' | 'no-jsonld'} code
   */
  constructor(code, detail) {
    super(code);
    this.name = 'ImportError';
    this.code = code;
    if (detail) this.detail = String(detail);
  }
}

/**
 * Resolve a hostname once and verify every returned address is public.
 * @param {string} hostname
 * @returns {Promise<Array<{ address: string, family: number }>>}
 */
async function resolvePublicAddresses(hostname) {
  const ipVersion = net.isIP(hostname);
  if (ipVersion) {
    if (isBlockedIp(hostname)) throw new ImportError('blocked-host');
    return [{ address: hostname, family: ipVersion }];
  }

  let records;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new ImportError('fetch-failed');
  }

  if (!records.length || records.some((record) => isBlockedIp(record.address))) {
    throw new ImportError('blocked-host');
  }
  return records;
}

/**
 * Cloud Functions has no IPv6 route. Cloudflare lists AAAA first, and pinning
 * that address makes the dial time out. Use IPv4 when the host has one.
 * @param {Array<{ address: string, family: number }>} records
 */
function dialRecords(records) {
  const ipv4 = records.filter((record) => record.family === 4);
  return ipv4.length > 0 ? ipv4 : records;
}

/**
 * Custom lookup passed to http/https.request so the socket dials the exact
 * validated address instead of doing a second DNS lookup (prevents DNS rebinding).
 * @param {Array<{ address: string, family: number }>} records
 */
function pinnedLookup(records) {
  const chosen = dialRecords(records);
  return (_hostname, options, callback) => {
    const cb = typeof options === 'function' ? options : callback;
    if (options && typeof options === 'object' && options.all) {
      cb(null, chosen);
      return;
    }
    cb(null, chosen[0].address, chosen[0].family);
  };
}

/**
 * Perform a single HTTP(S) GET pinned to already-validated DNS records, with
 * one timeout covering both headers and body download plus a strict byte cap.
 * @param {string} href
 * @param {Array<{ address: string, family: number }>} records
 * @returns {Promise<{ status: number, location?: string, body: string }>}
 */
function requestPinned(href, records) {
  return new Promise((resolve, reject) => {
    const url = new URL(href);
    const transport = url.protocol === 'https:' ? https : http;
    let settled = false;
    let responseStream = null;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      req.destroy();
      if (responseStream) responseStream.destroy();
      reject(err instanceof ImportError ? err : new ImportError('fetch-failed'));
    };

    const req = transport.request(
      url,
      {
        method: 'GET',
        lookup: pinnedLookup(records),
        autoSelectFamily: false,
        ...(url.protocol === 'https:' ? DOCUMENT_TLS : {}),
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Encoding': 'gzip, deflate, br',
          'User-Agent': 'JustTheRecipes/1.0 (recipe import)',
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        const location = typeof res.headers.location === 'string' ? res.headers.location : undefined;

        if (status >= 300 && status < 400) {
          res.resume();
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve({ status, location, body: '' });
          }
          return;
        }

        if (status < 200 || status >= 300) {
          res.resume();
          fail(errorForHttpStatus(status, res.headers));
          return;
        }

        const declared = Number(res.headers['content-length']);
        if (Number.isFinite(declared) && declared > MAX_BYTES) {
          res.resume();
          fail(new ImportError('fetch-failed'));
          return;
        }

        const encoding = String(res.headers['content-encoding'] || '').toLowerCase().trim();
        let stream = res;
        if (encoding === 'gzip' || encoding === 'x-gzip') {
          stream = res.pipe(zlib.createGunzip());
        } else if (encoding === 'deflate') {
          stream = res.pipe(zlib.createInflate());
        } else if (encoding === 'br') {
          stream = res.pipe(zlib.createBrotliDecompress());
        }
        responseStream = stream;

        /** @type {Buffer[]} */
        const chunks = [];
        let received = 0;

        stream.on('data', (chunk) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          received += buf.byteLength;
          if (received > MAX_BYTES) {
            fail(new ImportError('fetch-failed'));
            return;
          }
          chunks.push(buf);
        });

        stream.on('end', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve({ status, location, body: Buffer.concat(chunks).toString('utf8') });
        });

        stream.on('error', () => fail(new ImportError('fetch-failed')));
        res.on('error', () => fail(new ImportError('fetch-failed')));
      }
    );

    const timer = setTimeout(() => fail(new ImportError('fetch-failed')), TIMEOUT_MS);
    req.on('error', (error) => fail(new ImportError('fetch-failed', error && error.code)));
    req.end();
  });
}

/**
 * A 403, or a Cloudflare challenge on any status, means the site refused the
 * fetch. Other HTTP errors are a failed fetch.
 * @param {number} status
 * @param {Record<string, string | string[] | undefined> | undefined} headers
 */
function errorForHttpStatus(status, headers) {
  const mitigated = headers && typeof headers['cf-mitigated'] === 'string' ? headers['cf-mitigated'] : '';
  const detail = mitigated ? `status ${status} ${mitigated}` : `status ${status}`;
  const blocked = status === 403 || mitigated.length > 0;
  return new ImportError(blocked ? 'import-blocked' : 'fetch-failed', detail);
}

/**
 * Fetch a public page and return its JSON-LD blocks. HTML is not returned.
 * @param {unknown} rawUrl
 * @param {{ request?: typeof requestPinned }} [options]
 * @returns {Promise<{ blocks: unknown[], finalUrl: string, pageImages: string[] }>}
 */
async function importRecipeFromUrl(rawUrl, options = {}) {
  const send = options.request || requestPinned;
  let current = typeof rawUrl === 'string' ? rawUrl.trim() : '';

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const checked = checkRecipeUrl(current);
    if (!checked.ok) throw new ImportError(checked.code);
    const records = await resolvePublicAddresses(checked.hostname);

    const response = await send(checked.href, records);

    if (response.status >= 300 && response.status < 400) {
      if (!response.location || hop === MAX_REDIRECTS) throw new ImportError('fetch-failed');
      current = new URL(response.location, checked.href).href;
      continue;
    }

    if (response.status < 200 || response.status >= 300) {
      throw errorForHttpStatus(response.status, response.headers);
    }

    const html = response.body;
    const blocks = extractJsonLd(html);
    if (!blocks.length) throw new ImportError('no-jsonld');
    return { blocks, finalUrl: checked.href, pageImages: extractPageImageUrls(html) };
  }

  throw new ImportError('fetch-failed');
}

module.exports = { importRecipeFromUrl, ImportError, resolvePublicAddresses, pinnedLookup };

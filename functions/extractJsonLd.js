const MAX_BLOCKS = 10;
const MAX_BLOCK_CHARS = 100_000;

const SCRIPT_RE =
  /<script\b[^>]*?\btype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi;

/**
 * @param {string} raw
 */
function unwrapJsonLd(raw) {
  return raw
    .replace(/^\s*<!--/, '')
    .replace(/-->\s*$/, '')
    .replace(/^\s*<!\[CDATA\[/, '')
    .replace(/\]\]>\s*$/, '')
    .trim();
}

/**
 * Pull parsed JSON-LD values out of HTML. Invalid blocks are skipped.
 * @param {string} html
 * @returns {unknown[]}
 */
function extractJsonLd(html) {
  if (typeof html !== 'string' || !html) return [];
  const blocks = [];
  for (const match of html.matchAll(SCRIPT_RE)) {
    if (blocks.length >= MAX_BLOCKS) break;
    const raw = unwrapJsonLd(match[1] ?? '');
    if (!raw || raw.length > MAX_BLOCK_CHARS) continue;
    try {
      blocks.push(JSON.parse(raw));
    } catch {
      // A broken block should not hide a later valid recipe.
    }
  }
  return blocks;
}

module.exports = { extractJsonLd };

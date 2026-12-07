const MAX_IMAGES = 40;

const IMG_TAG = /<img\b[^>]*>/gi;
const ATTR = (name) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');

/**
 * @param {string} value
 */
function decodeEntities(value) {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

/**
 * @param {string} srcset
 */
function bestSrcsetUrl(srcset) {
  let bestUrl = '';
  let bestWidth = -1;
  for (const part of srcset.split(',')) {
    const bits = part.trim().split(/\s+/);
    const url = bits[0];
    if (!url) continue;
    const widthMatch = (bits[1] || '').match(/(\d+)w/i);
    const width = widthMatch ? Number(widthMatch[1]) : 0;
    if (!bestUrl || width > bestWidth) {
      bestUrl = url;
      bestWidth = width;
    }
  }
  return bestUrl;
}

/**
 * @param {string} tag
 * @param {string} name
 */
function attr(tag, name) {
  const match = tag.match(ATTR(name));
  const value = match?.[1] ?? match?.[2] ?? '';
  return value ? decodeEntities(value) : '';
}

/**
 * @param {string} url
 */
function isLikelyPhoto(url) {
  if (!/^https?:\/\//i.test(url)) return false;
  if (/\.(?:svg|gif|ico)(?:$|\?)/i.test(url)) return false;
  if (/logo|icon|avatar|sprite|badge|profile|favicon/i.test(url)) return false;
  return true;
}

/**
 * Largest photo URL from each img tag. Skips logos, icons, and data URIs.
 * @param {string} html
 * @returns {string[]}
 */
function extractPageImageUrls(html) {
  if (typeof html !== 'string' || !html) return [];
  const urls = [];
  const seen = new Set();
  for (const match of html.matchAll(IMG_TAG)) {
    if (urls.length >= MAX_IMAGES) break;
    const tag = match[0];
    const srcset = attr(tag, 'data-lazy-srcset') || attr(tag, 'data-srcset') || attr(tag, 'srcset');
    const raw =
      (srcset && bestSrcsetUrl(srcset)) ||
      attr(tag, 'data-lazy-src') ||
      attr(tag, 'data-src') ||
      attr(tag, 'src');
    if (!raw || seen.has(raw) || !isLikelyPhoto(raw)) continue;
    seen.add(raw);
    urls.push(raw);
  }
  return urls;
}

module.exports = { extractPageImageUrls };

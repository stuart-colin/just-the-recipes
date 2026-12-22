/**
 * Pure helpers for the shareOg function: share path parsing, link-preview
 * metadata, and injecting that metadata into the app's index.html.
 */

const SHARE_CODE_PATTERN = /^[a-hjkmnp-z2-9]{7}$/;

const PREVIEW_TAG_PATTERNS = [
  /<title>[\s\S]*?<\/title>\s*/gi,
  /<meta\s+name=["']description["'][^>]*>\s*/gi,
  /<meta\s+(?:property|name)=["'](?:og|twitter):[^"']*["'][^>]*>\s*/gi,
  /<link\s+rel=["']canonical["'][^>]*>\s*/gi,
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Same rules as slugify in src/lib/utils.ts, so canonical names match the app's links. */
function slugify(text) {
  if (!text) return '';
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

function shareNameSegment(title, fallback = 'cookbook') {
  return slugify(title) || fallback;
}

/**
 * Parses /s/:name/:code, /s/:name/:code/:slug, and /r/:name/:code.
 * The name segment is cosmetic.
 */
function parseSharePath(pathname) {
  const parts = String(pathname || '')
    .split('/')
    .filter(Boolean);
  if (parts[0] === 'r') {
    if (parts.length !== 3) return null;
    const code = parts[2];
    if (!SHARE_CODE_PATTERN.test(code)) return null;
    return { kind: 'recipe', code, slug: null };
  }
  if (parts[0] !== 's' || parts.length < 3 || parts.length > 4) return null;
  const code = parts[2];
  if (!SHARE_CODE_PATTERN.test(code)) return null;
  let slug = null;
  if (parts[3]) {
    try {
      slug = decodeURIComponent(parts[3]);
    } catch {
      return null;
    }
  }
  return { kind: 'cookbook', code, slug };
}

function cookbookShareUrl(siteOrigin, book, code) {
  return `${siteOrigin}/s/${shareNameSegment(book.title)}/${code}`;
}

function recipeShareUrl(siteOrigin, book, code, slug) {
  return `${cookbookShareUrl(siteOrigin, book, code)}/${encodeURIComponent(slug)}`;
}

function soloRecipeShareUrl(siteOrigin, recipe, code) {
  return `${siteOrigin}/r/${shareNameSegment(recipe.title || recipe.name, 'recipe')}/${code}`;
}

function joinParts(parts, sep = ' · ') {
  return parts.filter(Boolean).join(sep);
}

function truncate(text) {
  return text.length > 200 ? `${text.slice(0, 197).trim()}…` : text;
}

function buildRecipeTitle(recipe, book) {
  const recipeTitle = recipe.title || recipe.name || 'Shared recipe';
  if (!book) return `${recipeTitle} | Just the Recipes`;
  const bookTitle = book.title || 'Shared cookbook';
  return `${recipeTitle} · ${bookTitle} | Just the Recipes`;
}

function buildRecipeDescription(recipe, book) {
  const bits = [];
  if (recipe.description) bits.push(String(recipe.description).trim());
  if (recipe.author) bits.push(`By ${recipe.author}`);
  if (recipe.total_time) bits.push(`${recipe.total_time} total`);
  else {
    if (recipe.prep_time) bits.push(`${recipe.prep_time} prep`);
    if (recipe.cook_time) bits.push(`${recipe.cook_time} cook`);
  }
  if (Array.isArray(recipe.categories) && recipe.categories.length) {
    bits.push(recipe.categories.slice(0, 3).join(', '));
  }
  if (book?.title) bits.push(`From ${book.title}`);
  bits.push('Just the Recipes');
  return truncate(joinParts(bits));
}

function buildCookbookTitle(book) {
  return `${book.title || 'Shared cookbook'} | Just the Recipes`;
}

function buildCookbookDescription(book) {
  const bits = [];
  if (book.description) bits.push(String(book.description).trim());
  bits.push('A shared cookbook on Just the Recipes — open the link to browse recipes.');
  return truncate(joinParts(bits, ' '));
}

function renderPreviewTags(meta) {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const image = escapeHtml(meta.image);
  const url = escapeHtml(meta.url);
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="Just the Recipes" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ].join('\n    ');
}

/**
 * Returns the app shell with its preview tags replaced by the share's. Browsers
 * run the app as usual; link-preview bots read the tags.
 */
function injectPreviewTags(shellHtml, meta) {
  let html = String(shellHtml);
  for (const pattern of PREVIEW_TAG_PATTERNS) html = html.replace(pattern, '');
  const tags = renderPreviewTags(meta);
  // A function replacement keeps "$" in titles from being read as a substitution pattern.
  return html.replace(/<\/head>/i, () => `    ${tags}\n  </head>`);
}

/** Used only when the app shell can't be fetched: a plain page with no redirect. */
function renderFallbackHtml(meta, siteOrigin) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  ${renderPreviewTags(meta)}
</head>
<body>
  <p>${escapeHtml(meta.title)}</p>
  <p>${escapeHtml(meta.description)}</p>
  <p><a href="${escapeHtml(siteOrigin)}">Open Just the Recipes</a></p>
</body>
</html>`;
}

module.exports = {
  escapeHtml,
  slugify,
  parseSharePath,
  cookbookShareUrl,
  recipeShareUrl,
  soloRecipeShareUrl,
  buildRecipeTitle,
  buildRecipeDescription,
  buildCookbookTitle,
  buildCookbookDescription,
  injectPreviewTags,
  renderFallbackHtml,
};

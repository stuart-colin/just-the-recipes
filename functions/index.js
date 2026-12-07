/**
 * Cloud Functions for Just the Recipes.
 * shareOg: Hosting rewrites /s/** here. Browsers get the SPA shell; bots get OG HTML.
 * importRecipeUrl: signed-in callable that returns schema.org JSON-LD from a public recipe page.
 */
const { onRequest, onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { importRecipeFromUrl, ImportError } = require('./importRecipe');

initializeApp();
const db = getFirestore();

const SITE_ORIGIN = 'https://just-the-recipes.web.app';
const DEFAULT_IMAGE = `${SITE_ORIGIN}/favicon.svg`;

const BOT_UA =
  /bot|crawl|slurp|spider|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegram|preview|embedly|quora link preview|pinterest|redditbot|applebot|bingbot|yandex|duckduckbot|ia_archiver|skypeuripreview|vkshare|xing-contenttabreceiver/i;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseSharePath(pathname) {
  const parts = String(pathname || '')
    .split('/')
    .filter(Boolean);
  // Expect: s/:shareId  OR  s/:shareId/r/:slug
  if (parts[0] !== 's' || !parts[1]) return null;
  return {
    shareId: parts[1],
    slug: parts[2] === 'r' && parts[3] ? parts[3] : null,
  };
}

function joinParts(parts, sep = ' · ') {
  return parts.filter(Boolean).join(sep);
}

function buildRecipeTitle(recipe, book) {
  const recipeTitle = recipe.title || recipe.name || 'Shared recipe';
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
  if (book.title) bits.push(`From ${book.title}`);
  bits.push('Just the Recipes');

  const text = joinParts(bits);
  // Prefer ~80–160 chars when we have enough material; don't pad nonsense.
  return text.length > 200 ? `${text.slice(0, 197).trim()}…` : text;
}

function buildCookbookTitle(book) {
  return `${book.title || 'Shared cookbook'} | Just the Recipes`;
}

function buildCookbookDescription(book) {
  const bits = [];
  if (book.description) bits.push(String(book.description).trim());
  bits.push('A shared cookbook on Just the Recipes — open the link to browse recipes.');
  const text = joinParts(bits, ' ');
  return text.length > 200 ? `${text.slice(0, 197).trim()}…` : text;
}

async function loadRecipeDoc(bookRef, slug) {
  const byId = await bookRef.collection('recipes').doc(slug).get();
  if (byId.exists) return byId.data();
  const bySlug = await bookRef.collection('recipes').where('slug', '==', slug).limit(1).get();
  if (bySlug.empty) return null;
  return bySlug.docs[0].data();
}

async function loadShareMeta({ shareId, slug }) {
  const books = await db
    .collection('cookbooks')
    .where('shareId', '==', shareId)
    .where('visibility', '==', 'unlisted')
    .limit(1)
    .get();

  if (books.empty) {
    return {
      status: 404,
      title: 'Shared cookbook unavailable | Just the Recipes',
      description: 'This shared cookbook is private or no longer available on Just the Recipes.',
      image: DEFAULT_IMAGE,
      url: `${SITE_ORIGIN}/s/${encodeURIComponent(shareId)}`,
    };
  }

  const bookDoc = books.docs[0];
  const book = bookDoc.data();
  const cookbookUrl = `${SITE_ORIGIN}/s/${encodeURIComponent(shareId)}`;

  if (!slug) {
    return {
      status: 200,
      title: buildCookbookTitle(book),
      description: buildCookbookDescription(book),
      image: book.coverImage || DEFAULT_IMAGE,
      url: cookbookUrl,
    };
  }

  const recipe = await loadRecipeDoc(bookDoc.ref, slug);
  if (!recipe) {
    return {
      status: 404,
      title: 'Recipe unavailable | Just the Recipes',
      description: `Could not find that recipe in ${book.title || 'this cookbook'}.`,
      image: DEFAULT_IMAGE,
      url: `${cookbookUrl}/r/${encodeURIComponent(slug)}`,
    };
  }

  return {
    status: 200,
    title: buildRecipeTitle(recipe, book),
    description: buildRecipeDescription(recipe, book),
    image: recipe.images?.main || book.coverImage || DEFAULT_IMAGE,
    url: `${cookbookUrl}/r/${encodeURIComponent(slug)}`,
  };
}

function renderOgHtml(meta, isBot) {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const image = escapeHtml(meta.image);
  const url = escapeHtml(meta.url);

  // For real browsers: embed a JS redirect so React Router takes over.
  // Bots don't execute JS so they read the OG tags instead.
  const browserRedirect = isBot
    ? ''
    : `<script>window.location.replace(${JSON.stringify(meta.url)});</script>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Just the Recipes" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${image}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${image}" />
  ${browserRedirect}
</head>
<body>
  <p>${title}</p>
  <p>${description}</p>
  <p><a href="${url}">Open in Just the Recipes</a></p>
</body>
</html>`;
}

const IMPORT_ERROR_STATUS = {
  'invalid-url': 'invalid-argument',
  'blocked-host': 'invalid-argument',
  'fetch-failed': 'unavailable',
  'no-jsonld': 'not-found',
};

exports.importRecipeUrl = onCall(
  {
    region: 'us-central1',
    invoker: 'public',
    enforceAppCheck: true,
    timeoutSeconds: 60,
    memory: '256MiB',
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'auth-required');
    }

    try {
      const imported = await importRecipeFromUrl(request.data?.url);
      // Callable responses treat @type as a reserved marker, and schema.org
      // nodes are full of @type. A string keeps those fields intact.
      return {
        jsonLd: JSON.stringify(imported.blocks),
        finalUrl: imported.finalUrl,
        pageImages: imported.pageImages,
      };
    } catch (err) {
      if (err instanceof ImportError) {
        throw new HttpsError(IMPORT_ERROR_STATUS[err.code] || 'internal', err.code);
      }
      console.error('importRecipeUrl failed', err);
      throw new HttpsError('unavailable', 'fetch-failed');
    }
  }
);

exports.shareOg = onRequest(
  {
    region: 'us-central1',
    cors: false,
    invoker: 'public',
  },
  async (req, res) => {
    const ua = req.get('user-agent') || '';
    const isBot = BOT_UA.test(ua);

    const parsed = parseSharePath(req.path);
    if (!parsed) {
      res.status(404).type('html').send(renderOgHtml({
        title: 'Not found',
        description: 'Missing share link.',
        image: DEFAULT_IMAGE,
        url: SITE_ORIGIN,
      }, isBot));
      return;
    }

    try {
      const meta = await loadShareMeta(parsed);
      // Bots get a longer cache; browsers get short cache (they JS-redirect instantly anyway)
      res.set('Cache-Control', isBot ? 'public, max-age=300' : 'public, max-age=10');
      res.status(meta.status).type('html').send(renderOgHtml(meta, isBot));
    } catch (err) {
      console.error('shareOg failed', err);
      res.status(500).type('html').send(renderOgHtml({
        title: 'Just the Recipes',
        description: 'Something went wrong loading this shared link.',
        image: DEFAULT_IMAGE,
        url: SITE_ORIGIN,
      }, isBot));
    }
  }
);

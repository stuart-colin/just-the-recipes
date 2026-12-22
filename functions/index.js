/**
 * Cloud Functions for Just the Recipes.
 * shareOg: Hosting rewrites /s/** and /r/** here. Everyone gets the app shell (index.html) with
 *   the share's link-preview tags, so bots see the preview and browsers run the app.
 * importRecipeUrl: signed-in callable that returns schema.org JSON-LD from a public recipe page.
 * submitFeedback: App Check callable that stores a bug, idea, or confusion note and emails it.
 */
const { onRequest, onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { importRecipeFromUrl, ImportError } = require('./importRecipe');
const {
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
} = require('./shareOg');

initializeApp();
const db = getFirestore();

const SITE_ORIGIN = 'https://just-the-recipes.web.app';
const DEFAULT_IMAGE = `${SITE_ORIGIN}/favicon.svg`;
const SHELL_URL = `${SITE_ORIGIN}/index.html`;
const SHELL_CACHE_MS = 60 * 1000;
const SHELL_FETCH_TIMEOUT_MS = 5000;

let shellCache = { html: null, fetchedAt: 0 };

/**
 * index.html is a static file, so Hosting serves it directly instead of
 * rewriting back to this function. Cached briefly so a new deploy's asset
 * hashes are picked up within a minute.
 */
async function loadAppShell() {
  if (shellCache.html && Date.now() - shellCache.fetchedAt < SHELL_CACHE_MS) {
    return shellCache.html;
  }
  const res = await fetch(SHELL_URL, { signal: AbortSignal.timeout(SHELL_FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`App shell fetch failed: ${res.status}`);
  const html = await res.text();
  shellCache = { html, fetchedAt: Date.now() };
  return html;
}

async function loadRecipeDoc(bookRef, book, cookbookId, slug) {
  const byId = await bookRef.collection('recipes').doc(slug).get();
  if (byId.exists) return byId.data();
  const bySlug = await bookRef.collection('recipes').where('slug', '==', slug).limit(1).get();
  if (!bySlug.empty) return bySlug.docs[0].data();

  const ownerId = book.ownerId;
  if (!ownerId) return null;
  const library = db.collection('users').doc(String(ownerId)).collection('recipes');
  const libraryById = await library.doc(slug).get();
  const inCookbook = (data) => Array.isArray(data?.cookbookIds) && data.cookbookIds.includes(cookbookId);
  if (libraryById.exists && inCookbook(libraryById.data())) return libraryById.data();
  const libraryBySlug = await library
    .where('cookbookIds', 'array-contains', cookbookId)
    .where('slug', '==', slug)
    .limit(1)
    .get();
  if (libraryBySlug.empty) return null;
  return libraryBySlug.docs[0].data();
}

async function loadSharedCookbook(code) {
  const share = await db.collection('shares').doc(code).get();
  const cookbookId = share.exists ? share.get('cookbookId') : null;
  if (!cookbookId) return null;
  const bookSnap = await db.collection('cookbooks').doc(String(cookbookId)).get();
  if (!bookSnap.exists) return null;
  const book = bookSnap.data();
  if (book.visibility !== 'unlisted' || book.shareId !== code) return null;
  return { ref: bookSnap.ref, book };
}

async function loadSoloRecipeMeta(code) {
  const share = await db.collection('recipeShares').doc(code).get();
  const ownerId = share.exists ? share.get('ownerId') : null;
  const recipeId = share.exists ? share.get('recipeId') : null;
  if (!ownerId || !recipeId) {
    return {
      status: 404,
      title: 'Shared recipe unavailable | Just the Recipes',
      description: 'This shared recipe is private or no longer available on Just the Recipes.',
      image: DEFAULT_IMAGE,
      url: SITE_ORIGIN,
    };
  }

  const recipeSnap = await db.collection('users').doc(String(ownerId)).collection('recipes').doc(String(recipeId)).get();
  const recipe = recipeSnap.exists ? recipeSnap.data() : null;
  if (!recipe || recipe.visibility !== 'unlisted' || recipe.shareId !== code) {
    return {
      status: 404,
      title: 'Shared recipe unavailable | Just the Recipes',
      description: 'This shared recipe is private or no longer available on Just the Recipes.',
      image: DEFAULT_IMAGE,
      url: SITE_ORIGIN,
    };
  }

  return {
    status: 200,
    title: buildRecipeTitle(recipe),
    description: buildRecipeDescription(recipe),
    image: recipe.images?.main || DEFAULT_IMAGE,
    url: soloRecipeShareUrl(SITE_ORIGIN, recipe, code),
  };
}

async function loadShareMeta({ kind, code, slug }) {
  if (kind === 'recipe') return loadSoloRecipeMeta(code);

  const shared = await loadSharedCookbook(code);
  if (!shared) {
    return {
      status: 404,
      title: 'Shared cookbook unavailable | Just the Recipes',
      description: 'This shared cookbook is private or no longer available on Just the Recipes.',
      image: DEFAULT_IMAGE,
      url: SITE_ORIGIN,
    };
  }

  const { ref, book } = shared;
  if (!slug) {
    return {
      status: 200,
      title: buildCookbookTitle(book),
      description: buildCookbookDescription(book),
      image: book.coverImage || DEFAULT_IMAGE,
      url: cookbookShareUrl(SITE_ORIGIN, book, code),
    };
  }

  const recipe = await loadRecipeDoc(ref, book, ref.id, slug);
  if (!recipe) {
    return {
      status: 404,
      title: 'Recipe unavailable | Just the Recipes',
      description: `Could not find that recipe in ${book.title || 'this cookbook'}.`,
      image: DEFAULT_IMAGE,
      url: cookbookShareUrl(SITE_ORIGIN, book, code),
    };
  }

  return {
    status: 200,
    title: buildRecipeTitle(recipe, book),
    description: buildRecipeDescription(recipe, book),
    image: recipe.images?.main || book.coverImage || DEFAULT_IMAGE,
    url: recipeShareUrl(SITE_ORIGIN, book, code, slug),
  };
}

const IMPORT_ERROR_STATUS = {
  'invalid-url': 'invalid-argument',
  'blocked-host': 'invalid-argument',
  'fetch-failed': 'unavailable',
  'import-blocked': 'failed-precondition',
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
        if (err.detail) console.error('importRecipeUrl', err.code, err.detail);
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
    maxInstances: 10,
  },
  async (req, res) => {
    const parsed = parseSharePath(req.path);
    let meta;
    try {
      meta = parsed
        ? await loadShareMeta(parsed)
        : {
            status: 404,
            title: 'Not found | Just the Recipes',
            description: 'That share link is not valid.',
            image: DEFAULT_IMAGE,
            url: SITE_ORIGIN,
          };
    } catch (err) {
      console.error('shareOg lookup failed', err);
      meta = {
        status: 500,
        title: 'Just the Recipes',
        description: 'Something went wrong loading this shared link.',
        image: DEFAULT_IMAGE,
        url: SITE_ORIGIN,
      };
    }

    let html;
    try {
      html = injectPreviewTags(await loadAppShell(), meta);
      const cacheControl = {
        200: 'public, max-age=60, s-maxage=300',
        404: 'public, max-age=60',
      };
      res.set('Cache-Control', cacheControl[meta.status] || 'no-store');
    } catch (err) {
      console.error('shareOg app shell unavailable', err);
      html = renderFallbackHtml(meta, SITE_ORIGIN);
      res.set('Cache-Control', 'no-store');
    }
    res.status(meta.status).type('html').send(html);
  }
);

const { submitFeedback } = require('./submitFeedback');
exports.submitFeedback = submitFeedback;

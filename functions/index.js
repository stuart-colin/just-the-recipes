/**
 * Share-link OG helper for crawlers.
 * Hosting rewrites /s/** here. Browsers get the SPA shell; bots get OG HTML.
 */
const { onRequest } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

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
      title: 'Shared cookbook unavailable',
      description: 'This shared cookbook is private or no longer available.',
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
      title: book.title || 'Shared cookbook',
      description: book.description || 'A shared cookbook on Just the Recipes.',
      image: book.coverImage || DEFAULT_IMAGE,
      url: cookbookUrl,
    };
  }

  const recipeSnap = await bookDoc.ref.collection('recipes').doc(slug).get();
  if (!recipeSnap.exists) {
    const bySlug = await bookDoc.ref.collection('recipes').where('slug', '==', slug).limit(1).get();
    if (bySlug.empty) {
      return {
        status: 404,
        title: 'Recipe unavailable',
        description: `Could not find that recipe in ${book.title || 'this cookbook'}.`,
        image: DEFAULT_IMAGE,
        url: `${cookbookUrl}/r/${encodeURIComponent(slug)}`,
      };
    }
    const recipe = bySlug.docs[0].data();
    return {
      status: 200,
      title: recipe.title || recipe.name || 'Shared recipe',
      description:
        recipe.description ||
        (recipe.author ? `By ${recipe.author} · ${book.title || 'Shared cookbook'}` : book.title || 'Shared recipe'),
      image: recipe.images?.main || book.coverImage || DEFAULT_IMAGE,
      url: `${cookbookUrl}/r/${encodeURIComponent(slug)}`,
    };
  }

  const recipe = recipeSnap.data();
  return {
    status: 200,
    title: recipe.title || recipe.name || 'Shared recipe',
    description:
      recipe.description ||
      (recipe.author ? `By ${recipe.author} · ${book.title || 'Shared cookbook'}` : book.title || 'Shared recipe'),
    image: recipe.images?.main || book.coverImage || DEFAULT_IMAGE,
    url: `${cookbookUrl}/r/${encodeURIComponent(slug)}`,
  };
}

function renderOgHtml(meta) {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const image = escapeHtml(meta.image);
  const url = escapeHtml(meta.url);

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
</head>
<body>
  <p>${title}</p>
  <p>${description}</p>
  <p><a href="${url}">Open in Just the Recipes</a></p>
</body>
</html>`;
}

exports.shareOg = onRequest(
  {
    region: 'us-central1',
    cors: false,
    invoker: 'public',
  },
  async (req, res) => {
    const ua = req.get('user-agent') || '';
    const isBot = BOT_UA.test(ua);

    // Real browsers: serve the SPA shell so React Router keeps /s/...
    if (!isBot) {
      try {
        const indexRes = await fetch(`${SITE_ORIGIN}/index.html`, {
          headers: { 'User-Agent': 'just-the-recipes-shareOg' },
          redirect: 'follow',
        });
        const html = await indexRes.text();
        res.set('Cache-Control', 'public, max-age=60');
        res.status(200).type('html').send(html);
      } catch (err) {
        console.error('Failed to fetch SPA shell', err);
        res.redirect(302, '/');
      }
      return;
    }

    const parsed = parseSharePath(req.path);
    if (!parsed) {
      res.status(404).type('html').send(renderOgHtml({
        title: 'Not found',
        description: 'Missing share link.',
        image: DEFAULT_IMAGE,
        url: SITE_ORIGIN,
      }));
      return;
    }

    try {
      const meta = await loadShareMeta(parsed);
      res.set('Cache-Control', 'public, max-age=300');
      res.status(meta.status).type('html').send(renderOgHtml(meta));
    } catch (err) {
      console.error('shareOg failed', err);
      res.status(500).type('html').send(renderOgHtml({
        title: 'Just the Recipes',
        description: 'Something went wrong loading this shared link.',
        image: DEFAULT_IMAGE,
        url: SITE_ORIGIN,
      }));
    }
  }
);

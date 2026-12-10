/**
 * Delete cookbooks/{id}/recipes copies when the owner's account recipe already
 * has the same body and cook notes. Pass --apply to delete. Otherwise it only reports.
 */
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Firestore } from '@google-cloud/firestore';
import { OAuth2Client } from 'google-auth-library';

const __dirname = dirname(fileURLToPath(import.meta.url));
const apply = process.argv.includes('--apply');
const saPath = resolve(__dirname, 'serviceAccount.json');
const cliConfig = resolve(process.env.APPDATA || '', 'configstore/firebase-tools.json');
const homeCliConfig = resolve(process.env.HOME || process.env.USERPROFILE || '', '.config/configstore/firebase-tools.json');

function openDb() {
  if (existsSync(saPath)) {
    const sa = JSON.parse(readFileSync(saPath, 'utf8'));
    initializeApp({ credential: cert(sa) });
    return getFirestore();
  }
  if (existsSync(cliConfig) || existsSync(homeCliConfig)) {
    const path = existsSync(cliConfig) ? cliConfig : homeCliConfig;
    const stored = JSON.parse(readFileSync(path, 'utf8'));
    const refresh = stored?.tokens?.refresh_token;
    if (!refresh) throw new Error('Firebase CLI is not signed in.');
    const oauth = new OAuth2Client(
      '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
      'j9iVZfS8kkCEFUPaAeJV0sAi'
    );
    oauth.setCredentials({ refresh_token: refresh });
    return new Firestore({ projectId: 'just-the-recipes', authClient: oauth });
  }
  initializeApp({ credential: applicationDefault(), projectId: 'just-the-recipes' });
  return getFirestore();
}

const db = openDb();

const CONTENT_KEYS = [
  'title',
  'name',
  'author',
  'slug',
  'description',
  'categories',
  'prep_time',
  'cook_time',
  'total_time',
  'inactive_time',
  'timesCooked',
  'onTopShelf',
  'ingredients',
  'instructions',
  'notes',
  'source',
  'servings',
  'serving_size',
  'calories_per_serving',
];

function canon(value) {
  if (Array.isArray(value)) return value.map(canon);
  if (value && typeof value.toDate === 'function') return value.toDate().toISOString();
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = canon(value[key]);
    return out;
  }
  return value ?? null;
}

function contentOf(summary, body) {
  const merged = { ...(summary || {}), ...(body || {}) };
  const picked = {};
  for (const key of CONTENT_KEYS) picked[key] = canon(merged[key] ?? null);
  return JSON.stringify(picked);
}

const BODY_KEYS = [
  'ingredients',
  'instructions',
  'notes',
  'source',
  'servings',
  'serving_size',
  'calories_per_serving',
  'inactive_time',
];

async function copyIntoAccount(ownerId, cookbookId, recipe) {
  const data = { ...recipe.data() };
  const bodySnap = await recipe.ref.collection('body').doc('full').get();
  const cooks = await recipe.ref.collection('cooks').get();
  const body = bodySnap.exists ? { ...bodySnap.data() } : {};
  for (const key of BODY_KEYS) {
    if (data[key] !== undefined && body[key] === undefined) body[key] = data[key];
    delete data[key];
  }
  delete data.cookbookId;
  const ref = db.collection('users').doc(ownerId).collection('recipes').doc(recipe.id);
  await ref.set({
    ...data,
    ownerId,
    slug: String(data.slug || recipe.id),
    cookbookIds: [cookbookId],
    legacyKeys: [`${cookbookId}/${recipe.id}`],
  });
  if (Object.keys(body).length) await ref.collection('body').doc('full').set(body);
  for (const cook of cooks.docs) {
    await ref.collection('cooks').doc(cook.id).set(cook.data());
  }
  return ref.get();
}

async function findLibrary(ownerId, cookbookId, legacyId, legacyData) {
  const library = db.collection('users').doc(ownerId).collection('recipes');
  const direct = await library.doc(legacyId).get();
  const key = `${cookbookId}/${legacyId}`;
  if (direct.exists) {
    const data = direct.data();
    const ids = Array.isArray(data.cookbookIds) ? data.cookbookIds : [];
    const keys = Array.isArray(data.legacyKeys) ? data.legacyKeys : [];
    if (ids.includes(cookbookId) || keys.includes(key) || data.slug === legacyId) return direct;
  }
  const collision = await library.doc(`${legacyId}__${cookbookId}`).get();
  if (collision.exists) return collision;
  const slug = typeof legacyData.slug === 'string' ? legacyData.slug : legacyId;
  const matches = await library.where('cookbookIds', 'array-contains', cookbookId).where('slug', '==', slug).limit(1).get();
  return matches.empty ? null : matches.docs[0];
}

async function main() {
  const cookbooks = await db.collection('cookbooks').get();
  const ready = [];
  const blocked = [];

  for (const book of cookbooks.docs) {
    const ownerId = book.get('ownerId');
    const recipes = await book.ref.collection('recipes').get();
    for (const recipe of recipes.docs) {
      const label = `${book.id}/${recipe.id} (${recipe.get('title') || recipe.id})`;
      if (!ownerId) {
        blocked.push(`${label}: cookbook has no owner`);
        continue;
      }
      let libraryDoc = await findLibrary(ownerId, book.id, recipe.id, recipe.data());
      if (!libraryDoc) {
        if (!apply) {
          blocked.push(`${label}: only in the cookbook, would copy into the account first`);
          continue;
        }
        libraryDoc = await copyIntoAccount(ownerId, book.id, recipe);
      }
      const [legacyBody, libraryBody, legacyCooks, libraryCooks] = await Promise.all([
        recipe.ref.collection('body').doc('full').get(),
        libraryDoc.ref.collection('body').doc('full').get(),
        recipe.ref.collection('cooks').get(),
        libraryDoc.ref.collection('cooks').get(),
      ]);
      const legacyContent = contentOf(recipe.data(), legacyBody.exists ? legacyBody.data() : {});
      const libraryContent = contentOf(libraryDoc.data(), libraryBody.exists ? libraryBody.data() : {});
      if (legacyContent !== libraryContent) {
        blocked.push(`${label}: account recipe content differs`);
        continue;
      }
      const libraryCookIds = new Set(libraryCooks.docs.map((doc) => doc.id));
      const missingCook = legacyCooks.docs.find((doc) => !libraryCookIds.has(doc.id));
      if (missingCook) {
        blocked.push(`${label}: cook note ${missingCook.id} is only on the cookbook copy`);
        continue;
      }
      ready.push({ recipe, label });
    }
  }

  console.log(`safe to remove: ${ready.length}`);
  console.log(`kept: ${blocked.length}`);
  for (const line of blocked) console.log(`  keep ${line}`);

  if (!apply) {
    console.log('dry run only');
    return;
  }
  if (blocked.length) {
    console.log('refusing to delete while any cookbook copy is not fully in the account folder');
    process.exitCode = 1;
    return;
  }

  let deleted = 0;
  for (const item of ready) {
    const cooks = await item.recipe.ref.collection('cooks').get();
    const refs = [
      ...cooks.docs.map((doc) => doc.ref),
      item.recipe.ref.collection('body').doc('full'),
      item.recipe.ref,
    ];
    for (let index = 0; index < refs.length; index += 400) {
      const batch = db.batch();
      refs.slice(index, index + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
    deleted += 1;
    console.log(`removed ${item.label}`);
  }
  console.log(`removed ${deleted} cookbook copies`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * Copy users/{uid}/recipes back into cookbooks/{id}/recipes when that copy is missing.
 * The live site still lists the cookbook copies. Local keeps the shared library docs.
 *
 * Usage: node scripts/restore-cookbook-recipes.mjs
 */
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { Firestore } from '@google-cloud/firestore';
import { OAuth2Client } from 'google-auth-library';

const __dirname = dirname(fileURLToPath(import.meta.url));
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

function placementsFor(recipeId, data) {
  const keys = Array.isArray(data.legacyKeys) ? data.legacyKeys : [];
  const placed = [];
  for (const key of keys) {
    const slash = String(key).indexOf('/');
    if (slash <= 0) continue;
    placed.push({ cookbookId: String(key).slice(0, slash), recipeId: String(key).slice(slash + 1) });
  }
  if (placed.length) return placed;
  const cookbookIds = Array.isArray(data.cookbookIds) ? data.cookbookIds : [];
  const id = recipeId.includes('__') ? recipeId.split('__')[0] : recipeId;
  return cookbookIds.filter((id) => typeof id === 'string' && id).map((cookbookId) => ({ cookbookId, recipeId: id }));
}

function legacySummary(data) {
  const rest = { ...data };
  delete rest.cookbookIds;
  delete rest.legacyKeys;
  return rest;
}

async function main() {
  const users = await db.collection('users').get();
  let restored = 0;
  let alreadyThere = 0;
  let skipped = 0;

  for (const user of users.docs) {
    const recipes = await user.ref.collection('recipes').get();
    for (const recipe of recipes.docs) {
      const data = recipe.data();
      const placements = placementsFor(recipe.id, data);
      if (!placements.length) {
        skipped += 1;
        continue;
      }
      const body = await recipe.ref.collection('body').doc('full').get();
      const cooks = await recipe.ref.collection('cooks').get();
      for (const place of placements) {
        const dest = db.collection('cookbooks').doc(place.cookbookId).collection('recipes').doc(place.recipeId);
        const existing = await dest.get();
        if (!existing.exists) {
          await dest.set(legacySummary(data));
          restored += 1;
          console.log(`restored ${place.cookbookId}/${place.recipeId} (${data.title || recipe.id})`);
        } else {
          alreadyThere += 1;
        }
        if (body.exists && !(await dest.collection('body').doc('full').get()).exists) {
          await dest.collection('body').doc('full').set(body.data());
        }
        for (const cook of cooks.docs) {
          const cookDest = dest.collection('cooks').doc(cook.id);
          if (!(await cookDest.get()).exists) await cookDest.set(cook.data());
        }
      }
    }
  }

  console.log(`done: restored ${restored}, already present ${alreadyThere}, library recipes with no cookbook ${skipped}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

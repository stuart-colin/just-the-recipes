/**
 * Remove legacy scraped `rating` fields and seed cook-journal defaults.
 *
 * Usage:
 *   npm run migrate:strip-ratings
 *
 * Requires scripts/serviceAccount.json (gitignored) or ADC.
 */
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));

const saPath = resolve(__dirname, 'serviceAccount.json');
if (existsSync(saPath)) {
  const sa = JSON.parse(readFileSync(saPath, 'utf8'));
  initializeApp({ credential: cert(sa) });
} else {
  initializeApp({ credential: applicationDefault() });
}

const db = getFirestore();

async function main() {
  const cookbooks = await db.collection('cookbooks').get();
  let updated = 0;
  let scanned = 0;

  for (const book of cookbooks.docs) {
    const recipes = await book.ref.collection('recipes').get();
    for (const recipe of recipes.docs) {
      scanned += 1;
      const data = recipe.data();
      const patch = {};

      if ('rating' in data) {
        patch.rating = FieldValue.delete();
      }
      if (typeof data.timesCooked !== 'number') {
        patch.timesCooked = 0;
      }
      if (data.onTopShelf !== true && data.onTopShelf !== false) {
        patch.onTopShelf = false;
      }

      if (Object.keys(patch).length === 0) continue;
      await recipe.ref.update(patch);
      updated += 1;
      console.log(`Updated ${book.id}/${recipe.id}`);
    }
  }

  console.log(`Done. Scanned ${scanned} recipes, updated ${updated}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

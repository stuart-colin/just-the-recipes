/**
 * Make existing recipes lean for list listeners:
 * 1. Write `searchText` on the parent recipe doc
 * 2. Move heavy fields to recipes/{id}/body/full
 * 3. Delete those heavy fields from the parent
 *
 * Usage:
 *   npm run backfill:search-text
 *
 * Requires scripts/serviceAccount.json (gitignored) or ADC.
 */
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));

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

function buildRecipeSearchText(recipe) {
  const names = [];
  if (Array.isArray(recipe.ingredients)) {
    for (const section of recipe.ingredients) {
      if (!section || !Array.isArray(section.items)) continue;
      if (section.title) names.push(section.title);
      for (const item of section.items) {
        if (typeof item === 'string') names.push(item);
        else if (item && typeof item.name === 'string') names.push(item.name);
      }
    }
  }

  const parts = [
    recipe.title,
    recipe.name,
    recipe.author,
    ...(Array.isArray(recipe.categories) ? recipe.categories : []),
    ...names,
  ];

  return parts
    .filter((part) => typeof part === 'string' && part.trim().length > 0)
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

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
  let skipped = 0;

  for (const book of cookbooks.docs) {
    const recipes = await book.ref.collection('recipes').get();
    for (const recipeDoc of recipes.docs) {
      const data = recipeDoc.data();
      const bodyRef = recipeDoc.ref.collection('body').doc('full');
      const existingBody = await bodyRef.get();

      // Prefer body ingredients for searchText when parent was already split
      const searchSource = {
        ...data,
        ingredients: existingBody.exists
          ? existingBody.data().ingredients ?? data.ingredients
          : data.ingredients,
      };
      const searchText = buildRecipeSearchText(searchSource);

      const bodyFromParent = {};
      let needsBodyWrite = false;
      for (const key of BODY_KEYS) {
        if (data[key] !== undefined) {
          bodyFromParent[key] = data[key];
          needsBodyWrite = true;
        }
      }

      const parentAlreadyLean = !needsBodyWrite;
      const searchAlreadySet = data.searchText === searchText;
      const bodyAlreadyPresent = existingBody.exists;

      if (parentAlreadyLean && searchAlreadySet && bodyAlreadyPresent) {
        skipped += 1;
        continue;
      }

      const batch = db.batch();

      if (needsBodyWrite) {
        const mergedBody = {
          ...(existingBody.exists ? existingBody.data() : {}),
          ...bodyFromParent,
        };
        batch.set(bodyRef, mergedBody, { merge: true });

        const parentUpdate = { searchText, updatedAt: FieldValue.serverTimestamp() };
        for (const key of BODY_KEYS) {
          if (data[key] !== undefined) parentUpdate[key] = FieldValue.delete();
        }
        batch.update(recipeDoc.ref, parentUpdate);
      } else {
        batch.update(recipeDoc.ref, {
          searchText,
          updatedAt: FieldValue.serverTimestamp(),
        });
        if (!bodyAlreadyPresent) {
          // Ensure an empty body doc exists so detail reads are consistent
          batch.set(bodyRef, {}, { merge: true });
        }
      }

      await batch.commit();
      updated += 1;
      console.log(`Updated ${book.id}/${recipeDoc.id}`);
    }
  }

  console.log(`Done. updated=${updated} skipped=${skipped}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

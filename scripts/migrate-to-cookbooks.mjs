/**
 * One-time migration: flat `recipes` + `recipesToMakeGlobal` → cookbook model.
 *
 * Usage:
 *   OWNER_UID=yourFirebaseUid node scripts/migrate-to-cookbooks.mjs
 *
 * Requires a service account JSON at scripts/serviceAccount.json (gitignored)
 * OR Application Default Credentials.
 *
 * Does NOT delete legacy collections — verify in console, then delete manually.
 */
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { randomUUID } from 'crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ownerUid = process.env.OWNER_UID;
if (!ownerUid) {
  console.error('Set OWNER_UID to your Firebase Auth uid.');
  process.exit(1);
}

function slugify(text) {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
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
  const shareId = randomUUID().replace(/-/g, '');
  const cookbookRef = await db.collection('cookbooks').add({
    ownerId: ownerUid,
    title: 'My Cookbook',
    visibility: 'private',
    shareId,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  console.log('Created cookbook', cookbookRef.id);

  const recipesSnap = await db.collection('recipes').get();
  const usedSlugs = new Set();
  let migratedRecipes = 0;

  for (const doc of recipesSnap.docs) {
    const data = doc.data();
    const title = data.title || data.name || `Recipe ${doc.id}`;
    let slug = data.slug || slugify(title) || `recipe-${doc.id}`;
    let n = 1;
    while (usedSlugs.has(slug)) {
      n += 1;
      slug = `${data.slug || slugify(title) || 'recipe'}-${n}`;
    }
    usedSlugs.add(slug);

    const { id: _ignore, ...rest } = data;
    await cookbookRef.collection('recipes').doc(slug).set({
      ...rest,
      title,
      slug,
      cookbookId: cookbookRef.id,
      createdAt: data.createdAt || FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    migratedRecipes += 1;
  }
  console.log(`Migrated ${migratedRecipes} recipes`);

  const toMakeSnap = await db.collection('recipesToMakeGlobal').get();
  let migratedToMake = 0;
  for (const doc of toMakeSnap.docs) {
    const data = doc.data();
    const title = data.title || data.name || 'Untitled';
    const source = data.source || '';
    const id = `${slugify(title)}__${slugify(source)}`.slice(0, 700) || doc.id;
    await db
      .collection('users')
      .doc(ownerUid)
      .collection('toMake')
      .doc(id)
      .set({
        title,
        source,
        addedAt: data.addedAt || FieldValue.serverTimestamp(),
      });
    migratedToMake += 1;
  }
  console.log(`Migrated ${migratedToMake} to-make items`);

  await db.collection('users').doc(ownerUid).set(
    {
      migratedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log('Done. Legacy collections left intact — delete after verifying.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

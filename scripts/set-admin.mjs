/**
 * Mark a Firebase Auth user as an admin (custom claim `admin: true`).
 *
 * Usage:
 *   npm run admin:set -- you@example.com
 *
 * Uses scripts/serviceAccount.json when it exists. Otherwise uses the logged-in Firebase CLI.
 * Sign out and back in once so the new claim is on your session. The app also refreshes the token
 * when you open Add recipe.
 */
import { readFileSync, existsSync } from 'fs';
import { createRequire } from 'module';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectId = 'just-the-recipes';
const email = process.argv[2]?.trim();

if (!email) {
  console.error('Usage: npm run admin:set -- you@example.com');
  process.exit(1);
}

const saPath = resolve(__dirname, 'serviceAccount.json');

if (existsSync(saPath)) {
  const sa = JSON.parse(readFileSync(saPath, 'utf8'));
  initializeApp({ credential: cert(sa) });
  const user = await getAuth().getUserByEmail(email);
  await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: true });
  console.log(`Admin claim set for ${user.uid}`);
} else {
  const require = createRequire(import.meta.url);
  const cliAuth = require('firebase-tools/lib/auth');
  const account = cliAuth.getGlobalDefaultAccount();
  if (!account) {
    console.error('Not logged in. Run firebase login, then try again.');
    process.exit(1);
  }
  cliAuth.setActiveAccount({}, account);
  const { findUser, setCustomClaim } = require('firebase-tools/lib/gcp/auth');
  const user = await findUser(projectId, email);
  await setCustomClaim(projectId, user.uid, { admin: true }, { merge: true });
  console.log(`Admin claim set for ${user.uid}`);
}

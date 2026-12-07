# Just the Recipes

A personal cookbook app: sign in, keep recipes in your own cookbooks, and share read-only links with friends.

**Stack:** Vite + React + TypeScript + React Router + Firebase Auth + Cloud Firestore.

## Setup

1. Copy `.env.example` to `.env.local` and fill in your Firebase web app config (`VITE_FIREBASE_*`).
2. In the Firebase console, enable **Email/Password** and **Google** sign-in.
3. Install and run:

```bash
npm install
npm run dev
```

4. Deploy security rules (required before inviting anyone):

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

5. Build for production / Firebase Hosting:

```bash
npm run build
firebase deploy --only hosting
```

## Sharing

- In a cookbook you own, click **Share cookbook** to set visibility to `unlisted` and copy `/s/:shareId`.
- Recipe links: `/s/:shareId/r/:slug` (cookbook must be unlisted).
- Visitors with the link can read only; they cannot edit.

## Migrating legacy data

If you still have flat `recipes` and `recipesToMakeGlobal` collections:

1. Put a Firebase service account JSON at `scripts/serviceAccount.json` (gitignored).
2. Run:

```bash
OWNER_UID=yourAuthUid node scripts/migrate-to-cookbooks.mjs
```

3. Confirm data under `cookbooks/{id}/recipes` and `users/{uid}/toMake`, then delete the legacy collections.

Optional: `npm i -D firebase-admin` if the script is not already available in your environment.

## Scripts

| Command        | Purpose              |
|----------------|----------------------|
| `npm run dev`  | Local Vite server    |
| `npm run build`| Typecheck + production build |
| `npm run test` | Vitest unit tests    |
| `npm run lint` | ESLint               |

## Env var rename

This app uses `VITE_FIREBASE_*`. Older Next.js setups used `NEXT_PUBLIC_FIREBASE_*` — rename the keys in `.env.local`.

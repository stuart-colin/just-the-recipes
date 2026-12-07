# Just the Recipes

A personal cookbook app: sign in, keep recipes in your own cookbooks, and share read-only links with friends.

**Stack:** Vite + React + TypeScript + React Router + Firebase Auth + Cloud Firestore + Firebase Hosting.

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
npm run deploy:rules
```

5. Production Hosting is deployed automatically on pushes to `main` (GitHub Actions). Manual deploy:

```bash
npm run deploy:hosting
```

Live site: https://just-the-recipes.web.app

## List loading

Cookbook grids listen to **lean parent recipe docs** (card fields + `searchText`). Ingredients, instructions, and notes live in `recipes/{id}/body/full` and load only when you open a recipe.

Search still runs across the **whole cookbook** in memory via `searchText` (title, author, categories, ingredient names) — no pagination, so filtering is never limited to “the current page.”

New recipes are split automatically. For existing docs (and to strip heavy fields off parents):

```bash
npm run deploy:rules
npm run backfill:search-text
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
OWNER_UID=yourAuthUid npm run migrate:cookbooks
```

3. Confirm data under `cookbooks/{id}/recipes` and `users/{uid}/toMake`, then delete the legacy collections.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Local Vite server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview production build locally |
| `npm run test` | Vitest unit tests |
| `npm run lint` | ESLint |
| `npm run deploy:rules` | Deploy Firestore rules + indexes |
| `npm run deploy:hosting` | Build and deploy Firebase Hosting |
| `npm run migrate:cookbooks` | One-time legacy data migration |
| `npm run backfill:search-text` | Add `searchText` on existing recipes for lean list search |

## Env vars

This app uses `VITE_FIREBASE_*`. Older Next.js setups used `NEXT_PUBLIC_FIREBASE_*` — rename the keys in `.env.local`.

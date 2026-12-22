# Just the Recipes

A personal cookbook app: sign in, keep recipes in your own cookbooks, and share read-only links with friends.

**Stack:** Vite + React + TypeScript + React Router + Firebase Auth + Cloud Firestore + Firebase Hosting.

## Setup

1. Copy `.env.example` to `.env.local` and fill in your Firebase web app config (`VITE_FIREBASE_*`).
2. In the Firebase console, enable **Email/Password** and **Google** sign-in.
3. **App Check** (recommended before sharing):
   - Firebase Console → **App Check** → register the web app with **reCAPTCHA Enterprise** (or v3).
   - Put the **site key** in `VITE_FIREBASE_APPCHECK_SITE_KEY` (provider defaults to `enterprise`; set `VITE_FIREBASE_APPCHECK_PROVIDER=v3` if you used v3).
   - Allowed domains should include `just-the-recipes.web.app` (and your custom domain if any). Do **not** add `localhost` to reCAPTCHA — use a debug token instead.
   - Locally, open the app once and copy the App Check debug token from the browser console, then register it under App Check → Manage debug tokens (or set `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN`).
   - Monitor metrics, then turn on **enforcement** for Cloud Firestore (and Auth if offered).
4. Install and run:

```bash
npm install
npm run dev
```

5. Deploy security rules (required before inviting anyone):

```bash
npm run deploy:rules
```

6. Production Hosting is deployed automatically on pushes to `main` (GitHub Actions). Manual deploy:

```bash
npm run deploy:hosting
```

Live site: https://just-the-recipes.web.app

## Billing alert

In Google Cloud Console for project `just-the-recipes`, create a **Budget & alert** (Billing → Budgets) so unexpected App Check / Firestore usage emails you. A low threshold (e.g. $5–$10) is enough for a personal app.

## List loading

Cookbook grids listen to **lean parent recipe docs** (card fields + `searchText`). Ingredients, instructions, and notes live in `recipes/{id}/body/full` and load only when you open a recipe.

Search still runs across the **whole cookbook** in memory via `searchText` (title, author, categories, ingredient names) — no pagination, so filtering is never limited to “the current page.”

New recipes are split automatically. For existing docs (and to strip heavy fields off parents):

```bash
npm run deploy:rules
npm run backfill:search-text
```

## Sharing

- In a cookbook you own, click **Share cookbook** to set visibility to `unlisted` and copy `/s/:cookbook-name/:code`.
- Recipe links from a shared cookbook: `/s/:cookbook-name/:code/:recipe-slug` (cookbook must be unlisted).
- On a recipe you own, click **Share recipe** to share that recipe only. The cookbook stays private. The link is `/r/:recipe-name/:code`.
- Cookbook codes live in `shares/{code}`. Recipe-only codes live in `recipeShares/{code}`. The 7-character code is claimed the first time that cookbook or recipe is shared and never changes. The name segment is cosmetic, so links keep working after a rename.
- Visitors with the link can read only; they cannot edit. Signed out, the profile circle still appears and offers **Sign in**.
- Hosting rewrites `/s/**` and `/r/**` to the `shareOg` Cloud Function (`functions/`), which serves the app's `index.html` with chat/link-preview tags. Requires **Blaze** (pay-as-you-go; free usage is usually enough for a personal app):
  1. Upgrade: https://console.firebase.google.com/project/just-the-recipes/usage/details
  2. `npm run deploy:functions`

## Feedback

Every page has a **Feedback** button on the account row (including share links and the login page). Signed in, it sits between your name and Sign out. People can send a bug, an idea, or a note that something was confusing. The crash screen includes **Report this**, which files a bug with the error already attached.

Reports are stored in the `feedback` collection by the `submitFeedback` function. The browser cannot read or write that collection. Each report also emails you when Resend is configured. The message is saved either way, so a mail failure still leaves the report in Firestore.

Email waits on `functions/.env` (gitignored). Firebase loads that file when you deploy functions. Use a verified Resend sender:

```bash
RESEND_API_KEY=re_...
FEEDBACK_TO_EMAIL=you@example.com
FEEDBACK_FROM_EMAIL="Just the Recipes <feedback@your-domain>"
```

Redeploy functions after adding that file. Until then, the function stores the report and skips the email. Five reports per account (or per signed-out address) are accepted each hour.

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
| `npm run deploy:functions` | Deploy the share OG Cloud Function |
| `npm run deploy` | Build + deploy Hosting and Functions |
| `npm run migrate:cookbooks` | One-time legacy data migration |
| `npm run backfill:search-text` | Add `searchText` on existing recipes for lean list search |

## Env vars

This app uses `VITE_FIREBASE_*`. Older Next.js setups used `NEXT_PUBLIC_FIREBASE_*` — rename the keys in `.env.local`.

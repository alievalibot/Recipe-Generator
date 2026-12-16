# Recipe Generator — demo

Mobile-first demo (designed at 393 × 852, responsive to desktop) that finds recipes from the ingredients you have, your diet, allergies and preferred cuisine. Works without an account; signing in (with optional Google Authenticator 2FA) saves every request to your history in a database (Postgres on Vercel, SQLite locally).

Requires Node.js 22.18 or newer (`node -v`).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/ (+ .vercel/output on Vercel)
```

## Flow

`A1 Filters → A2 Your products → B Generating → C Results → E Recipe → Completion → A1`

- B → **D Change picks** when an ingredient contains a declared allergen (the conflict is highlighted with the reason).
- C → D via **Regenerate**; D → B via **Regenerate**.
- Back navigation keeps everything you entered. Preferences and ingredients are saved to `localStorage`.
- "Generate another recipe" keeps your filters and clears the ingredient list.

## Structure

```
src/
  data/        recipes.ts (42 recipes), ingredients.ts (catalog + aliases, allergens, diet flags), allergens.ts
  lib/         ingredients.ts (parsing, normalising, validation), conflicts.ts (diet + allergen checks)
  lib/engine/  index.ts (RecipeEngine interface), local.ts (rule-based generator), openai.ts (AI engine + validation)
  state/       store.tsx (single reducer + context, localStorage persistence), auth.tsx (session state)
  components/  shared UI (tags, segmented control, ingredient editor, recipe card, filter sheet, 2FA setup)
  screens/     one file per screen
server/        openai.ts (AI handler, holds the key), account.ts (sign-in, 2FA, history API), totp.ts (authenticator codes),
               db.ts (Postgres or SQLite), serve.ts (Node server for npm start), vercel.ts (Vercel function)
scripts/       vercel-build.ts (writes .vercel/output)
```

## Generation logic (`lib/engine/local.ts`)

1. Read and resolve ingredients against the catalog (aliases, plurals, quantities like "200 g" are handled).
2. Diet: recipes outside the diet are excluded; user ingredients that break the diet are left out of matching and flagged.
3. Cuisine: Any, or one or more selected cuisines.
4. Allergens: if a user ingredient contains a declared allergen, generation stops and routes to Change picks. Recipes that contain **or may contain** a declared allergen are excluded. Custom allergens (e.g. "Strawberry") are matched against ingredient names.
5. Find recipes that use at least two of your ingredients (one if you entered one; falls back to any overlap).
6. Rank by match % = available required ingredients ÷ required ingredients. Pantry staples (oil, salt, spices, sauces, stock) and optional extras are listed but not counted.

Recipes whose ingredients vary by brand (curry paste, chorizo, tortillas…) are marked **allergen info incomplete** and show a warning rather than being treated as safe. Allergen filtering is a guide, not a guarantee of food safety.

## OpenAI

The app adds AI-generated recipes on top of the library when an OpenAI key is configured.

```bash
cp .env.example .env.local   # then put your key in OPENAI_API_KEY
npm run dev                  # dev server with /api/recipes
npm run build && npm start   # production: serves dist/ + /api/recipes on PORT (default 3000)
```

- The key is read **only on the server** (`server/openai.ts`, mounted by `vite.config.ts` in dev/preview and by `server/serve.ts` in production). The browser calls `POST /api/recipes` and never sees the key.
- Model: `OPENAI_MODEL` (default `gpt-5.4-mini`). Any model with Structured Outputs (`json_schema`) works.
- `OPENAI_REASONING_EFFORT` (default `low`) trades a little depth for speed; it is dropped automatically if the model doesn't support it.
- The request uses Chat Completions with a strict JSON schema: 4 recipes, diet, allergens and allowed cuisines passed as data, library recipes already shown passed as `avoid`.
- Allergen conflicts in your ingredients stop generation **before** any AI call.
- AI output is never trusted: every AI recipe is re-validated on the client (`src/lib/engine/openai.ts`) against the same diet, cuisine and allergen rules as library recipes, plus keyword checks on the full ingredient names (so "peanut butter" can't pass as "butter", "anchovies" can't pass as vegetarian). Failing recipes are dropped.
- AI recipes are marked **AI**, have no photo, and always carry an "allergen info incomplete" warning.
- No key, no server (e.g. static hosting) or an API error → the app falls back to the library. Errors show a short notice; a missing key is silent.
- `VITE_RECIPE_ENGINE=local` turns AI off entirely.

## Accounts, 2FA and history

Optional sign-in with email and password. Signed-in users get every completed generation saved and can reopen it later from **History** (header button), including the AI recipes it returned.

**Two-factor authentication (optional, per user).** On the account screen, **Turn on** shows a QR code for Google Authenticator (or 1Password, Authy, Microsoft Authenticator…). After entering a code from the app, the user gets 8 one-time recovery codes. From then on, sign-in asks for the 6-digit code (or a recovery code) after the password. Turning 2FA off needs a code too.

- Codes: TOTP per RFC 6238 (`server/totp.ts`, HMAC-SHA1, 30 s, 6 digits, ±1 step for clock drift). A code can't be reused; recovery codes are stored hashed and work once.
- The password step issues a 5-minute ticket (HttpOnly cookie), not a session. 5 wrong codes end the ticket; 10 wrong codes per account in 15 minutes lock code entry.
- Turning 2FA on signs out the account's other devices.
- Sessions: random token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` behind HTTPS), only its SHA-256 stored; 30 days. Passwords: scrypt. API writes accept JSON only, which blocks cross-site form posts.
- Sign-in is rate-limited to 10 failed attempts per IP per 15 minutes (stored in the database, so it holds across serverless instances).
- Users can only read and delete their own history entries.

### Database

`server/db.ts` picks the database from the environment; the SQL is the same for both.

| Setting | Database | Use |
| --- | --- | --- |
| `DATABASE_URL` (or `POSTGRES_URL`) set | Postgres | Vercel / production (e.g. Neon) |
| not set | SQLite file `data/recipe-generator.db` (`DATABASE_PATH` to move it) | local `npm run dev` / `npm start`, zero setup |

Tables are created on the first request: `users`, `sessions`, `mfa_tickets`, `recovery_codes`, `auth_failures`, `requests`.

### API

`POST /api/auth/signup | signin | signout`, `POST /api/auth/2fa/verify | setup | enable | disable`, `GET /api/auth/me`, `GET|POST /api/history`, `GET|DELETE /api/history/:id`.

## Deploy to Vercel

The build writes Vercel's [Build Output](https://vercel.com/docs/build-output-api) itself (`scripts/vercel-build.ts`): the app as static files plus one Node function for `/api/*` (`server/vercel.ts`, bundled with its dependencies).

1. Import the repository in Vercel. Keep the detected settings (Vite preset, build command `npm run build`).
2. **Storage → Create / Connect Database → Neon (Postgres)** and connect it to the project. Neon sets `DATABASE_URL` (pooled) for you.
3. **Settings → Environment Variables:** add `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, `OPENAI_REASONING_EFFORT`).
4. Redeploy. The build log should end with "Vercel build output written to .vercel/output".

Without a database the app still works; the account button is hidden. To check the output locally: `npm run build && node scripts/vercel-build.ts --force`, then look in `.vercel/output/`.

## Images

Food photos in `public/images/` come from [TheMealDB](https://www.themealdb.com/) and are used for demo purposes only. Replace them with licensed photography before any public release.

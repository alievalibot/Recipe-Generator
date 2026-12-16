# Recipe Generator — demo

Mobile-first demo (designed at 393 × 852, responsive to desktop) that finds recipes from the ingredients you have, your diet, allergies and preferred cuisine. Works without an account; signing in saves every request to your history (SQLite on the server).

Requires Node.js 22.18 or newer (`node -v`).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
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
  components/  shared UI (tags, segmented control, ingredient editor, recipe card, filter sheet)
  screens/     one file per screen
server/        openai.ts (AI handler, holds the key), account.ts (sign-in + history API), db.ts (SQLite), serve.ts (production server)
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

## Accounts and history

Optional sign-in with email and password. Signed-in users get every completed generation saved and can reopen it later from **History** (header button), including the AI recipes it returned.

- Database: SQLite via Node's built-in `node:sqlite` (no extra dependency). File `data/recipe-generator.db`, created on the first API call; set `DATABASE_PATH` to move it. `data/` is git-ignored.
- Tables: `users` (email, scrypt password hash), `sessions` (SHA-256 of the session token, 30-day expiry), `requests` (input, summary, full result JSON; newest 100 per user).
- Session: random token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` behind HTTPS). API writes accept JSON only, which blocks cross-site form posts.
- Sign-in is rate-limited to 10 failed attempts per IP per 15 minutes.
- API: `POST /api/auth/signup | signin | signout`, `GET /api/auth/me`, `GET|POST /api/history`, `GET|DELETE /api/history/:id`. Users can only read and delete their own entries.
- Hosting without the Node server (static files only) hides the account button; the rest of the app works as before.
- For a multi-instance deployment, swap `server/db.ts` for a hosted database (e.g. Postgres); the handlers in `server/account.ts` are the only place that queries it.

## Images

Food photos in `public/images/` come from [TheMealDB](https://www.themealdb.com/) and are used for demo purposes only. Replace them with licensed photography before any public release.

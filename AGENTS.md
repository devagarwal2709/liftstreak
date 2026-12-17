# GymForge — agent guide

Read this first. Longer material lives in two files you must also use:
- `docs/TRD.md` — full requirements, architecture, data model, engines, and the spec for all 20 checkpoints.
- `docs/PROGRESS.md` — current status, known gaps, decisions made, and the backlog of the owner's custom requests.

Keep all three files accurate. When you finish a checkpoint, update `docs/PROGRESS.md`.
Last updated: Nov 2026, after checkpoint 18 implementation.

---

## 1. What this project is

GymForge turns a confused gym beginner into someone who knows exactly what to do today and comes back tomorrow.
Target user: someone in their first 90 days at the gym. Only them.

It started as 6 static HTML pages and is being grown, one checkpoint at a time, into a full-stack product:
accounts, a server-side exercise library, workout generator with progression, nutrition database and tracker,
diet plans (including Indian veg / non-veg food), behavioural coaching, and an AI coach.

Repo: `github.com/devagarwal2709/liftstreak`, branch `main`. Local folder name: `GymForge`.
The owner is based in India: Indian foods and veg / non-veg / eggetarian diets are first-class requirements.

## 2. Who you are working with

- The owner is a learner building this with AI help. They must be able to **explain every file** in a finished checkpoint.
  After each checkpoint give a short plain-language explanation of what each new file does and the 3-5 key ideas.
- Their environment: Windows, PowerShell, VS Code, Node LTS, PostgreSQL installed locally (they also have MySQL installed; it is NOT used).
- They want: exact, minimal changes; no clutter; small repo; nothing speculative. Quality over volume.
- They test by clicking through the app, then send a list of tweaks. Apply small tweaks immediately (separate commit,
  e.g. `Checkpoint 4 polish: ...`). Big features go to the backlog in `docs/PROGRESS.md` and attach to the checkpoint where they fit.
- Do NOT edit `README.md` or `screenshots/` (the owner will rewrite the README later).

## 3. Stack (decisions already made — do not change without being asked)

| Layer | Choice |
|---|---|
| Frontend | React 18, Vite 7, React Router 7 with **BrowserRouter** (URLs look like `/plan`), plain JavaScript (no TypeScript yet) |
| Styling | One global stylesheet `src/styles.css` using CSS variables. No Tailwind, no CSS-in-JS |
| Backend | Node (ESM), **Express 4** (not 5), Zod **4** for validation |
| Database | PostgreSQL + **Prisma 6** (`prisma` and `@prisma/client` pinned to `^6`; Prisma 7 changed config and is deliberately NOT used) |
| Auth | Own implementation: argon2id password hashes, JWT access token (15 min) + rotating opaque refresh token (30 days), both in httpOnly cookies |
| Dev runner | `concurrently` runs Vite and `node --watch --env-file=.env server/index.js` |
| Tests | Vitest covers the nutrition engine (npm test) |

Deviations from the original TRD (documented, intentional): JavaScript instead of TypeScript; no TanStack Query yet;
backend lives in `server/` inside the same repo; Prisma pinned to 6. Revisit only if the owner asks.

## 4. Commands

```
npm install                      # install everything
npm run dev                      # web (http://localhost:5173) + API (http://localhost:4000) together
npm run dev:web | dev:api        # one half only
npm run build                    # production build of the frontend (must pass before a checkpoint is "done")
npx prisma migrate dev --name X  # create + apply a migration (STOP the dev server first on Windows)
npm run db:seed                  # upsert exercises by slug and remove only slugs missing from the dataset
npm run db:studio                # browse the database in the browser
node scripts/fetch-exercises.mjs # re-download the exercise dataset to src/data/exercises.json
```

Windows gotchas:
- Stop `npm run dev` before `prisma migrate dev` (otherwise `EPERM ... query_engine` on the Prisma DLL).
- `node --watch` does not reload `.env`; restart `npm run dev` after editing it.
- PowerShell: don't chain with `&&` in examples; give one command per line.
- Vite proxies `/api` to `localhost:4000` in dev (`vite.config.js`), so the browser only ever talks to port 5173.

## 5. Environment (`.env`, never commit, never print values)

```
DATABASE_URL="postgresql://postgres:<password>@localhost:5432/gymforge"
PORT=4000
JWT_SECRET=<64 hex chars>
APP_URL=http://localhost:5173
```
`server/auth/tokens.js` throws on startup if `JWT_SECRET` is missing. `.env` is in `.gitignore`.

## 6. Repo structure (exact, keep it)

```
GymForge/
  AGENTS.md  README.md  index.html  package.json  package-lock.json  vite.config.js  .gitignore  .env (local only)
  docs/        TRD.md  PROGRESS.md
  prisma/      schema.prisma  migrations/
  scripts/     fetch-exercises.mjs
  server/
    index.js            Express app, mounts routes, one error handler
    db.js               shared PrismaClient
    seed.js             syncs exercises by slug, preserving existing exercise IDs
    account-data.js     shared account validation, workout rules and write transactions
    auth/tokens.js      JWT + cookie helpers, sha256, random tokens
    auth/middleware.js  requireAuth -> sets req.userId
    routes/meals.js     private meal diary, custom foods, saved meals and guest diary import
    routes/foods.js     food search, with optional USDA results cached in PostgreSQL
    foods/              FDC adapter and Indian recipe/ingredient source records
    routes/exercises.js library search, meta, detail+similar, account favourites
    routes/auth.js      register, login, refresh, logout, forgot, reset
    routes/me.js        account profile and one-time browser data import
    routes/sessions.js  workout history, progression, set editing, and session adjustments
    routes/plans.js    current workout plans and plan generation
    workout-plans.js   saves generated plans and reuses matching versions
  src/
    main.jsx            BrowserRouter > AuthProvider > App
    App.jsx             ScrollTop, error Boundary, all routes
    styles.css          the whole design system
    data.js             static demo data: SPLITS, WORKOUT, EXERCISES (hand-written guides), FOODS, DAYS, MAIN
    data/exercises.json 876 exercises (seed source; not imported by the frontend)
    data/videos.js      slug -> YouTube/mp4 URL map (owner fills this in)
    data/workoutExercises.js maps workout guide IDs to library slugs
    data/planExercises.json curated exercises for the workout generator
    components/         Layout.jsx (nav, account actions, footer)  Modal.jsx (shared dialog)  Video.jsx
    lib/                api.js (authed fetch + auto refresh)  AuthProvider.jsx (useAuth)  library.js (exercise API client)  accountData.jsx (guest/account data)  storage.js (localStorage, date, nutrition and streak helpers)
    pages/              Home Onboarding Plan Workout Exercises Exercise Nutrition Auth
```
IMPORTANT: `src/data.js` (a file) and `src/data/` (a folder) coexist. Always import with the explicit extension
(`'../data.js'`), never `'../data'`.

## 7. Conventions

Frontend
- Function components + hooks. One page per file in `src/pages/`. Shared bits in `src/components/`, helpers in `src/lib/`.
- Authenticated calls go through `api(method, path, body)` in `src/lib/api.js` (sends cookies, refreshes the access token once on 401, retries). The Coach uses the same client's `authenticatedFetch` for its streamed reply.
  Public exercise reads use the small client in `src/lib/library.js`.
- Auth state comes from `useAuth()` → `{ user, loading, login, register, logout }`.
- Pages use `useAccountData()` for saved data. The data layer chooses local storage for guests and the API for signed-in accounts.
- Reuse existing CSS classes before adding new ones; append new CSS at the bottom of `src/styles.css` under a comment `/* checkpoint N: ... */`.
- Route list: `/`, `/onboarding`, `/plan`, `/workout`, `/history`, `/exercises`, `/exercises/:slug`, `/nutrition`, `/coach`, `/login`, `/register`, `/forgot-password`, `/reset-password`.
- Use the user's local calendar date for per-day keys. Recompute `dateKey()` when loading or saving a workout and refresh the view at local midnight.

Backend
- REST under `/api/v1`, JSON requests, cursor/offset pagination, validated with Zod in the route. The Coach reply uses newline-delimited JSON after accepting a request. HTTP errors use one shape:
  `{ "error": { "code": "NOT_FOUND", "message": "…", "details"?: {field: [msgs]} } }`. Zod errors → 400 `BAD_REQUEST`.
- Express 4 does not catch async errors: wrap async handlers (`wrap(fn)` pattern already in routes).
- Prisma models use camelCase fields and snake_case plural tables via `@@map`. IDs: `cuid()` strings for user data, autoincrement ints for reference data.
- Store weights in kilograms; convert only for display. Missing nutrient value = row absent = "unknown", never zero.
- Protect routes with `requireAuth` (reads the `gf_access` cookie). Never trust a user id from the request body.
- Logging endpoints that the client may retry must be idempotent (client-generated ids) — required for offline logging at checkpoint 20.
- Never log secrets, tokens or passwords. The dev-only password-reset link is printed to the API console when `NODE_ENV !== 'production'`.

Auth facts (already built, don't re-derive)
- Cookies: `gf_access` (path `/`, 15 min) and `gf_refresh` (path `/api/v1/auth`, 30 days); httpOnly, SameSite=Lax, `secure` in production.
- Refresh tokens are stored hashed (sha256), rotate on every use, and reuse after >10 s revokes all of that user's tokens.
- Passwords: min 8, must contain upper, lower, number (enforced in `server/routes/auth.js`, mirrored by a live checklist in `Auth.jsx`). Login does not re-check strength.
- Reset tokens: random 32 bytes, stored hashed, valid 1 hour, single use; a reset revokes all sessions. `/auth/forgot` always answers `{ok:true}`.
- Production password-reset delivery uses Brevo. GymForge accounts use email and password. Signup email verification, broader rate limiting, and account deletion or export remain planned.

## 8. Design system (follow exactly)

Tokens (CSS variables in `:root`): `--bg #111314`, `--surface #1C1F21`, `--surface-2 #242729`, `--border #2C3033`,
`--amber #F5A623`, `--amber-dim rgba(245,166,35,.10)`, `--text #F0EFED`, `--text-2 #8A8F94`, `--text-3 #555C62`,
`--danger #E05A5A`, `--green #4CAF7D`, `--blue #6AB4F5`, `--purple #B4A8F5`, `--radius 12px`, `--max-w 720px`.
Fonts (Google Fonts): Barlow Condensed 700/800 uppercase for headlines, Inter for body, JetBrains Mono for labels/numbers/stats.

Rules: mobile-first, training pages max 720px centered. The landing page and shared navigation can use up to 1200px.
Cards = 12px radius + 1px border, **no box-shadows, borders only**. Respect the user's reduced-motion setting.
Sticky nav with blur and 88% opacity. Microcopy: active voice; never "Submit" or "Welcome".
Highlighted card = amber border + `--amber-dim` background. Colour roles: amber = primary/active, green = done/success,
blue = protein, purple = carbs, green = fat, red = errors/mistakes.

## 9. Guest and account data

Guests use localStorage. Signed-in users use the server. An eligible empty account gets a one-time choice to copy browser data, including when an existing account signs in. Import and Skip are remembered per account. Import leaves the browser copy untouched and checks again that the account is empty before writing.

- `gf_profile` → `{ goal, experience, days, equipment, unit, bodyweight, bodyweightKg, injuries, split, nutrition:{calories,protein,carbs,fat} }`
  (goal: lose_fat|build_muscle|get_stronger; experience: never|under_6mo|over_6mo; days: "3"|"4"|"5"|"6"; equipment: full_gym|home_gym|bodyweight)
- `gf_session_YYYY-MM-DD` → saved prescription, skip state, adjustment version, and workout entries keyed by library slug, each with `sets: [{ done, weight, reps, rpe }]`. Older browser sessions still read their original short-ID entries and may have missing reps.
- `gf_favorites` → array of library slugs. Map old workout IDs to library slugs when reading or importing. New saves use library slugs, and the next guest favourites edit writes the normalised list.

Account data lives in `profiles`, `workout_sessions`, `session_sets`, and `user_favourites`. Sets record actual reps and optional weight in kilograms. Reseeding preserves exercise IDs for slugs still in the dataset. When a slug is removed, the set log keeps the slug and its recorded values.
The Plan streak counts consecutive completed scheduled sessions. Rest days preserve it. One freeze per Monday–Sunday week bridges a missed day without adding a completion. Older sessions use the original workout. Account plans live in `workout_plans`, `plan_days` and `plan_day_exercises`. Guests generate from their saved browser profile using the same rules.

## 10. Status snapshot

GymForge is running on Vercel with Neon and Brevo. Checkpoint 10 is live per the owner. The owner reported checkpoint 12 complete. Checkpoint 13 meal logging requires the diary migration. Checkpoint 14 adds daily micronutrients. Checkpoint 15 weekly meal plans require the diet-plan migration. Checkpoint 16 uses the same tables. Checkpoint 17 adds body metrics and optional adaptive nutrition targets, with its own migration. Checkpoint 18 training check-ins use events, reminder settings and notifications.
Details, known gaps and backlog: `docs/PROGRESS.md`. Spec for every checkpoint: `docs/TRD.md` part B.

## 11. Definition of done for every checkpoint

1. Works end to end locally (`npm run dev`); the checkpoint's exit criteria in `docs/TRD.md` are met.
2. `npm run build` passes. New server code is syntax-clean and endpoints were exercised.
3. Schema changes ship as a committed Prisma migration. Seeds are updated if needed.
4. No secrets in git (`git status` must not list `.env`). No `node_modules`, build output or large assets committed.
5. Only what the checkpoint needs: no speculative files, abstractions or dependencies.
6. `docs/PROGRESS.md` updated (status, decisions, known gaps, backlog changes).
7. One commit: `Checkpoint N: <short description>`. Tweak rounds get their own commit. Push only when the owner says so.
8. Final message to the owner: files created/changed with one line each; commands they must run (install / migrate / seed);
   exactly how to test (URLs and clicks); the 3-5 things they should understand; the git push command.

## 12. Safety rules (enforce in code, not only in prompts)

This app gives diet and exercise guidance to the public.
- Calorie floor (commonly cited ~1,200 kcal women / ~1,500 kcal men without medical supervision — verify against a reliable source before hard-coding).
- No deficit plans for under-18s or during pregnancy. No clinical or medical diets.
- Red-flag handling (injury pain, eating-disorder signals, medical conditions) routes to "see a professional".
- Visible not-medical-advice notice. AI never talks to the browser directly; the server owns keys, limits and logging.
- Health data is sensitive: collect only what is needed, support deletion/export, explicit consent (India's DPDP Act 2023 review before public launch).

## 13. Don'ts

- Don't upgrade Prisma to 7, Express to 5, or add TypeScript/Tailwind/state libraries unprompted.
- Don't hot-link or bundle datasets whose licence is unverified (see TRD Appendix A: IFCT / Indian Nutrient Databank terms unclear; exercise images need a rights check before commercial launch).
- Don't commit `.env`, `node_modules`, `dist`, or generated Prisma client.
- Don't rewrite working pages for style reasons. Make the smallest change that satisfies the task.

Checkpoint 19 extends Coach with food and plan tools. Only the authenticated proposal decision endpoint may apply a suggested duration. Run the Coach evaluations whenever prompts or models change.

Checkpoint 20 adds account consent, export and deletion, offline workout logging and operational controls. Keep private API responses out of service-worker caches. Keep the migration owner separate from runtime and backup logins. See docs/LAUNCH.md before deploying.

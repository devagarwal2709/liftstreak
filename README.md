# LiftStreak

[Open LiftStreak](https://liftstreak.vercel.app/) · [Explore exercises](https://liftstreak.vercel.app/exercises) · [View the muscle map](https://liftstreak.vercel.app/muscles)

LiftStreak is a full-stack fitness app for people starting their first training routine or tracking one they already follow. Choose a weekly plan, record sets and meals, then use your history to decide what to do next.

## Try it

- **Plan a week.** Choose three to six days, equipment, goals and experience. Review coverage warnings, swap a movement or adjust a missed session.
- **Learn a movement.** Search exercises by name or alias, filter the library, save favourites and select muscles on the front or back map.
- **Train.** Log weight, reps or timed work, run a rest timer and see suggestions based on previous sets. Build a custom routine or record a one-off session.
- **Track food.** Set up nutrition, browse foods, log portions and generate meal plans with preferences and exclusions.
- **Review progress.** Check exercise records, training history, adherence and dated body measurements.
- **Ask Coach.** Local answers work without a paid key. Optional external AI can use relevant records. See [Privacy](https://liftstreak.vercel.app/privacy) for details.

Guests save in the current browser. An eligible account can import guest activity once. Signing in enables cross-device sync, account export and deletion. For offline logging, open the workout online first in a browser with IndexedDB and Web Locks. Reconnect under the same account and check the sync indicator before clearing browser data.

## How it works

| Layer | Implementation |
|---|---|
| Interface | React 18, Vite, React Router, CSS and Lucide icons in `src/` |
| Storage | `src/lib/accountData.jsx` selects guest storage or authenticated API access. IndexedDB stores queued workouts. |
| API | Node.js and Express 4 in `server/`, Zod validation, REST under `/api/v1`, streamed Coach replies |
| Accounts | Argon2id password hashes, JWT access cookies, rotating refresh tokens and Brevo reset emails |
| Database | PostgreSQL through Prisma 6, schema and migration history in `prisma/` |
| Hosting | Vercel serves the frontend and routes API requests through `api/index.js`. Neon hosts production PostgreSQL. |
| Quality | Vitest, Playwright, Axe, TypeScript checks for shared UI and GitHub Actions |

## Run locally in PowerShell

Use Node.js 22.12+ on the 22.x line, npm, Git and PostgreSQL 16 or newer. Put PostgreSQL command-line tools on PATH. If you already extracted the source ZIP, start in its root and skip the first two lines.

```powershell
git clone https://github.com/devagarwal2709/liftstreak.git
Set-Location liftstreak
npm ci
createdb -U postgres liftstreak
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Only copy the example for a fresh setup. Open `.env` in VS Code. Set `DATABASE_URL` to your local PostgreSQL connection string with a URL-encoded password. Set `JWT_SECRET` to a fresh random value. This command copies one to the Windows clipboard.

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')" | Set-Clipboard
```

Paste it after `JWT_SECRET=`, save the file and clear the clipboard. Check that a shell-level `DATABASE_URL` is not overriding the local file. Use a dedicated local database. The exercise seed removes rows absent from the source catalogue.

```powershell
npx prisma generate
npm run db:deploy
npm run db:seed
npm run dev
```

Visit [localhost:5173](http://localhost:5173/home) and [API health](http://localhost:4000/api/v1/health). Vite proxies API calls to port 4000. In development without Brevo the API terminal prints a private password reset link. Keep it private.

### Food catalogue

The exercise seed and food import are separate. For full food search, use Python 3.11+, psql and an internet connection. From the project root, run this in a second terminal with the same local database. It passes the local configuration to the importer, which checks two USDA downloads and combines them with Indian food records.

```powershell
node --env-file=.env -e "require('node:child_process').execFileSync('python',['scripts/import-foods.py'],{stdio:'inherit'})"
```

See [.env.example](.env.example) for optional AI, USDA lookup, email, monitoring and scheduler settings. Basic training needs no provider keys.

## Verify a change

For the browser checks, use installed Chrome on Windows or run `npx playwright install chromium`. Build before testing routes. Use a fresh build after source changes.

```powershell
npm run lint
npm test
npm run typecheck:ui
npm run build
node scripts/check-bundle.js
node scripts/check-contrast.mjs
npm run check:routes
npm run check:motion
npm run audit
npm run audit:full
npm run audit:stress
```

The [browser audit](e2e/audit/README.md) uses fixtures. Its generated reports stay local. For real database tests use the isolated [Coach and reminder check](docs/DEPLOYMENT.md#coach-and-reminder-integration-checks). CI also runs account checks on a disposable PostgreSQL instance.

## Create a clean handoff

From a reviewed commit, run the following in the repository root. Git includes tracked files from that commit only. Verify the archive contents before sharing. Keep generated reports, local settings and credentials outside Git.

```powershell
git archive --format=zip --prefix=liftstreak/ --output=../LiftStreak-source.zip HEAD
```

## Deploy and maintain

Read [deployment instructions](docs/DEPLOYMENT.md) and the [launch checklist](docs/LAUNCH.md). Vercel builds the application from Git. Apply pending production migrations separately before deploying dependent code. Never use production credentials for testing.

[Route map](docs/NAVIGATION-MAP.md) · [Exercise coverage](docs/PLAN-COVERAGE.md) · [Engineering notes](docs/PROGRESS.md) · [Anatomy attribution](public/anatomy-LICENSE.txt)
